use crate::biquad::{BiquadCoeff, BiquadMono, BiquadProcessor};
const PHASES: [[f64; 12]; 4] = [
    [
        0.0017089843750,
        0.0109863281250,
        -0.0196533203125,
        0.0332031250000,
        -0.0594482421875,
        0.1373291015625,
        0.9721679687500,
        -0.1022949218750,
        0.0476074218750,
        -0.0266113281250,
        0.0148925781250,
        -0.0083007812500,
    ],
    [
        -0.0291748046875,
        0.0292968750000,
        -0.0517578125000,
        0.0891113281250,
        -0.1665039062500,
        0.4650878906250,
        0.7797851562500,
        -0.2003173828125,
        0.1015625000000,
        -0.0582275390625,
        0.0330810546875,
        -0.0189208984375,
    ],
    [
        -0.0189208984375,
        0.0330810546875,
        -0.0582275390625,
        0.1015625000000,
        -0.2003173828125,
        0.7797851562500,
        0.4650878906250,
        -0.1665039062500,
        0.0891113281250,
        -0.0517578125000,
        0.0292968750000,
        -0.0291748046875,
    ],
    [
        -0.0083007812500,
        0.0148925781250,
        -0.0266113281250,
        0.0476074218750,
        -0.1022949218750,
        0.9721679687500,
        0.1373291015625,
        -0.0594482421875,
        0.0332031250000,
        -0.0196533203125,
        0.0109863281250,
        0.0017089843750,
    ],
];
#[derive(Default)]
struct Channel {
    shelf: BiquadMono,
    high: BiquadMono,
    history: [f64; 24],
    cursor: usize,
}
impl Channel {
    fn process(
        &mut self,
        sample: f64,
        shelf: &BiquadCoeff,
        high: &BiquadCoeff,
        peak: &mut f64,
    ) -> f64 {
        self.cursor = (self.cursor + 11) % 12;
        self.history[self.cursor] = sample;
        self.history[self.cursor + 12] = sample;
        *peak = peak.max(sample.abs());
        for taps in &PHASES {
            let mut sum = 0.0;
            for (index, tap) in taps.iter().enumerate() {
                sum += tap * self.history[self.cursor + index];
            }
            *peak = peak.max(sum.abs());
        }
        let filtered = self
            .high
            .process_frame(high, self.shelf.process_frame(shelf, sample));
        filtered * filtered
    }
}
fn level(power: f64) -> f64 {
    if power > 1e-12 {
        -0.691 + 10.0 * libm::log10(power)
    } else {
        -120.0
    }
}
fn bin(db: f64) -> usize {
    (((db + 70.0) / 0.1) as usize).min(799)
}
fn center(index: usize) -> f64 {
    -70.0 + (index as f64 + 0.5) * 0.1
}
struct Histogram([u32; 800]);
impl Histogram {
    fn add(&mut self, db: f64) {
        if db >= -70.0 {
            self.0[bin(db)] += 1;
        }
    }
    fn mean(&self, start: usize) -> f64 {
        let mut energy = 0.0;
        let mut count = 0.0;
        for (index, &hits) in self.0.iter().enumerate().skip(start) {
            if hits == 0 {
                continue;
            }
            energy += hits as f64 * libm::pow(10.0, (center(index) + 0.691) / 10.0);
            count += hits as f64;
        }
        level(energy / f64::max(count, 1.0))
    }
    fn percentile(&self, start: usize, fraction: f64) -> f64 {
        let total: u64 = self.0[start..].iter().map(|&hits| hits as u64).sum();
        if total == 0 {
            return -70.0;
        }
        let target = fraction * total as f64;
        let mut running = 0;
        for (index, &hits) in self.0.iter().enumerate().skip(start) {
            running += hits as u64;
            if running as f64 >= target {
                return center(index);
            }
        }
        center(799)
    }
}
pub struct Loudness {
    shelf: BiquadCoeff,
    high: BiquadCoeff,
    channels: [Channel; 2],
    peak: f64,
    block: usize,
    samples: usize,
    sum: f64,
    cursor: usize,
    momentary: [f32; 4],
    short: [f32; 30],
    integrated: Histogram,
    range: Histogram,
}
fn mean(values: &[f32]) -> f64 {
    values.iter().map(|&value| value as f64).sum::<f64>() / values.len() as f64
}
impl Loudness {
    pub fn new(rate: f64) -> Self {
        let mut shelf = BiquadCoeff::new();
        let mut high = BiquadCoeff::new();
        let k = libm::tan(core::f64::consts::PI * 1681.974450955533 / rate);
        let q = k / 0.7071752369554196;
        let vh = libm::pow(10.0, 3.999843853973347 / 20.0);
        let vb = libm::pow(vh, 0.4996667741545416);
        shelf.set_normalized_coefficients(
            vh + vb * q + k * k,
            2.0 * (k * k - vh),
            vh - vb * q + k * k,
            1.0 + q + k * k,
            2.0 * (k * k - 1.0),
            1.0 - q + k * k,
        );
        let k = libm::tan(core::f64::consts::PI * 38.13547087602444 / rate);
        let q = k / 0.5003270373238773;
        let a = 1.0 + q + k * k;
        high.set_normalized_coefficients(a, -2.0 * a, a, a, 2.0 * (k * k - 1.0), 1.0 - q + k * k);
        Self {
            shelf,
            high,
            channels: Default::default(),
            peak: 0.0,
            block: (rate * 0.1 + 0.5) as usize,
            samples: 0,
            sum: 0.0,
            cursor: 0,
            momentary: [0.0; 4],
            short: [0.0; 30],
            integrated: Histogram([0; 800]),
            range: Histogram([0; 800]),
        }
    }
    pub fn reset(&mut self) {
        self.channels = Default::default();
        self.peak = 0.0;
        self.samples = 0;
        self.sum = 0.0;
        self.cursor = 0;
        self.momentary.fill(0.0);
        self.short.fill(0.0);
        self.integrated.0.fill(0);
        self.range.0.fill(0);
    }
    pub fn process(&mut self, left: &[f32], right: &[f32]) {
        for (&l, &r) in left.iter().zip(right) {
            self.sum += self.channels[0].process(l as f64, &self.shelf, &self.high, &mut self.peak)
                + self.channels[1].process(r as f64, &self.shelf, &self.high, &mut self.peak);
            self.samples += 1;
            if self.samples == self.block {
                let power = self.sum / self.samples as f64;
                self.momentary[self.cursor % 4] = power as f32;
                self.short[self.cursor % 30] = power as f32;
                self.cursor = (self.cursor + 1) % 60;
                self.integrated.add(level(power));
                self.range.add(level(mean(&self.short)));
                self.sum = 0.0;
                self.samples = 0;
            }
        }
    }
    pub fn values(&self) -> [f32; 5] {
        let gate = bin(self.integrated.mean(0) - 10.0);
        let start = bin(self.range.mean(0) - 20.0);
        [
            level(mean(&self.momentary)) as f32,
            level(mean(&self.short)) as f32,
            self.integrated.mean(gate) as f32,
            (self.range.percentile(start, 0.95) - self.range.percentile(start, 0.1)) as f32,
            if self.peak > 1e-7 {
                (20.0 * libm::log10(self.peak)) as f32
            } else {
                -120.0
            },
        ]
    }
}
