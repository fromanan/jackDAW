# Performance audit of cloud transfers and playback risks

## Confirmed and repaired

Sample, preset and soundfont backups wrote a pre-upload snapshot after deletion. In a mixed sync the uploaded files survived but vanished from the index. Each successful upload now advances the snapshot before deletion. Tombstones suppress re-upload. Existing approval prompts remain in place. A fake preset backend verifies the intermediate and final JSON and the exact file operations. This repair does not reconstruct previously orphaned files or make separate cloud writes atomic.

Matching used nested scans, repeated deletion splices and a second comparison of uploads already known to be absent. Build a set of existing and stock UUID strings, filter in source order, append disjoint uploads and filter approved deletions once. Expected linear time and linear temporary space per pass. Duplicate input entries retain their previous ordering and multiplicity.

| Entries per list | Nested scan (ms) | Set lookup including build (ms) |
| --- | ---: | ---: |
| 1,000 | 15.93 | 0.26 |
| 5,000 | 226.56 | 1.16 |
| 10,000 | 585.92 | 5.85 |

Node 25.6.1 on the shared workstation. Median of five runs after one warmup. Compare array filter with nested some against transpiled CloudBackupCatalog.missing. Sequential asset IDs in each array, second list offset by half its length, no stock or tombstones. Checked every output reference and position. These timings exclude I/O, decoding, serialization and remote latency.

The progress wrapper drained the response in start regardless of demand. TransformStream now propagates backpressure and cancellation. Tests cover an unread 100-chunk response, cancellation, decoded size exceeding Content-Length, status and byte preservation. See plans/runtime-concurrency.md for queue failure recovery. No live accounts or remote writes used.

## Broader inspection and remaining risks

Screened tracked files under src excluding .test. paths, 360 Rust and 2,122 TypeScript/TSX files. Pattern counts include generated code and embedded tests. They identify review sites, not measured costs.

1. packages/lib/runtime/src/network.ts defaultRetry allows indefinite retries for non-FileNotFound errors. Promises.guardedRetry recursively chains attempts. A persistent failure can stall serial downloads. Define cancellation, offline behavior and retryable provider errors before changing recovery semantics. Test an offline-to-online transition and a permanent authorization failure.
2. crates/engine-env/src/topological_sort.rs reserves three vectors but not with_loops. A first cyclic update can allocate. Normal routing rejects cycles. Test malformed graph reconciliation with an allocation counter. State lookups use binary searches so the documented linear bound omits log factors. The TypeScript transitive closure in packages/lib/dsp/src/graph.ts only showed test callers. Harmony lookups already use partition_point.
3. packages/studio/core-wasm/src/processor.ts copies UUIDs during event publication. Check lifetime across memory growth before reusing views. Profile dense edits and marker bursts separately from steady playback. Count missed deadlines and collect callback p95, p99 and maximum against quantum duration. No live audio measurements were taken.
4. SamplerZoneEditor.tsx repeats selection.includes per row member and scans for focus. Benchmark large multi-selections before caching a selection set. Keep ordered arrays for anchor semantics. Check range selection, deselection and undo.
5. The Rust scan found 658 clone calls, 127 in audio_unit/wiring.rs. Separate cheap shared handles and reconcile-only work from buffer copies on render before changing ownership. No allocation cost is inferred from counts.

The cloud tests exercise local doubles. Live custom-server tests were skipped. Native devices, browser rendering, long sessions, memory pressure, export throughput and concurrent cloud writers remain unverified.
