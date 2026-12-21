# Buffered transport discontinuities

At 48 kHz a full 32-block stereo queue holds 85.33 ms. The producer previously left the whole queue audible after a seek or hard stop. A newly attached worker also started at frame zero even if the context was already running.

Wait asynchronously for the first consumer clock publication before producing audio. Keep command processing active while the context is suspended. The buffered worker uses the ring clock directly so dropping queued blocks can shorten its render horizon. Direct rendering keeps the monotonic QuantumClock workaround.

For explicit seeks, timestamp-based restarts and hard stops, publish the current write boundary with a generation. The consumer alone retires old slots. It fades the last delivered sample to zero, wakes the producer and fades in after priming. Newer audio survives the discard. The clock snapshot carries the acknowledged generation. A racing update waits for another pull without spinning on the audio thread.

The worker counts consecutive blocks since the last MIDI output or transport anchor. Keep the queue intact if it still contains such a block because the event has already left the worker. A normal pause also drains the queue. Arbitrary plugin state cannot be rolled back to the last heard sample, and an internal seek would emit a MIDI Song Position message. Recording uses direct playback.

Exercise full and partial queues, repeated seeks while suspended, frame and counter wrap, a parked producer, protected events and startup after frame zero. In an isolated muted Edge AudioContext, feed distinct constant values through PlaybackRing for 3,000 pulls at 48 kHz. Issue 18 discards from the worker and check the final sample against the generation visible before each pull. All 19 signals arrived, with no stale nonzero block endings or gap increments. There were 49 blocks ending at zero after startup, including intentional fades and refill time. This test exercises the ring and worker protocol independently of the editor, device output and plugin state.
