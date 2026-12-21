# Late sample onset

A native or pitch-warp region could play silence while its sample decoded, then start abruptly in the middle of the waveform. The existing regression asserted that this click occurred.

Keep a zero-rate cursor for a missing sample during active playback. When that same file becomes playable inside a cycle, reuse the five-millisecond jump fade at the current source position. Preserve normal region entries, source-frame-zero loop starts and the existing transport-jump rules. The transient and spectral stretch paths retain their own onset handling. The cursor uses the existing prewarmed region storage.

The regression plays the same synthetic 220 Hz sine with and without a five-block delay. It bounds the maximum left-channel step, checks that the delayed sample is audible in the arrival block and compares both channels with the on-time render after the ramp. The native engine library suite passed all 351 tests, including existing loop, jump and gain checks.

The rebuilt release engine passed 54 integration tests across 10 suites. The fixture loader used crates/target/wasm32-unknown-unknown/release/engine.wasm directly. The late arrival stayed below the 0.05 maximum adjacent left-sample step, became audible in its arrival block and matched both reference channels at four decimal places after eight more blocks. Studio's installed runtime was not replaced.
