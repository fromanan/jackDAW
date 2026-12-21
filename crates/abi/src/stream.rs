use core::cell::Cell;
use math::Plane;

pub const PAGE: usize = 16384;
pub const REQUESTS: usize = 16;
pub const HEADER: usize = 6 + REQUESTS;

#[derive(Clone, Copy)]
pub struct StreamPlane<'a> {
    words: &'a [Cell<u32>],
    frames: usize,
    channels: usize,
    channel: usize
}

impl<'a> StreamPlane<'a> {
    pub fn require_resident(&self) {self.words[4].set(1);}

    #[cfg(target_family = "wasm")]
    pub(super) unsafe fn from_sample(sample: &'a super::SampleRef, channel: u32) -> Self {
        let ptr = sample.frames_ptr as *const Cell<u32>;
        let words = core::slice::from_raw_parts(ptr, (*ptr).get() as usize);
        Self {words, frames: sample.frame_count as usize, channels: sample.channel_count as usize, channel: channel as usize}
    }

    #[inline]
    fn request(&self, page: usize) {
        let table = HEADER + self.words[1].get() as usize;
        if page >= self.frames.div_ceil(PAGE) || self.words[table + page].get() != 0 {return;}
        let count = self.words[3].get() as usize;
        if count >= REQUESTS {return;}
        self.words[6 + count].set(page as u32);
        self.words[3].set(count as u32 + 1);
        self.words[table + page].set(u32::MAX);
    }
}

impl Plane for StreamPlane<'_> {
    fn len(&self) -> usize {self.frames}

    #[inline]
    fn at(&self, index: usize) -> f32 {
        if index >= self.frames {return 0.0;}
        let page = index / PAGE;
        let offset = index % PAGE;
        let table = HEADER + self.words[1].get() as usize;
        let slot = self.words[table + page].get();
        if slot == 0 || slot == u32::MAX {
            self.request(page);
            self.words[5].set(self.words[5].get().saturating_add(1));
            return 0.0;
        }
        let slot = slot as usize - 1;
        let stamp = self.words[2].get();
        if self.words[HEADER + slot].get() != stamp {
            self.words[HEADER + slot].set(stamp);
            self.request(page + 1);
            if page > 0 {self.request(page - 1);}
        }
        let data = table + self.frames.div_ceil(PAGE);
        f32::from_bits(self.words[data + (slot * self.channels + self.channel) * PAGE + offset].get())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    extern crate alloc;

    #[test]
    fn stereo_pages_and_deduplicated_misses() {
        let words = alloc::vec![Cell::new(0); HEADER + 2 + 4 + 4 * PAGE];
        words[1].set(2);
        words[2].set(1);
        words[HEADER + 2].set(1);
        words[HEADER + 2 + 4 + PAGE + 3].set(0.75f32.to_bits());
        let plane = StreamPlane {words: &words, frames: 4 * PAGE, channels: 2, channel: 1};
        assert_eq!(plane.at(3), 0.75);
        assert_eq!(plane.at(PAGE), 0.0);
        assert_eq!(plane.at(PAGE + 4), 0.0);
        assert_eq!(words[3].get(), 1);
        assert_eq!(words[6].get(), 1);
        assert_eq!(plane.at(4 * PAGE), 0.0);
        assert_eq!(words[5].get(), 2);
    }
}
