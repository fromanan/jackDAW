# WASM heap growth during project bind

Grow the engine's linear memory in larger batches and extend the existing allocator arena when the new pages are contiguous. Use the minimum required growth as a fallback near the memory limit. Keep effect construction and stretch preparation in the same phase so playback uses the same state.

Bind the same `openup.od` graph on both release allocators. Measure bind time and memory growth, and compare engine checksums and rendered samples.
