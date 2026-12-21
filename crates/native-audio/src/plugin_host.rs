use crossbeam_queue::ArrayQueue;
use jackdaw_native_audio::{Block, Result, Stats, FRAMES};
use std::{
    fs,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering::Relaxed},
        mpsc::{self, Receiver, SyncSender},
        Arc, Once,
    },
    thread,
    time::{Duration, Instant},
};

pub enum Control {
    Data(Vec<u8>),
    Transport(u8, f64),
}
struct Quantum {
    samples: Block,
    position: f32,
    tempo: f32,
    playing: bool,
    ready: Instant,
}
#[derive(Default)]
pub struct Metrics {
    pub underruns: AtomicU64,
    pub blocks: AtomicU64,
    pub dwell: AtomicU64,
    pub render: AtomicU64,
    pub samples: AtomicU64,
    pub revisions: AtomicU64,
    pub failure: std::sync::Mutex<Option<String>>,
}
struct Worker {
    queue: ArrayQueue<Quantum>,
    metrics: Arc<Metrics>,
    stopped: AtomicBool,
    stats: Arc<Stats>,
    ms: u32,
}

fn target_blocks(frames: usize, ms: u32, underruns: u64, capacity: usize) -> usize {
    if frames == 0 {
        return capacity;
    }
    let reserve = match ms {
        8 => 0,
        20 => 1,
        _ => 2,
    };
    (frames.div_ceil(FRAMES) + reserve + underruns.min(4) as usize).clamp(2, capacity)
}
impl Worker {
    fn target(&self) -> usize {
        target_blocks(
            self.stats.callback_frames.load(Relaxed) as usize,
            self.ms,
            self.metrics.underruns.load(Relaxed),
            self.queue.capacity(),
        )
    }
}
pub struct Player {
    worker: Arc<Worker>,
    handle: thread::Thread,
    interrupt: v8::IsolateHandle,
    starving: bool,
}
impl Drop for Player {
    fn drop(&mut self) {
        self.worker.stopped.store(true, Relaxed);
        self.interrupt.terminate_execution();
        self.handle.unpark();
    }
}
impl Player {
    pub fn pull(&mut self, output: &mut Block) -> Option<(f64, f32, bool)> {
        if self.starving && self.worker.queue.len() < self.worker.target() {
            return None;
        }
        if let Some(block) = self.worker.queue.pop() {
            self.starving = false;
            self.worker.metrics.blocks.fetch_add(1, Relaxed);
            self.worker
                .metrics
                .dwell
                .fetch_add(block.ready.elapsed().as_micros() as u64, Relaxed);
            *output = block.samples;
            self.handle.unpark();
            return Some((block.position as f64, block.tempo, block.playing));
        }
        if !self.starving {
            self.worker.metrics.underruns.fetch_add(1, Relaxed);
        }
        self.starving = true;
        None
    }
}
pub fn spawn(
    rate: u32,
    ms: u32,
    packets: Vec<Vec<u8>>,
    metrics: Arc<Metrics>,
    stats: Arc<Stats>,
) -> Result<(Player, SyncSender<Control>)> {
    static INIT: Once = Once::new();
    INIT.call_once(|| {
        v8::V8::initialize_platform(v8::new_default_platform(2, false).make_shared());
        v8::V8::initialize();
    });
    let depth = ((rate as usize * 40).div_ceil(128000)).clamp(16, 128);
    let shared = Arc::new(Worker {
        queue: ArrayQueue::new(depth),
        stats,
        ms,
        metrics: metrics.clone(),
        stopped: AtomicBool::new(false),
    });
    let worker = shared.clone();
    let (tx, rx) = mpsc::sync_channel(32);
    let (started, wait) = mpsc::sync_channel(1);
    let (ready, primed) = mpsc::sync_channel(1);
    let join = thread::Builder::new()
        .name("Studio DSP".into())
        .stack_size(8 * 1024 * 1024)
        .spawn(move || {
            if let Err(error) = run(rate, packets, &worker, rx, started, &ready) {
                *worker.metrics.failure.lock().unwrap() = Some(error.to_string());
            }
        })?;
    let interrupt = wait.recv_timeout(Duration::from_secs(10))?;
    let player = Player {
        worker: shared,
        handle: join.thread().clone(),
        interrupt,
        starving: false,
    };
    if primed.recv_timeout(Duration::from_secs(40)).is_err() {
        return Err(metrics
            .failure
            .lock()
            .unwrap()
            .clone()
            .unwrap_or_else(|| "DSP startup timed out".into())
            .into());
    }
    Ok((player, tx))
}

fn run(
    rate: u32,
    packets: Vec<Vec<u8>>,
    worker: &Worker,
    rx: Receiver<Control>,
    started: SyncSender<v8::IsolateHandle>,
    ready: &SyncSender<()>,
) -> Result<()> {
    let dir = std::env::current_exe()?.with_file_name("modules");
    let source = format!(
        "globalThis.nativeRate={rate};\n{}\nglobalThis.nativeDSP",
        fs::read_to_string(dir.join("runtime.js"))?
    );
    let isolate =
        &mut v8::Isolate::new(v8::CreateParams::default().heap_limits(0, 256 * 1024 * 1024));
    started
        .send(isolate.thread_safe_handle())
        .map_err(|_| "Host closed")?;
    v8::scope!(let outer,isolate);
    let context = v8::Context::new(outer, Default::default());
    let scope = &mut v8::ContextScope::new(outer, context);
    v8::tc_scope!(let tc,scope);
    let code = v8::String::new(tc, &source).ok_or("Invalid runtime source")?;
    let Some(value) = v8::Script::compile(tc, code, None).and_then(|script| script.run(tc)) else {
        return Err(tc
            .exception()
            .map(|value| value.to_rust_string_lossy(tc))
            .unwrap_or_else(|| "DSP bootstrap failed".into())
            .into());
    };
    let function =
        v8::Local::<v8::Function>::try_from(value).map_err(|_| "Missing DSP function")?;
    #[cfg(windows)]
    let _priority = scheduling::AudioTask::enter();
    let mut startup = std::iter::once(fs::read(dir.join("runtime.bin"))?).chain(packets);
    let mut primed = false;
    let mut warm = 0;
    let mut data = [0.0f32; 262];
    while !worker.stopped.load(Relaxed) {
        if worker.queue.len() >= worker.target() {
            if !primed {
                ready.send(())?;
                primed = true;
            }
            thread::park_timeout(Duration::from_millis(3));
            continue;
        }
        let command = startup
            .next()
            .map(Control::Data)
            .or_else(|| rx.try_recv().ok());
        let nested: &mut v8::PinScope<'_, '_> = tc;
        v8::scope!(let local,nested);
        v8::tc_scope!(let frame,local);
        let recv = v8::undefined(frame);
        let begin = Instant::now();
        let result = match command {
            Some(Control::Data(bytes)) => {
                let store = v8::ArrayBuffer::new_backing_store_from_vec(bytes).make_shared();
                let packet = v8::ArrayBuffer::with_backing_store(frame, &store);
                if function
                    .call(frame, recv.into(), &[packet.into()])
                    .is_some()
                {
                    frame.perform_microtask_checkpoint();
                    continue;
                }
                None
            }
            action => {
                let (action, position) = match action {
                    Some(Control::Transport(action, position)) => (action, position),
                    _ => (4, 0.0),
                };
                let action = v8::Integer::new(frame, action as i32);
                let position = v8::Number::new(frame, position);
                function.call(frame, recv.into(), &[action.into(), position.into()])
            }
        };
        let Some(result) = result else {
            return Err(frame
                .exception()
                .map(|value| value.to_rust_string_lossy(frame))
                .unwrap_or_else(|| "DSP execution stopped".into())
                .into());
        };
        let view =
            v8::Local::<v8::Float32Array>::try_from(result).map_err(|_| "Invalid DSP output")?;
        let mut bytes = [0u8; 1048];
        if view.copy_contents(&mut bytes) != bytes.len() {
            return Err("Invalid quantum length".into());
        }
        for (sample, chunk) in data.iter_mut().zip(bytes.chunks_exact(4)) {
            *sample = f32::from_ne_bytes(chunk.try_into()?);
        }
        worker.metrics.samples.store(data[260] as u64, Relaxed);
        worker.metrics.revisions.store(data[261] as u64, Relaxed);
        if warm < 96 || (!primed && data[259] > 0.0) {
            warm += 1;
            frame.perform_microtask_checkpoint();
            continue;
        }
        worker
            .metrics
            .render
            .fetch_add(begin.elapsed().as_nanos() as u64, Relaxed);
        let _ = worker.queue.push(Quantum {
            samples: data[..256].try_into()?,
            position: data[256],
            tempo: data[257],
            playing: data[258] != 0.0,
            ready: Instant::now(),
        });
    }
    Ok(())
}

#[cfg(windows)]
mod scheduling {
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

#[cfg(test)]
mod tests {
    use super::target_blocks;
    #[test]
    fn startup_and_recovery_are_bounded() {
        assert_eq!(target_blocks(0, 8, 0, 16), 16);
        assert_eq!(target_blocks(480, 8, 1, 16), 5);
        assert_eq!(target_blocks(480, 8, u64::MAX, 16), 8);
        assert_eq!(target_blocks(4096, 40, 1, 16), 16);
    }
    #[test]
    fn rounds_partial_periods_and_preserves_profile_reserves() {
        assert_eq!(
            [8, 20, 40].map(|ms| target_blocks(480, ms, 0, 16)),
            [4, 5, 6]
        );
        assert_eq!(target_blocks(128, 8, 0, 16), 2);
        assert_eq!(target_blocks(513, 8, 0, 16), 5);
    }
}
