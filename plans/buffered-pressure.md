# Buffered playback pressure

A buffered consumer can fill a missing block with silence while the browser still delivers output on time. Compare the cumulative PCM gap counter independently of browser underruns. Either source can trigger the existing five-second adaptation window after at least three new events in less than three seconds. Summing the counters could double count a single dropout.

Keep the playing, recording, automatic mode and engine replacement guards. The AudioHealth tests cover missing browser statistics, independent counter bursts, overlapping events, resets and stale intervals. A real playback session under load is outside this unit test.

## Playback reserve and endpoint checks

In Stable or automatic mode, signal heap pressure at 70% and release below 60%. Stop and recording clear the signal. During buffered playback the worker reduces optional analysis below 24 queued blocks and resumes it at 24. Heap pressure alone keeps the normal 32-block target (85.3 ms at 48 kHz). It does not change sampler polyphony, discard queued audio or move the playback clock. Startup and multi-tab protection can independently extend the queue.

Repeat the eight-track delayed seek check with nine 600 ms page service stalls and 48 ruler clicks. Compare the worklet mix against both reference channels. Track browser underruns during playback separately from startup. Use WASAPI loopback at the headset endpoint, correlate the first differences of the random channel in overlapping windows to account for Sonar processing and clock drift, and inspect capture flags, missing signal, silence and changes in alignment. Keep raw loopback data in memory. This checks the Windows endpoint before the headset transducers.

Before separating heap pressure from the build reserve, two consecutive bundled Studio runs on localhost matched 4,642,560 stereo frames across 96 seeks. Heap usage peaked at 353 MiB of 416 MiB. Sonar Gaming and HyperX Cloud III loopbacks retained the signal in 4,832 overlapping 40 ms windows per endpoint with no alignment jumps above three frames. Neither browser underruns nor capture overflow flags occurred in these runs. Earlier tests saw both browser underruns and headset gaps despite a continuous engine mix. The clean runs do not rule out downstream interruptions under other loads.

The live probe could not inspect the private queue. A separate check of AudioHealth, RenderHealth and PlaybackRing at 49, 297, 353, 260 and 69 MiB of 416 MiB produced depths of 32, 128, 128, 128 and 32 blocks. The 96 drained blocks stayed in order without starvation.

## Control latency under heap pressure

Record pointer-down on the Studio audio clock and locate the first frame of the corresponding crossfade in the captured worklet output. Report the median over the 13 ordinary seeks per phase separately from the three deliberately stalled seeks. Record the heap-pressure flag and the server build status. Compare against the normal phase in the same session because gap recovery or another active tab can still request longer buffering. This timing includes main-thread dispatch and audio-clock quantization and excludes downstream hardware output latency.

A cache that shrank to six slots during the test retained just one forward page after release. At 48 kHz that covers only 341 ms, shorter than the injected 600 ms stall. Request two pages ahead with six slots. With eight or more, keep the second warm and request a third. Source prefetch uses the existing slots and leaves the rendered queue and playback clock unchanged.

Before switching, check the seek destination and two forward pages when the cache has at least eight slots. Eight slots still allowed partial sample losses at page boundaries during rapid seeks. Allow ten slots under pressure if the reduced byte budget permits. This holds two pinned endpoints, five pages around playback and three at a new destination. Smaller budgets still use six to nine slots.

With the bundled Studio idle between builds, the heap reached 359 of 416 MiB. Median and maximum ordinary seek latency were 125.3 ms before, during and after pressure. The nine delayed seeks took 725.3 to 765.3 ms while previous audio continued. All 48 targets matched and 2,279,040 stereo frames had maximum error below 4e-9, with no browser underruns. Sonar loopback showed no gaps or alignment jumps in 2,372 windows, two of which had weak correlation. The HyperX endpoint was unavailable. With a build active, ordinary seeks still took 722.7 ms in all phases. One busy run reached all targets and another reached 47 of 48 without PCM mismatches.

## Concurrent builds

Keep the busy response compatible with older clients. Signal whether playback is shared separately. The initial single-tab policy under build load kept its normal render target and reduced optional analysis below three quarters full. After a new PCM gap, request extra buffering for five seconds while busy. Preserve startup priming and full protection for shared tabs and busy servers without the new header.

Repeat the delayed seek procedure during Jackdaw publication. Check both lease headers and the worker health flags. Two consecutive monitored runs matched all 96 seeks and 4,554,112 stereo frames within 6e-9. The last run had 44 of 44 busy single-tab responses and reached 352 of 416 MiB. Ordinary seeks had median and maximum 125.3 ms in each phase, down from a busy median of 722.7 ms. The 18 stalled seeks took 725.3 to 765.3 ms. One earlier run reached 47 of 48 targets with uninterrupted PCM.

The normal Sonar route delivered no HyperX loopback frames. A temporary WASAPI monitor fed the Sonar Gaming front channels to HyperX Cloud III at 48 kHz with eight 20 ms blocks of preroll. Both loopbacks passed all 4,740 windows each with no weak matches, gaps, capture faults or alignment jumps. The monitor closed after each run. This verifies the monitored endpoint only. Control timing excludes the monitor and hardware.

## Bounded reserve during contention

At 48 kHz the normal 32 blocks hold 85.3 ms. A 48-block build target still emptied during a busy run. Use 64 blocks for builds and 80 when playback is shared. The difference drains in 42.7 ms. Previously leaving a shared 256-block queue for 32 blocks could stall new rendering for 597.3 ms. Keep startup, the 16-block steady priming threshold, and the normal idle target intact. Use 80 blocks for five seconds after a PCM gap even when the build ends. Clear recovery on stop or recording. A previous build-only guard left gaps after publication unprotected. Check the ring through 58 consecutive pulls without a producer, including stereo order and handoff between reserve modes.

Run the eight-stream experiment with a real concurrent build and passive WASAPI captures only. Require 48 exact transitions and compare both channels against the summed sources. Check the Sonar Gaming and HyperX Cloud III endpoints independently. A clean worklet does not rule out downstream gaps, and unrelated headset audio can obscure the test signal. With the 64/80 targets, three diagnostic runs with Sonar temporarily at High priority kept the worklet and Sonar continuous but only reached 47, 47 and 48 targets. The last headset capture had an alignment jump. Restore Normal priority before acceptance tests.

The final pair at Normal priority used the default Sonar Gaming to HyperX route with no monitor. One run matched 2,367,232 rendered stereo frames with 46 of 48 targets. The other reported two source gaps (up to 2,049 frames), a 74 ms browser underrun and 3,837 mismatched frames. Other audio obscured 2,466 of 2,484 headset windows in that run. Repeated end-to-end acceptance remains open. The ring test proves bounded stall protection only.
