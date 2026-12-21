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

    pub fn prepare_seek(&self, frame: usize) -> bool {
        let first = frame.saturating_sub(2);
        let ahead = if self.words[1].get() >= 8 {2 * PAGE} else {PAGE};
        self.prepare_range(first, first.saturating_add(ahead))
    }

    pub fn prepare_range(&self, first: usize, last: usize) -> bool {
        if first >= self.frames {return true;}
        let table = HEADER + self.words[1].get() as usize;
        let mut ready = true;
        for page in first / PAGE..=last.min(self.frames - 1) / PAGE {
            let slot = self.words[table + page].get();
            if slot == 0 || slot == u32::MAX {
                self.request(page);
                ready = false;
            } else {
                self.words[HEADER + slot as usize - 1].set(self.words[2].get().saturating_add(2));
            }
        }
        ready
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
        // The pump advances once before replies arrive. Rank current and next above those replies.
        let stamp = self.words[2].get().saturating_add(3);
        if self.words[HEADER + slot].get() != stamp {
            self.words[HEADER + slot].set(stamp);
            let next = (page + 1) * PAGE;
            if self.words[1].get() >= 8 {
                self.prepare_range(next, next.saturating_add(PAGE));
                self.request(page + 3);
            } else {
                self.prepare_range(next, next);
                if self.words[1].get() >= 6 {self.request(page + 2);}
            }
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
    fn seek_requests_both_pages_without_counting_misses() {
        let words = alloc::vec![Cell::new(0); HEADER + 8 + 4];
        words[1].set(8);
        words[2].set(12);
        let plane = StreamPlane {words: &words, frames: 4 * PAGE, channels: 1, channel: 0};
        assert!(!plane.prepare_range(PAGE - 1, PAGE + 128));
        assert!(!plane.prepare_range(PAGE - 1, PAGE + 128));
        assert_eq!(words[3].get(), 2);
        assert_eq!(words[5].get(), 0);
        words[HEADER + 8].set(1);
        words[HEADER + 9].set(2);
        assert!(plane.prepare_range(PAGE - 1, PAGE + 128));
        assert_eq!(words[HEADER + 1].get(), 14);
        assert!(plane.prepare_range(4 * PAGE, usize::MAX));
    }

    #[test]
    fn playback_keeps_the_next_page_hot_across_pumps() {
        let words = alloc::vec![Cell::new(0); HEADER + 8 + 4 + 2 * PAGE];
        words[1].set(8);
        words[2].set(10);
        words[HEADER + 8].set(1);
        words[HEADER + 9].set(2);
        let plane = StreamPlane {words: &words, frames: 4 * PAGE, channels: 1, channel: 0};
        plane.at(PAGE - 2048);
        assert_eq!(words[HEADER].get(), 13);
        assert_eq!(words[HEADER + 1].get(), 12);
        words[2].set(11);
        plane.at(PAGE - 1536);
        assert_eq!(words[HEADER].get(), 14);
        assert_eq!(words[HEADER + 1].get(), 13);
        assert_eq!(words[3].get(), 2);
        assert_eq!(words[6].get(), 2);
        assert_eq!(words[7].get(), 3);
        words[HEADER + 10].set(3);
        words[2].set(12);
        plane.at(PAGE - 1024);
        assert_eq!(words[HEADER + 2].get(), 14);
        assert_eq!(words[3].get(), 2);
    }

    #[test]
    fn seek_prepares_two_forward_pages_before_the_next_storage_stall() {
        let words = alloc::vec![Cell::new(0); HEADER + 8 + 176];
        words[1].set(8);
        let plane = StreamPlane {words: &words, frames: 176 * PAGE, channels: 1, channel: 0};
        assert!(!plane.prepare_seek(792000));
        assert_eq!(words[3].get(), 3);
        assert_eq!(words[8].get(), 50);
        words[HEADER + 8 + 48].set(1);
        words[HEADER + 8 + 49].set(2);
        assert!(!plane.prepare_seek(792000));
        words[HEADER + 8 + 50].set(3);
        assert!(plane.prepare_seek(792000));
    }

    #[test]
    fn pressure_cache_prefetches_two_pages_without_expanding() {
        let words = alloc::vec![Cell::new(0); HEADER + 6 + 8 + PAGE];
        words[1].set(6);
        words[2].set(10);
        words[HEADER + 6 + 2].set(1);
        let plane = StreamPlane {words: &words, frames: 8 * PAGE, channels: 1, channel: 0};
        plane.at(3 * PAGE - 1);
        assert_eq!(words[3].get(), 3);
        assert_eq!(words[6].get(), 3);
        assert_eq!(words[7].get(), 4);
        assert_eq!(words[8].get(), 1);
        assert_eq!(words[5].get(), 0);
    }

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
