# Buffered playback clock

A worker could observe the next output frame and the old queue depth between two worklet stores. The resulting one-block overshoot permanently moved the monotonic quantum clock ahead. The old 32-bit frame value also wrapped after about 24.9 hours at 48 kHz.

Use the existing shared header. Word 3 publishes a version selecting one of two triples in words 4 through 9. Each triple holds the low and high words of the next output frame and the matching consumed-block count. The worklet writes the inactive triple and publishes its version before releasing a slot. It never waits or allocates. The single producer combines its own write position with a stable snapshot, retrying only if publication changed during its read. Queue arithmetic remains unsigned modulo 2^32. Silence advances the frame without consuming a slot.

All four PlaybackRing tests passed locally. They cover interrupted publication and slot release, frame and queue wraparound, priming, gap fades, order, overflow and wakeup. This is a deterministic simulation of the interleaving. Browser scheduling under sustained load remains unmeasured.
