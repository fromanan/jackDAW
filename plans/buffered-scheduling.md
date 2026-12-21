# Buffered playback scheduling

The producer fills at most 32 blocks per turn. The consumer wakes the producer every four reads. Use a single shared interval and one snapshot of the read counter to decide whether to park. If a batch already fits or a read races the atomic wait, yield through a worker-local message channel. This keeps command and resource messages eligible for delivery during sustained catch-up without relying on timer scheduling. Return the native asynchronous wait promise directly when parked. Close both yield ports on pump exit.

The output guard writes both channels completely during active rendering. Clear the reused worker buffers only while sleeping. This removes 256 redundant float writes per active stereo block, or 96,000 float writes per second at 48 kHz. This is a source-level count. No measured CPU saving is assumed.

Check PlaybackRing, OutputGuard and worklet-scope-guard. A real asynchronous atomic wait must resolve after a batch of reads. At exactly four free slots the producer must already request a refill. A partial refill after starvation must stay queued and silent until primed, count a single gap and fade in the oldest retained block. Browser scheduling and audible dropout rates need a separate playback run.
