# Buffered playback pressure

A buffered consumer can fill a missing block with silence while the browser still delivers output on time. Compare the cumulative PCM gap counter independently of browser underruns. Either source can trigger the existing five-second adaptation window after at least three new events in less than three seconds. Summing the counters could double count a single dropout.

Keep the playing, recording, automatic mode and engine replacement guards. The AudioHealth tests cover missing browser statistics, independent counter bursts, overlapping events, resets and stale intervals. A real playback session under load is outside this unit test.

## Playback reserve and endpoint checks

Use the existing buffered playback reserve during high browser heap usage in Stable or automatic mode. Enter at 70% and release below 60% to avoid repeated transitions during collection. Stop and recording clear the heap request. Combine it with the independent server build request so a heartbeat cannot clear the other reason. The larger queue trades up to 256 ms of additional control latency at 48 kHz for more time to recover from scheduling stalls.

Repeat the eight-track delayed seek check with nine 600 ms page service stalls and 48 ruler clicks. Compare the worklet mix against both reference channels. Track browser underruns during playback separately from startup. Use WASAPI loopback at the headset endpoint, correlate the first differences of the random channel in overlapping windows to account for Sonar processing and clock drift, and inspect capture flags, missing signal, silence and changes in alignment. Keep raw loopback data in memory. This checks the Windows endpoint before the headset transducers.

Two consecutive bundled Studio runs on localhost matched 4,642,560 stereo frames across 96 seeks. Heap usage peaked at 353 MiB of 416 MiB. Sonar Gaming and HyperX Cloud III loopbacks retained the signal in 4,832 overlapping 40 ms windows per endpoint with no alignment jumps above three frames. Neither browser underruns nor capture overflow flags occurred in these runs. Earlier tests saw both browser underruns and headset gaps despite a continuous engine mix. The clean runs do not rule out downstream interruptions under other loads.

The live probe could not inspect the private queue. A separate check of AudioHealth, RenderHealth and PlaybackRing at 49, 297, 353, 260 and 69 MiB of 416 MiB produced depths of 32, 128, 128, 128 and 32 blocks. The 96 drained blocks stayed in order without starvation.
