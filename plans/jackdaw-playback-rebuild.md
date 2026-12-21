# Playback during a Jackdaw rebuild

Bundled playback on localhost refreshes a separate eight-second lease. The builder defers automatic scans during playback. An explicit rebuild can run while these tabs keep their immutable release. Development playback and recording continue using the blocking lease. The builder lowers CPU and I/O priority for sync and builds and serializes dependency builds.

The builder announces preparation for three seconds before an explicit build with active bundled playback. The browser samples that state on its existing playback heartbeat. During preparation, installation, build and publication, or while multiple tabs play, the buffered worker can queue 256 stereo blocks instead of 32. At 48 kHz this raises maximum lookahead from 85 to 683 ms. Edits that do not invalidate queued audio can take longer to hear. After startup the consumer primes at 16 blocks. The worker yields every eight blocks once primed and reduces optional analysis below three quarters of the reserve. The queue drains in order when normal scheduling resumes.

Bundled sessions use the Stable 40 ms output hint when no audio profile has been selected. A saved profile takes precedence. The development client keeps its existing default.

## Acceptance

Build the Docker image with the updated builder and start the services. From the repository root run `node scripts/mcp/playback-rebuild.mjs` with the scripts/mcp dependencies installed. The test requests a real rebuild. Set JACKDAW_HOST_PORT and COMPOSE_PROJECT_NAME for a dedicated stack and pass any Compose override files as arguments. JACKDAW_TABS defaults to two. Edge is the default test browser.

Each isolated page loads its own browser-local copy of test-files/80s.od and starts playback. Sample the output in a parallel worklet. Compare the browser underrun counters, PCM starvation counter, audio context state transitions and silent render blocks from before the request through a successful release change, cache refresh and five seconds of continued playback. Require the original document and script, an active reserve and measured depth above 32 in each tab. This checks the browser output path. It does not measure the physical audio device.

## December 21, 2026 results

Two Edge pages played at 48 kHz on the isolated Docker stack. A rebuild with cached dependencies took 127.03 seconds. A second run with a fresh Turbo cache executed all 26 dependency tasks and took 286.47 seconds including publication. Both runs recorded zero new browser underruns, PCM gaps, silent blocks or context interruptions on either page. During the second run the pages reached depths of 126 and 128 blocks. Startup is outside this measurement. The counters already showed three and two PCM gaps respectively before the second request.

## Starting playback

The previous benchmark took its baseline after playback warmed up. A fresh browser also lacked the project's samples and a low output floor could pass its nonzero test. The fixture now adds a sustained note to the existing bass synthesizer in an in-memory copy of 80s.od. The original project stays unchanged. Build the studio dependencies before running the fixture generator.

The worker requests the larger reserve on attachment and on Play. Loading requests 120 blocks for ten seconds. Play replaces that request with 64 blocks for three seconds. Both use a 128-block target. An unprimed reader waits for the requested depth while the worker yields at least every 32 renders. Ready audio remains in order. After this window the next playback heartbeat restores the live reserve decision and normal 16-block priming.

Run `node scripts/mcp/playback-rebuild.mjs --startup-only` for eight seconds of playback or use `--during-build` to start both pages after the builder reports building. Without a flag the benchmark starts playback immediately before requesting the rebuild. Keep the tabs on their original release through publication and cache refresh.

Capture browser underruns and PCM gap counters at the Space keydown in each tab. Count 128-frame render blocks until output exceeds 0.0001 and report that onset separately. Fail on missing onset, onset over one second, any later completely silent block, a new underrun or PCM gap, or interrupted audio context. Onset measures browser render time and excludes the physical device's output latency.

## From-Play results

An intermediate 128-block build recorded 10 and 1 new PCM gaps during publication despite zero browser underruns. With the 256-block reserve, two isolated Edge pages at 48 kHz each had zero gaps before Play and zero new PCM gaps, browser underruns, silent blocks or interruptions through cache refresh. Both kept their original document and release.

| Play timing | Cached build step | Playback per page | First signal on both pages |
| --- | ---: | ---: | ---: |
| Builder reported building | 0.8 s | 90.96 s | 123 ms |
| Before rebuild request | 1.5 s | 93.60 s | 83 ms |

These runs include publication. The earlier cold dependency benchmark did not measure from Play.
