#[cfg(windows)]
pub mod exclusive;
use cpal::{
    traits::{DeviceTrait, HostTrait, StreamTrait},
    FromSample, SampleFormat, SizedSample, StreamConfig,
};
use std::{
    error::Error,
    sync::{
        atomic::{AtomicU64, Ordering::Relaxed},
        Arc,
    },
    time::Instant,
};
pub type Result<T> = std::result::Result<T, Box<dyn Error>>;
pub const FRAMES: usize = 128;
pub type Block = [f32; FRAMES * 2];
#[derive(Default)]
pub struct Stats {
    pub stream_us: AtomicU64,
    pub next_blocks: AtomicU64,
    pub offset_frames: AtomicU64,
    pub clock_gaps: AtomicU64,
    pub callbacks: AtomicU64,
    pub callback_frames: AtomicU64,
    pub frames: AtomicU64,
    pub late: AtomicU64,
    pub errors: AtomicU64,
    pub render_ns: AtomicU64,
    pub max_ns: AtomicU64,
    pub playback_us: AtomicU64,
    pub timestamps: AtomicU64,
    pub gaps: AtomicU64,
}
pub fn host(name: &str) -> Result<cpal::Host> {
    let id = cpal::available_hosts()
        .into_iter()
        .find(|id| id.name().eq_ignore_ascii_case(name))
        .ok_or("Backend unavailable in this build or no driver installed")?;
    Ok(cpal::host_from_id(id)?)
}
pub fn device(host: &cpal::Host, name: &str) -> Result<cpal::Device> {
    let mut matches = host
        .output_devices()?
        .filter(|device| device.description().is_ok_and(|desc| desc.name() == name));
    let found = matches.next().ok_or("Requested output not present")?;
    if matches.next().is_some() {
        return Err("Ambiguous device name".into());
    }
    Ok(found)
}
struct Adapter<F> {
    block: Block,
    offset: usize,
    render: F,
}
impl<F: FnMut(&mut Block)> Adapter<F> {
    fn fill<T: SizedSample + FromSample<f32>>(&mut self, output: &mut [T], channels: usize) {
        for frame in output.chunks_exact_mut(channels) {
            if self.offset == FRAMES {
                (self.render)(&mut self.block);
                self.offset = 0;
            }
            for (channel, dest) in frame.iter_mut().enumerate() {
                let value = if channel < 2 {
                    self.block[channel * FRAMES + self.offset]
                } else {
                    0.0
                };
                *dest = T::from_sample(if value.is_finite() {
                    value.clamp(-1.0, 1.0)
                } else {
                    0.0
                });
            }
            self.offset += 1;
        }
    }
}
pub fn start_engine(
    device: &cpal::Device,
    rate: u32,
    frames: u32,
    stats: Arc<Stats>,
    mut before_render: impl FnMut(bool) + Send + 'static,
    mut after_render: impl FnMut(&mut Block) + Send + 'static,
) -> Result<cpal::Stream> {
    let mut first = true;
    start(device, rate, frames, stats, move |block| {
        if first {
            engine::init(rate as f32);
        }
        before_render(first);
        first = false;
        engine::render();
        engine::copy_native_output(block);
        after_render(block);
    })
}
pub fn start(
    device: &cpal::Device,
    rate: u32,
    frames: u32,
    stats: Arc<Stats>,
    render: impl FnMut(&mut Block) + Send + 'static,
) -> Result<cpal::Stream> {
    let supported = device.default_output_config()?;
    let mut config = supported.config();
    if config.channels < 2 || rate != config.sample_rate || frames == 0 {
        return Err(
            "Expected a stereo-capable output at the requested rate and nonzero frames".into(),
        );
    }
    config.buffer_size = cpal::BufferSize::Fixed(frames);
    match supported.sample_format() {
        SampleFormat::F32 => open::<f32>(device, config, stats, render),
        SampleFormat::I16 => open::<i16>(device, config, stats, render),
        SampleFormat::I32 => open::<i32>(device, config, stats, render),
        SampleFormat::I24 => open::<cpal::I24>(device, config, stats, render),
        SampleFormat::F64 => open::<f64>(device, config, stats, render),
        _ => Err("Unsupported output sample format".into()),
    }
}
fn open<T: SizedSample + FromSample<f32>>(
    device: &cpal::Device,
    config: StreamConfig,
    stats: Arc<Stats>,
    render: impl FnMut(&mut Block) + Send + 'static,
) -> Result<cpal::Stream> {
    let mut adapter = Adapter {
        block: [0.0; 256],
        offset: FRAMES,
        render,
    };
    let errors = stats.clone();
    let channels = config.channels as usize;
    let rate = config.sample_rate as u64;
    let mut previous = None;
    let stream = device.build_output_stream(
        &config,
        move |data: &mut [T], info| {
            let start = Instant::now();
            let frames = (data.len() / channels) as u64;
            let period = frames * 1_000_000_000 / rate;
            stats.callback_frames.store(frames, Relaxed);
            adapter.fill(data, channels);
            let ns = start.elapsed().as_nanos() as u64;
            if let Some((last, prior)) = previous {
                if start.duration_since(last).as_nanos() as u64 > prior * 3 / 2 {
                    stats.gaps.fetch_add(1, Relaxed);
                }
            }
            previous = Some((start, period));
            let stamp = info.timestamp();
            if let Some(delay) = stamp.playback.duration_since(&stamp.callback) {
                stats
                    .playback_us
                    .fetch_add(delay.as_micros() as u64, Relaxed);
                stats.timestamps.fetch_add(1, Relaxed);
            }
            stats.callbacks.fetch_add(1, Relaxed);
            stats.frames.fetch_add(frames, Relaxed);
            stats.render_ns.fetch_add(ns, Relaxed);
            stats.max_ns.fetch_max(ns, Relaxed);
            if ns > period {
                stats.late.fetch_add(1, Relaxed);
            }
        },
        move |_| {
            errors.errors.fetch_add(1, Relaxed);
        },
        None,
    )?;
    stream.play()?;
    Ok(stream)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn preserves_partial_blocks_and_silences_extra_channels() {
        let mut count = 0;
        let mut adapter = Adapter {
            block: [0.0; 256],
            offset: 128,
            render: |block: &mut Block| {
                count += 1;
                block[..128].fill(count as f32 * 0.25);
                block[128..].fill(f32::NAN);
            },
        };
        let mut out = [1.0f32; 3 * 96];
        adapter.fill(&mut out, 3);
        adapter.fill(&mut out, 3);
        assert_eq!(&out[93..99], &[0.25, 0.0, 0.0, 0.5, 0.0, 0.0]);
    }
}
#[cfg(windows)]
pub mod scheduling {
    use std::ffi::c_void;
    #[link(name = "avrt")]
    extern "system" {
        fn AvSetMmThreadCharacteristicsW(name: *const u16, index: *mut u32) -> *mut c_void;
        fn AvRevertMmThreadCharacteristics(task: *mut c_void) -> i32;
    }
    pub struct AudioTask(*mut c_void);
    impl AudioTask {
        pub fn enter() -> Option<Self> {
            let name: Vec<u16> = "Pro Audio\0".encode_utf16().collect();
            let mut index = 0;
            let task = unsafe { AvSetMmThreadCharacteristicsW(name.as_ptr(), &mut index) };
            if task.is_null() {
                eprintln!(
                    "Audio scheduling unavailable: {}",
                    std::io::Error::last_os_error()
                );
                return None;
            }
            Some(Self(task))
        }
    }
    impl Drop for AudioTask {
        fn drop(&mut self) {
            if unsafe { AvRevertMmThreadCharacteristics(self.0) } == 0 {
                eprintln!(
                    "Audio scheduling cleanup failed: {}",
                    std::io::Error::last_os_error()
                );
            }
        }
    }
}
