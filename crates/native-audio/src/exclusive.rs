use super::{Adapter, Block, Result, Stats, FRAMES};
use std::{
    sync::{
        atomic::{AtomicBool, Ordering::Relaxed},
        mpsc, Arc,
    },
    thread,
    time::{Duration, Instant},
};
use windows::{
    core::{HSTRING, PCWSTR},
    Win32::{
        Foundation::{CloseHandle, HANDLE, WAIT_OBJECT_0},
        Media::Audio::*,
        System::{
            Com::{
                CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
            },
            Threading::{CreateEventW, WaitForSingleObject},
        },
    },
};

pub struct Stream {
    stop: Arc<AtomicBool>,
    thread: Option<thread::JoinHandle<()>>,
}

impl Drop for Stream {
    fn drop(&mut self) {
        self.stop.store(true, Relaxed);
        if let Some(handle) = self.thread.take() {
            if handle.join().is_err() {
                eprintln!("Exclusive output thread panicked")
            }
        }
    }
}

struct Apartment;
impl Drop for Apartment {
    fn drop(&mut self) {
        unsafe { CoUninitialize() }
    }
}
struct Event(HANDLE);
impl Drop for Event {
    fn drop(&mut self) {
        if let Err(error) = unsafe { CloseHandle(self.0) } {
            eprintln!("Audio event cleanup: {error}")
        }
    }
}

pub fn start(
    id: String,
    rate: u32,
    profile: u32,
    stats: Arc<Stats>,
    render: impl FnMut(&mut Block) + Send + 'static,
) -> Result<Stream> {
    let stop = Arc::new(AtomicBool::new(false));
    let flag = stop.clone();
    let (tx, rx) = mpsc::sync_channel(1);
    let handle = thread::Builder::new()
        .name("WASAPI exclusive".into())
        .spawn(move || {
            let result = unsafe { run(&id, rate, profile, &stats, render, &flag, &tx) };
            if let Err(error) = result {
                stats.errors.fetch_add(1, Relaxed);
                eprintln!("Exclusive output: {error}");
                let _ = tx.try_send(Err(error.to_string()));
            }
        })?;
    let stream = Stream {
        stop,
        thread: Some(handle),
    };
    rx.recv_timeout(Duration::from_secs(10))??;
    Ok(stream)
}

fn period(minimum: i64, profile: u32) -> i64 {
    minimum.max(match profile {
        8 => 40_000,
        20 => 50_000,
        _ => 60_000,
    })
}

fn layout(frames: usize, remaining: usize) -> (usize, usize) {
    let pulls = frames.saturating_sub(remaining).div_ceil(FRAMES);
    let next = (2 * frames).saturating_sub(remaining).div_ceil(FRAMES) - pulls;
    let offsets = pulls * remaining + FRAMES * pulls * pulls.saturating_sub(1) / 2;
    (next.max(1), offsets)
}

unsafe fn run(
    id: &str,
    rate: u32,
    profile: u32,
    stats: &Stats,
    render: impl FnMut(&mut Block),
    stop: &AtomicBool,
    ready: &mpsc::SyncSender<std::result::Result<(), String>>,
) -> Result<()> {
    CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;
    let _apartment = Apartment;
    let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
    let endpoint = devices.GetDevice(&HSTRING::from(id))?;
    let mut client: IAudioClient = endpoint.Activate(CLSCTX_ALL, None)?;
    let mut minimum = 0;
    client.GetDevicePeriod(None, Some(&mut minimum))?;
    if minimum <= 0 {
        return Err("Invalid exclusive device period".into());
    }
    let format = WAVEFORMATEX {
        wFormatTag: 1,
        nChannels: 2,
        nSamplesPerSec: rate,
        nAvgBytesPerSec: rate * 4,
        nBlockAlign: 4,
        wBitsPerSample: 16,
        cbSize: 0,
    };
    let mode = AUDCLNT_SHAREMODE_EXCLUSIVE;
    if !client.IsFormatSupported(mode, &format, None).is_ok() {
        return Err("Exclusive output requires stereo PCM16 at the project sample rate".into());
    }
    let requested = period(minimum, profile);
    let initialize = |audio: &IAudioClient, duration| {
        audio.Initialize(
            mode,
            AUDCLNT_STREAMFLAGS_EVENTCALLBACK,
            duration,
            duration,
            &format,
            None,
        )
    };
    if let Err(error) = initialize(&client, requested) {
        if error.code() != AUDCLNT_E_BUFFER_SIZE_NOT_ALIGNED {
            return Err(error.into());
        }
        let aligned = client.GetBufferSize()? as i64;
        drop(client);
        client = endpoint.Activate(CLSCTX_ALL, None)?;
        initialize(
            &client,
            (aligned * 10_000_000 + rate as i64 / 2) / rate as i64,
        )?;
    }
    let frames = client.GetBufferSize()?;
    if frames == 0 || frames > rate {
        return Err("Invalid exclusive buffer size".into());
    }
    let event = Event(CreateEventW(None, false, false, PCWSTR::null())?);
    client.SetEventHandle(event.0)?;
    let output: IAudioRenderClient = client.GetService()?;
    let clock: IAudioClock = client.GetService()?;
    let frequency = clock.GetFrequency()?;
    if frequency == 0 {
        return Err("Invalid endpoint clock".into());
    }
    let latency = client.GetStreamLatency()?;
    stats.stream_us.store(latency.max(0) as u64 / 10, Relaxed);
    stats.callback_frames.store(frames as u64, Relaxed);
    let mut adapter = Adapter {
        block: [0.0; 256],
        offset: FRAMES,
        render,
    };
    let mut submitted = frames as u64;
    let mut previous: Option<Instant> = None;
    let budget = frames as u64 * 1_000_000_000 / rate as u64;
    let _priority = super::scheduling::AudioTask::enter();
    output.GetBuffer(frames)?;
    output.ReleaseBuffer(frames, AUDCLNT_BUFFERFLAGS_SILENT.0 as u32)?;
    client.Start()?;
    ready.send(Ok(()))?;
    while !stop.load(Relaxed) {
        if WaitForSingleObject(event.0, 1000) != WAIT_OBJECT_0 {
            return Err("Exclusive device event timeout".into());
        }
        let begin = Instant::now();
        let mut position = 0;
        clock.GetPosition(&mut position, None)?;
        let played = (position as u128 * rate as u128 / frequency as u128) as u64;
        if played <= submitted {
            stats
                .playback_us
                .fetch_add((submitted - played) * 1_000_000 / rate as u64, Relaxed);
            stats.timestamps.fetch_add(1, Relaxed);
        } else {
            stats.clock_gaps.fetch_add(1, Relaxed);
            submitted = played;
        }
        let ptr = output.GetBuffer(frames)?;
        let samples = std::slice::from_raw_parts_mut(ptr.cast::<i16>(), frames as usize * 2);
        let (next, offsets) = layout(frames as usize, FRAMES - adapter.offset);
        stats.next_blocks.store(next as u64, Relaxed);
        stats.offset_frames.fetch_add(offsets as u64, Relaxed);
        adapter.fill(samples, 2);
        output.ReleaseBuffer(frames, 0)?;
        submitted += frames as u64;
        let ns = begin.elapsed().as_nanos() as u64;
        if let Some(last) = previous {
            if begin.duration_since(last).as_nanos() as u64 > budget * 3 / 2 {
                stats.gaps.fetch_add(1, Relaxed);
            }
        }
        previous = Some(begin);
        stats.callbacks.fetch_add(1, Relaxed);
        stats.frames.fetch_add(frames as u64, Relaxed);
        stats.render_ns.fetch_add(ns, Relaxed);
        stats.max_ns.fetch_max(ns, Relaxed);
        if ns > budget {
            stats.late.fetch_add(1, Relaxed);
        }
    }
    client.Stop()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{layout, period};
    #[test]
    fn alignment_tracks_partial_quanta() {
        assert_eq!(layout(144, 0), (1, 128));
        assert_eq!(layout(144, 16), (2, 16));
        assert_eq!(layout(144, 112), (1, 112));
        assert_eq!(layout(288, 0), (2, 384));
        assert_eq!(layout(64, 64), (1, 0));
    }
    #[test]
    fn profiles_respect_endpoint_minimum() {
        assert_eq!(
            [8, 20, 40].map(|ms| period(30000, ms)),
            [40000, 50000, 60000]
        );
        assert_eq!([8, 20, 40].map(|ms| period(70000, ms)), [70000; 3]);
    }
}
