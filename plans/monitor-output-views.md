# Monitoring output views

Reuse one RenderView per monitoring channel. Read the WASM buffer after rendering and refresh on memory, pointer or quantum changes. Preserve channel ordering and copy only mapped channels into the browser outputs.

Check RenderView identity across repeated blocks and memory growth. For a device comparison, select HyperX Cloud III directly in Helium at 48 kHz. Use 64 oscillators, two filters each and a 16-channel AudioWorklet copy from WebAssembly memory. Warm up for three seconds and sample every 250 ms for 60 observations. Compare the original copy loop with the cached loop in reverse profile order.

| Request (ms) | Median output before / after (ms) | Underruns before / after | Lost before / after (ms) |
| --- | --- | --- | --- |
| 8 | 42 / 40 | 6 / 0 | 60 / 0 |
| 20 | 50 / 52 | 0 / 0 | 0 / 0 |
| 40 | 72 / 72 | 0 / 0 | 0 / 0 |

Each run lasted about 16 seconds. This isolated workload tests the copy path with a synthetic graph. It cannot establish physical latency, full project stability or causation from a single pair of runs. Repeat with an identical multitrack project and hardware loopback for end-to-end validation.
