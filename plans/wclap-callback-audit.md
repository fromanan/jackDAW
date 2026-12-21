# WCLAP callback audit

Every plugin process call looked up its function-table index through a fresh DataView. MIDI spans also created input and output record views, including empty spans. Steady stopped blocks scanned both inputs for silence even though only the first block after a reset uses the answer.

Reuse the plugin memory view for function lookup, retaining the existing memory growth checks. Reuse one engine view for MIDI records and refresh it when the buffer changes. Validate the full record range before reading or writing at absolute offsets. Skip empty MIDI ranges, empty parameter and note batches, and silence scans outside the reset check.

The warm audio-ports fixture exercised 256 successive 128-frame process calls with a counting proxy around DataView. All 256 completed and the output remained at 0.5. It counted zero constructions. The prior function lookup alone required one construction per call by inspection. This check covers JavaScript constructor calls only. It does not establish total heap traffic or browser deadline improvements. All 90 WCLAP bridge tests passed, including short sidechain blocks and memory growth.

Audio and note callbacks now call the two-argument CLAP process function directly. Resolve the table slot each time to preserve replacement semantics. Restore the thread flag in finally and retain the outer trap handler. This avoids the nested result, callback closure and rest arguments on each process call. All 11 MIDI integration tests and the worklet scope guard passed after this change.

## Browser comparison

Use an isolated Edge AudioContext at 48 kHz. In a dedicated worker, load 16 independent out1x1 instances from audio-ports.wasm. Process all 16 for each 128-frame block, check the first instance ends at 0.5 and push its output through PlaybackRing to a muted AudioWorklet. Bound each refill to 32 blocks and yield with a message channel when behind. Count MinorGC events on the producer during 3,000 worklet calls, excluding nested scavenger events. Keep the shared result guard change in all runs.

| Bridge | Minor collections | Total duration | Longest |
| --- | ---: | ---: | ---: |
| b770b0931 | 32 | 15.626 ms | 3.001 ms |
| Reused views and idle checks | 27 | 9.512 ms | 0.949 ms |
| Plus fixed-arity dispatch | 18 | 7.236 ms | 1.057 ms |

Each variant ran once. No gaps, post-start silent blocks, producer major collections or worklet collections were observed. Startup and scheduling noise can affect these counts. These are lightweight fixture plugins and the producer renders ahead. A collection longer than one block does not establish a dropout.
