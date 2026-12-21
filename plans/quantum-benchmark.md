# WASM quantum benchmark

Run node ../../../node_modules/vitest/vitest.mjs run test/realtime-quantum-bench.test.ts from packages/studio/core-wasm against a matched release engine and device set. The loadFullEngine helper uses dist by default. The test connects a real box graph and waits for sync checksums before playback. Sixteen independently routed Tape tracks resample a shared, resident, 12-second stereo source from 44.1 to 48 kHz. The source has 440 Hz and 659 Hz channels. Metronome and output maximizer are off.

Warm up for 512 blocks, then time only engine.render() for 3,000 blocks of 128 samples, or eight seconds of audio rendered without pacing. Report nearest-rank wall-clock percentiles, maximum, strict overruns of the 2,666.67 microsecond budget and linear memory size before warmup, after warmup and at completion. Outside the timed interval check every channel of every measured block for finite, nonzero energy. Close the sync connection even on failure.

One existing-dist run on the shared workstation measured 96, 538.2 and 2,251.4 microseconds at p50, p95 and p99, with a 13,592.7 microsecond maximum. 26 of 3,000 renders exceeded budget. All three memory snapshots were 42,008,576 bytes. The lowest channel energy in any measured block was 3.6011.

Timings include OS preemption and runtime pauses. They exclude browser worklet overhead, ring delivery, master analysis and device I/O. An overrun is a risk indicator, not a confirmed audible dropout. Stable linear memory size does not establish zero allocations. Compare repeated runs under matching load and record the exact fixture used. Timing and memory observations are diagnostic only.

The release engine now exposes Talc's cumulative allocation count and allocated bytes as u64 values. The counters were already enabled. Read them outside the timed loop and compare deltas after warmup. Verify the starting totals are positive and fail the benchmark if this steady workload starts allocating. Older modules report unavailable. Live heap size alone would hide temporary allocations and in-place growth.

Rebuilt engine observations on the shared workstation, using the release engine from crates/target/wasm32-unknown-unknown/release and the existing device modules. Each row is a fresh engine. All timings are microseconds.

| Run | p50 | p95 | p99 | Maximum | Over budget |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initial | 91.2 | 516.9 | 1573.7 | 39040.3 | 16 |
| Repeat | 86.2 | 128.0 | 500.8 | 12346.4 | 8 |
| With cumulative counters | 96.4 | 577.2 | 1727.3 | 21452.3 | 17 |

All three linear memory snapshots remained 42,008,576 bytes in each run. The instrumented run measured zero new engine heap allocations and zero allocated bytes during the measured blocks. Live heap remained 24,231,734 bytes. The remaining timing outliers in this run cannot be attributed to new Talc allocations. The workload does not cover cold starts, edits, page faults, script/plugin heaps, JS allocation or device callback scheduling. The spread is too large to infer a change in latency between builds.

A second instrumented run with the zero-allocation assertion enabled also passed. It measured 92.9, 316.7 and 1,798 microseconds at p50, p95 and p99, a maximum of 45,893.7 microseconds, and 22 overruns. Live heap stayed at 24,232,050 bytes with zero new allocations or allocated bytes. Linear memory remained at 42,008,576 bytes.

## Separating render time from pauses

Record starts and durations in preallocated arrays using the Node performance timeline. Observe GC entries, let observer notifications drain after the memory snapshots and count each slow render overlapping any collection once. Also measure intervals between calls. These include validation and scheduling delays. Neither metric measures thread CPU time.

Two runs against the rebuilt release engine on the shared workstation saw 3 and 21 over-budget renders out of 3,000 each. Their p99 values were 797.4 and 1,996.5 microseconds and their maxima were 10.21 and 18.79 ms. Neither run recorded a GC event in the measured interval or any new engine allocations. Between renders, one and three intervals respectively exceeded budget, reaching 7.21 and 12.45 ms. Delays also occurred outside DSP. These runs cannot assign a cause to individual stalls.

## Browser delivery control

Run an isolated Edge AudioContext at 48 kHz with a real-time AudioWorklet pulling 3,000 stereo quanta from PlaybackRing. Feed constant nonzero samples from a dedicated worker, check the last sample after priming, then mute both channels before output. Trace Web Audio and V8 GC on the worklet and worker. This exercises ring delivery separately from the engine, plugins and physical output.

With a producer filling up to eight blocks per turn, no gaps or post-start silent blocks were observed. The 3,000 V8 worklet calls took at most 343 microseconds. As a positive control, use the 32-block refill limit and message-channel yield, then stall the producer for 120 ms near the midpoint. One gap and 13 blocks ending in silence were observed. Neither trace showed a major or minor GC on those two threads. Repeat with a representative plugin session before drawing conclusions about browser GC under load.

## Quantum benchmark scheduling evidence

The existing benchmark measures the wall time of each render call. A long call may include thread descheduling, garbage collection, JIT compilation or actual rendering. Keep the timed loop unchanged and collect two additional observations.

* Read OS thread CPU time around the entire 3,000-block loop, including output validation and its JavaScript bookkeeping. Calibrate the smallest positive CPU step during a 100 ms probe. On this Windows host the steps reached 15,000 microseconds, larger than one 2,667 microsecond budget. Per-block CPU attribution would be misleading. A wall versus CPU difference is a coarse estimate of time off CPU across the loop and does not explain individual misses.
* An independent Node worker sleeps through Atomics.wait with a requested one millisecond timeout and writes monotonic timestamps to a fixed shared buffer. It neither messages nor samples the render thread during measurement. Record the actual median wake interval before measurement. Count intervals exceeding this median by more than a quantum and compare overruns only with the portion after the expected wake. Report insufficient calibration below five baseline intervals and whether the timestamps cover the measured window.

A controlled wait on the measuring thread took 125.275 ms wall time with 0 microseconds of charged thread CPU. The independent worker recorded 19 monotonic timestamps covering the wait and calibration, with 15.058 ms median spacing and 16.180 ms maximum. This illustrates why a fixed one millisecond wake assumption would be wrong.

Coincidence is not causation. Timer coalescing, worker scheduling, CPU contention and process-wide pauses can all delay the witness. A normal witness does not rule out preemption of the audio thread. Coarse wake intervals leave short disturbances unresolved. The worker adds some scheduling load. Node measurements do not establish browser or device callback reliability.

The rebuilt release run with complete witness coverage measured 597.37 ms of wall time and 313 ms of charged thread CPU for the loop. The smallest measured CPU step was 16 ms. There were 19 over-budget renders out of 3,000, with a median of 92.5 microseconds, p99 of 1.506 ms and maximum of 15.578 ms. Four between-render intervals also exceeded budget. No GC events or engine allocations were recorded. The witness had a baseline of 15.221 ms and maximum of 16.745 ms, so no wake was over a quantum later than baseline. This supports investigating render-thread scheduling separately from DSP costs. The witness cannot resolve individual 2.667 ms deadlines on this host.
