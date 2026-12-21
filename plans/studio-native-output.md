# Studio native project playback

Build and run the host as described in native-output-host.md. Open a project at the device rate, stop playback and select Audio Backend, WASAPI or ASIO, then the matching output. ASIO requires a registered driver. Select Browser Audio to release the host. Nothing changes the Windows default device.

Studio suspends browser DSP and sends assets, an initial snapshot and subsequent graph edits over the local control connection. Playback audio stays in the native process. Its Rust worker hosts the Wasm graph, JavaScript processors and WebCLAP audio processing. CPAL pulls queued blocks. Output details separates the mean queue residence, callback cost, DSP time and driver estimate. Queue underruns count starvation episodes. Hardware dropouts require separate measurement. Recording and host or project replacement release native output. Use Browser Audio for live inputs, clip launching, NAM, plugin GUI messaging and monitoring. Assets are cached by UUID or URL for the session. Reconnect to refresh replaced content at the same key.

Run the native-project Vitest case to rebuild vapo-chords.od from a single snapshot. With serve --mute, check that the HyperX picker opens, playhead and non-silent counts advance, stop rewinds and Browser Audio can be restored. Check that a mixer edit advances revisions without disconnecting. Run NativeAssets.test.ts for packet sequencing. Exercise Radar with a mono sample and Apparat while changing mixer volume on all three buffer settings. The footer uses N/A for unavailable hardware dropout counters. Output details shows timing proxies.

## HyperX acceptance run

The muted WASAPI host ran at 48 kHz on Headphones (HyperX Cloud III) with the Studio asset writer, Radar, a 24,000-frame mono tone and an Apparat instrument. Each run applied 200 volume edits after a three-second warm-up. Durations differ because the control client waited for each poll. All runs reported a 10 ms driver estimate, zero missed deadlines, zero stream errors and zero measured queue underruns after warm-up.

| Requested ms | Seconds measured | Mean queue ms | Mean DSP ms per 128 frames | Long intervals | Warm-up underruns |
| --- | --- | --- | --- | --- | --- |
| 8 | 61.29 | 15.68 | 0.103 | 0 | 1 |
| 20 | 94.95 | 20.97 | 0.091 | 1 | 1 |
| 40 | 55.47 | 39.67 | 0.105 | 0 | 0 |

The queue delays live control changes. These are software timing measurements with a small graph. They establish neither physical headset latency nor a guarantee for heavier sessions.

## Callback-sized queue

Prime the full queue before starting the device. Once the callback reports its frame count, render enough 128-frame blocks for one callback plus zero, one or two reserve blocks for the 8, 20 or 40 ms profile. Each starvation episode adds a block up to four, with re-priming before playback resumes. The device still receives the selected buffer request.

Repeat the HyperX test above using the same packaged modules, project and control client before and after rebuilding the native executable. Each pass used a new stream, three seconds of warm-up and 200 volume changes. Every stream reported a mean 10 ms driver delay. Neither build missed a callback deadline, showed a long interval, reported a driver error or starved during measured playback.

| Request ms | Baseline queue ms | Tuned queue ms | Baseline / tuned seconds | Startup underruns before / after |
| --- | --- | --- | --- | --- |
| 8 | 15.68 | 10.34 | 43.26 / 35.32 | 1 / 0 |
| 20 | 20.93 | 12.95 | 32.62 / 30.39 | 1 / 0 |
| 40 | 39.66 | 15.66 | 35.61 / 31.02 | 0 / 0 |

The queue mean measures time from the end of block rendering to consumption by CPAL. Adding the driver estimate gives a software estimate only. The muted test cannot detect hardware dropouts or measure physical output latency.

## WASAPI Exclusive on Windows

Build and pack the matching native host, start it with serve, stop Studio playback, then choose Audio Backend → WASAPI Exclusive and the physical output. Switch to Browser Audio to release it. This mode can interrupt other apps. It leaves Windows defaults unchanged. A busy endpoint, disabled exclusive access or unsupported stereo PCM16 format at the project rate can prevent startup. Shared WASAPI and ASIO remain separate choices.

The 8, 20 and 40 ms Studio profiles request exclusive periods of 4, 5 and 6 ms. The endpoint minimum and alignment can increase these. The render thread opens the selected endpoint by ID and waits on its event. It primes with silence and submits full buffers. Before filling each buffer it predicts how many new 128-frame blocks the next buffer will need, allowing for the partially consumed block. The profiles add zero, one or two spare blocks. Recovery adds bounded headroom after starvation.

Output details shows queue residence, mean offset of new blocks inside the device buffer, clock lead and the separately reported WASAPI stream latency. Estimate time from a completed DSP block to device playback by adding the first three. Stream latency overlaps clock lead. The estimate excludes control delivery, rendering, input, headset processing and acoustic delay. A clock gap means the device cursor passed the submitted frame count. A long interval exceeds 1.5 device periods. These counters cannot count physical dropouts.

Test the minimum and aligned period calculations, block layouts and recovery with cargo test --locked --release --features asio. Verify that selecting the HyperX at 48 kHz, starting playback, editing volume and stopping advances the revision and rewinds the transport. Restore Browser Audio and verify the endpoint is released. Run the muted Radar and Apparat test for 200 edits per profile, separating the three-second warm-up from playback.

### HyperX Cloud III at 48 kHz

A trial at the 3 ms minimum had one queue underrun and two missed deadlines in 52.57 seconds under load. The fastest profile therefore requests 4 ms. The final host completed all 200 mixer edits on each run. Every profile reported zero queue underruns, missed deadlines, clock gaps and driver errors, including warm-up. The following interval counts exclude warm-up. The respective warm-up counts were 8, 1 and 1.

| Profile ms | Frames | Seconds | Queue ms | Offset ms | Clock lead ms | Estimated ms | Long intervals |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 8 | 192 | 42.75 | 3.76 | 1.33 | 3.80 | 8.89 | 76 |
| 20 | 240 | 30.10 | 7.42 | 2.33 | 4.91 | 14.67 | 0 |
| 40 | 288 | 29.47 | 11.05 | 2.67 | 5.93 | 19.64 | 0 |

These are means from a muted native host. The 8 ms profile has the lowest mean and more scheduling jitter. The 20 ms profile provides more headroom. A hardware loopback check is needed to establish physical latency.
