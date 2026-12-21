# Command latency during playback reserve builds

The 128-block build reserve changed both the fill target and the length of a worker turn. A full turn could therefore monopolize the producer for 128 renders. The consumer still primes at 16 blocks.

Keep the fill target dynamic. Read it before each render so a cancelled build can stop filling immediately. Limit each turn to 32 renders, yielding after eight when at least 16 blocks are queued. Keep the existing four-slot atomic wake cadence.

Run PlaybackPump, PlaybackRing and BufferedTransport. The extended queue must yield at depths 16, 24 and 32 and then every eight through 72. Under sustained depletion, either target must yield after 32 renders. Cancelling the reserve at depth 32 must park without another push. All 20 tests passed and core-wasm type-checked. This bounds synchronous work by block count. The separate native WASAPI tests do not measure browser message delivery.
