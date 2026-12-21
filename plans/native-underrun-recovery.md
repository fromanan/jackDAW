# Native playback under load

The native producer used a three millisecond polling timeout when the queue was full. Wake it on consumption, starvation, partial recovery and shutdown instead. Unpark tokens cover a notification arriving immediately before the producer parks. The audio callback never waits for producer work.

Previously a missing block cut both channels directly to silence. Retain the last stereo sample of a playing block, fade to zero across the first missing block and fade in the first recovered playing block. Startup and intentional stops do not arm a recovery fade. The player now writes every sample on every path. Remove the redundant clear before successful reads and apply the test mute even during recovery.

## Verification

Use cargo test --release --locked against crates/native-audio/Cargo.toml. Check both channels at every frame of the ramps, repeated missing blocks, startup, intentional stops and valid silence. For a hardware run, use pack.mjs to put modules beside the release test executable in its deps/modules directory. Run the ignored bridge::tests::muted_hardware_profiles test with --exact and --nocapture. The test listens on loopback port 8792 for three native project sessions, waits up to 30 seconds for each connection and forces mute after metering.

Use a local project client with the Studio origin, shared WASAPI and the exact HyperX Cloud III headphones at 48 kHz. Load a Radar WCLAP effect with a half-second mono 220 Hz sample. Start playback, warm up for three seconds, poll counters, change mixer volume 200 times with 100 ms between edits and poll after each. Subtract the first poll from the last. Confirm that position advances, active blocks are produced and all revisions arrive. Windows delivered 480-frame callbacks for each requested profile.

| Requested ms | Callbacks | Active blocks | Mean queue ms | Mean DSP ms per block | Underruns | Late callbacks | Long intervals | Driver errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 8 | 2725 | 10218 | 10.38 | 0.092 | 0 | 0 | 0 | 0 |
| 20 | 2492 | 9345 | 13.06 | 0.087 | 0 | 0 | 0 | 0 |
| 40 | 2562 | 9608 | 15.71 | 0.091 | 0 | 0 | 0 | 0 |

The 20 ms warm-up had one long callback interval. A long interval exceeds 1.5 times the previous callback period. It does not establish an audible dropout. The separate existing inline 64-oscillator WASAPI benchmark also delivered all three profiles without measured overruns, long intervals or driver errors. That benchmark bypasses the queued plugin host. Neither run measures acoustic latency.

Repeat with eight indexed Radar effects, each with its own sample, plus four CPU workers running sine loops concurrently with the client. Each worker stops at client completion or 150 seconds. Each session reported eight samples and all 200 edits. Across 11,343 measured callbacks there were no recorded underruns, late callbacks, long intervals or driver errors. The warm-up counters were also clear.

| Requested ms | Callbacks | Active blocks | Mean queue ms | Mean DSP ms per block |
| --- | ---: | ---: | ---: | ---: |
| 8 | 4721 | 17703 | 9.73 | 0.395 |
| 20 | 3870 | 14513 | 12.25 | 0.401 |
| 40 | 2752 | 10320 | 14.99 | 0.385 |

The muted host used the real endpoint and production queue. There was no forced underrun during these sessions, so only the deterministic tests exercise the fades. Windows shared mode used a 10 ms hardware callback period throughout. These results do not establish performance at a physical 8 ms period, on the browser path or with other projects.
