mod bridge;
use cpal::traits::{DeviceTrait, HostTrait};
use jackdaw_native_audio::{device, host, start_engine, Block, Result, Stats};
use std::{
    sync::{atomic::Ordering::Relaxed, Arc},
    thread,
    time::Duration,
};
fn main() -> Result<()> {
    let args: Vec<_> = std::env::args().collect();
    if args.get(1).is_some_and(|command| command == "serve") {
        return bridge::serve();
    }
    let backend = host(args.get(1).map_or("wasapi", String::as_str))?;
    let Some(name) = args.get(2) else {
        for dev in backend.output_devices()? {
            println!(
                "{} {:?}",
                dev.description()?.name(),
                dev.default_output_config()
            );
        }
        return Ok(());
    };
    let device = device(&backend, name)?;
    let rate = device.default_output_config()?.sample_rate();
    println!("{} {} Hz", device.description()?.name(), rate);
    for ms in [8, 20, 40] {
        let stats = Arc::new(Stats::default());
        let mut phases = [0.0f64; 64];
        let mut filters = [[0.0f64; 2]; 64];
        let mut meters = Box::new(engine::master::Master::new(rate as f32));
        let stream = start_engine(
            &device,
            rate,
            rate * ms / 1000,
            stats.clone(),
            |first| {
                if first {
                    engine::play();
                }
            },
            move |block: &mut Block| {
                for frame in 0..128 {
                    let mut sum = 0.0;
                    for (voice, phase) in phases.iter_mut().enumerate() {
                        *phase += std::f64::consts::TAU * (110 + 4 * voice) as f64 / rate as f64;
                        if *phase >= std::f64::consts::TAU {
                            *phase -= std::f64::consts::TAU;
                        }
                        let mut value = phase.sin();
                        for state in &mut filters[voice] {
                            *state += 0.1 * (value - *state);
                            value = *state;
                        }
                        sum += value;
                    }
                    block[frame] += (sum * 0.01) as f32;
                    block[frame + 128] = block[frame];
                }
                meters.process(block, 63);
                std::hint::black_box(&meters);
                for value in block {
                    *value *= 1e-8;
                }
            },
        )?;
        thread::sleep(Duration::from_secs(3));
        let read = || {
            [
                &stats.callbacks,
                &stats.frames,
                &stats.late,
                &stats.gaps,
                &stats.errors,
                &stats.render_ns,
                &stats.playback_us,
                &stats.timestamps,
            ]
            .map(|v| v.load(Relaxed))
        };
        let baseline = read();
        stats.max_ns.store(0, Relaxed);
        thread::sleep(Duration::from_secs(16));
        let mut values = read();
        for (counter, old) in values.iter_mut().zip(baseline) {
            *counter -= old;
        }
        drop(stream);
        let [calls, frames, late, gaps, errors, ns, us, stamps] = values;
        if calls == 0 || stamps == 0 || stats.errors.load(Relaxed) > 0 {
            return Err("No valid output timing or stream error".into());
        }
        println!("{ms} ms: callbacks={calls} frames={frames} mean_frames={:.1} estimated_ms={:.3} mean_render_ms={:.3} worst_ms={:.3} over_budget={late} long_intervals={gaps} errors={errors}",frames as f64/calls as f64,us as f64/stamps as f64/1000.0,ns as f64/calls as f64/1e6,stats.max_ns.load(Relaxed) as f64/1e6);
    }
    Ok(())
}
