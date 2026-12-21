# FFT and WASM worker audit

The offline spectrum analyser, tempo detection and Auto EQ reuse FFT plans. Precompute only index pairs that swap under bit reversal. Palindromic bit strings account for the fixed points. For 1,024 samples this costs 1,984 extra bytes per plan. No additional scratch allocation is needed per transform. Validate radix and lengths before touching either input.

A local Node 25.6.1 comparison transpiled the current and baseline sources to ES2022. Complex sine and cosine inputs produced identical float arrays across 13 sizes from 1 through 131,072. Timings below are median milliseconds across nine alternating rounds after one warmup round. Each round processed at least one million samples with zero fills before each transform, excluding construction. Shared machine timings are indicative only.

| Size | Before | After |
| --- | ---: | ---: |
| 256 | 56.53 | 57.73 |
| 1,024 | 86.59 | 79.99 |
| 2,048 | 116.13 | 88.22 |
| 4,096 | 99.17 | 90.01 |

OpenDrum uses WasmWorker for waveform previews. A cancelled job could resolve with binary abort data, and a failed replacement worker could leave all subsequent work hanging. Separate rejection from output, release failed endpoints and reject pending work. Use job IDs for FIFO dispatch and cancellation to avoid moving the queue or recursing through failed transfers. Reject invalid result capacities before transferring ownership.

Both package type checks passed. Vitest passed 302 DSP tests across 23 files excluding resampler.test.ts because of its pre-existing modified snapshot, plus 17 worker tests including real module growth, binary abort and failed replacement initialization. The tests use message channels and fixtures. They do not measure live browser audio deadlines.
