# Buffered playback under load

The worker could run 32 synchronous renders before handling a command or sample reply. Keep the 32-block capacity and the four-slot atomic wake interval. Once at least 16 blocks are queued, yield to messages after eight renders. Below 16, keep producing until primed or the hard limit of 32 renders. Close the channel on shutdown and failure.

When adaptive playback is enabled, arm recovery at 24 queued blocks. At eight or fewer, temporarily use the existing reduced master analysis mask until 24 are queued again. Disarm after a discard, sleep or inactive playback. This changes optional analysis only. It does not signal the sampler to limit voices.

The buffered worker already has a monotonic clock. Use it for optional DSP profiling instead of leasing a second worker that spins continuously. Direct AudioWorklet rendering retains the shared clock. Reject invalid, stalled and backwards time readings.

## Checks

Run PlaybackPump, PlaybackRing, BufferedTransport, HRClock, PlaybackRouting and the worklet scope guard. Check initial priming, command delivery during catch-up, sustained depletion, shutdown, failures, disabled adaptation, recovery thresholds and both timing sources.

For a synthetic load check, start an empty clocked ring in Node, post a command through a separate MessageChannel at the first render and spend 1.5 ms of wall time per render. Compare the old synchronous fill and the new pump in six alternating pairs without a concurrent consumer. The command ran at depth 32 in all baseline runs and 16 in all bounded runs. Median waits were 68.32 ms and 29.80 ms respectively. This isolates command dispatch during initial fill. It does not predict device dropouts.

The separate 16-track unpaced WASM fixture measured 11 over-budget calls in 3,000, p99 of 922.4 microseconds and maximum of 8.071 ms. The full measured loop took 478.67 ms with 391 ms charged to its thread. No engine allocations or GC events were recorded. The CPU counter advanced in 15 ms steps and the witness baseline was 15.53 ms. Individual preemptions remain unresolved. The raw engine benchmark bypasses the worker pump.
