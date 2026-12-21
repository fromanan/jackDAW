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
