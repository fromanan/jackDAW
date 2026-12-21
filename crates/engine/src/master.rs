use super::{ANALYSIS, RENDER_QUANTUM};
use alloc::{boxed::Box, vec, vec::Vec};
use dsp::{analyser::AudioAnalyser, loudness::Loudness, low_band_analyser::LowBandAnalyser};

pub struct Master {
    spectrum: Box<AudioAnalyser>,
    low: Box<LowBandAnalyser>,
    loudness: Loudness,
    levels: [f32; 4],
    window: Vec<[f32; 2]>,
    sums: [f64; 2],
    cursor: usize,
    decay: f64,
    smoothed: [f64; 3],
    stereo: [f32; 5],
    gonio: [f32; 1024],
    write: usize,
    pending: [f32; 512],
    waveform: [f32; 512],
    position: usize,
    loud: [f32; 5],
}
impl Master {
    pub fn new(rate: f32) -> Self {
        let rate = if rate.is_finite() {
            rate.clamp(8000.0, 384000.0)
        } else {
            48000.0
        };
        Self {
            spectrum: Box::new(AudioAnalyser::new(0.9)),
            low: Box::new(LowBandAnalyser::new(rate)),
            loudness: Loudness::new(rate as f64),
            levels: [0.0; 4],
            window: vec![[0.0; 2]; (rate as f64 * 0.3) as usize],
            sums: [0.0; 2],
            cursor: 0,
            decay: math::exp(-4.0 * RENDER_QUANTUM as f64 / rate as f64),
            smoothed: [0.0; 3],
            stereo: [0.0; 5],
            gonio: [0.0; 1024],
            write: 0,
            pending: [0.0; 512],
            waveform: [0.0; 512],
            position: 0,
            loud: [0.0; 5],
        }
    }
    pub fn process(&mut self, pcm: &[f32; RENDER_QUANTUM * 2], mask: u32) {
        let (left, right) = pcm.split_at(RENDER_QUANTUM);
        let mut peaks = [0.0f32; 2];
        let (mut ll, mut rr, mut lr, mut mid, mut side) = (0.0, 0.0, 0.0, 0.0, 0.0);
        for (&l, &r) in left.iter().zip(right) {
            let old = &mut self.window[self.cursor];
            for (channel, value) in [l, r].into_iter().enumerate() {
                peaks[channel] = peaks[channel].max(value.abs());
                let power = value * value;
                self.sums[channel] += power as f64 - old[channel] as f64;
                old[channel] = power;
            }
            self.cursor += 1;
            if self.cursor == self.window.len() {
                self.cursor = 0;
            }
            if mask & 8 != 0 {
                let (l, r) = (l as f64, r as f64);
                ll += l * l;
                rr += r * r;
                lr += l * r;
                mid += (l + r) * (l + r) * 0.25;
                side += (l - r) * (l - r) * 0.25;
            }
            if mask & 16 != 0 {
                self.gonio[self.write] = l;
                self.gonio[self.write + 1] = r;
                self.write = (self.write + 2) % 1024;
            }
        }
        for (channel, peak) in peaks.into_iter().enumerate() {
            self.levels[channel] = peak.max((self.levels[channel] as f64 * self.decay) as f32);
            self.levels[channel + 2] =
                math::sqrt(self.sums[channel].max(0.0) / self.window.len() as f64) as f32;
        }
        if mask & 8 != 0 {
            let values = [
                if ll > 1e-12 && rr > 1e-12 {
                    lr / math::sqrt(ll * rr)
                } else {
                    0.0
                },
                if mid + side > 1e-12 {
                    side / (mid + side)
                } else {
                    0.0
                },
                if ll + rr > 1e-12 {
                    (rr - ll) / (ll + rr)
                } else {
                    0.0
                },
            ];
            for (index, value) in values.into_iter().enumerate() {
                self.smoothed[index] += 0.1 * (value - self.smoothed[index]);
                self.stereo[index] = self.smoothed[index] as f32;
            }
            self.stereo[3] = math::sqrt(mid / RENDER_QUANTUM as f64) as f32;
            self.stereo[4] = math::sqrt(side / RENDER_QUANTUM as f64) as f32;
        }
        if mask & 5 != 0 {
            for index in (0..RENDER_QUANTUM).step_by(2) {
                self.pending[self.position] = left[index] + right[index];
                self.position += 1;
                if self.position == 512 {
                    self.waveform = self.pending;
                    self.position = 0;
                }
            }
            self.spectrum.process(left, right);
        }
        if mask & 2 != 0 {
            self.low.process(left, right);
        }
        if mask & 32 != 0 {
            self.loudness.process(left, right);
        }
    }
    pub fn read(&mut self, kind: u32) -> &[f32] {
        match kind {
            0 => &self.levels,
            1 => {
                self.spectrum.decay = true;
                self.spectrum.bins()
            }
            2 => {
                self.low.arm_decay();
                self.low.bins()
            }
            4 => &self.waveform,
            8 => &self.stereo,
            16 => &self.gonio,
            32 => {
                self.loud = self.loudness.values();
                &self.loud
            }
            _ => &[],
        }
    }
}
super::shared_static! {static MASTER:Option<Box<Master>>=None;}
pub(super) fn init(rate: f32) {
    unsafe {
        *MASTER.get() = Some(Box::new(Master::new(rate)));
    }
}
#[no_mangle]
pub extern "C" fn master_process(mask: u32) {
    if let Some(master) = unsafe { MASTER.get() }.as_mut() {
        master.process(unsafe { ANALYSIS.get() }, mask);
    }
}
#[no_mangle]
pub extern "C" fn master_read(kind: u32) -> *const f32 {
    let Some(master) = unsafe { MASTER.get() }.as_mut() else {
        return core::ptr::null();
    };
    match kind {
        64 => {
            master.loudness.reset();
        }
        128 => {
            master.window.fill([0.0; 2]);
            master.sums = [0.0; 2];
            master.levels = [0.0; 4];
            master.cursor = 0;
        }
        _ => return master.read(kind).as_ptr(),
    }
    core::ptr::null()
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn antiphase_keeps_spectrum_and_side_energy() {
        let mut master = Master::new(48000.0);
        let mut pcm = [0.0; 256];
        for index in 0..128 {
            pcm[index] = f64::sin(index as f64 * core::f64::consts::TAU / 32.0) as f32;
            pcm[128 + index] = -pcm[index];
        }
        for _ in 0..120 {
            master.process(&pcm, 63);
        }
        assert!(master.read(8)[0] < -0.99);
        assert_eq!(master.read(8)[3], 0.0);
        assert!(master.read(1)[32] > 0.1);
        assert!(master.read(4).iter().all(|&sample| sample == 0.0));
        assert!((master.read(0)[2] - 0.7071).abs() < 0.001);
        assert!(master.read(32)[0].is_finite());
    }
}
