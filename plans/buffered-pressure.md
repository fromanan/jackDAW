# Buffered playback pressure

A buffered consumer can fill a missing block with silence while the browser still delivers output on time. Compare the cumulative PCM gap counter independently of browser underruns. Either source can trigger the existing five-second adaptation window after at least three new events in less than three seconds. Summing the counters could double count a single dropout.

Keep the playing, recording, automatic mode and engine replacement guards. The AudioHealth tests cover missing browser statistics, independent counter bursts, overlapping events, resets and stale intervals. A real playback session under load is outside this unit test.
