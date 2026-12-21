# Playback during a Jackdaw rebuild

Bundled playback on localhost refreshes a separate eight-second lease. The builder defers automatic scans during playback. An explicit rebuild can run while these tabs keep their immutable release. Development playback and recording continue using the blocking lease. The builder lowers CPU and I/O priority for sync and builds and serializes dependency builds.

The builder announces preparation for three seconds before an explicit build with active bundled playback. The browser samples that state on its existing playback heartbeat. During preparation, installation, build and publication, or while multiple tabs play, the buffered worker can queue 128 stereo blocks instead of 32. At 48 kHz this raises maximum lookahead from 85 to 341 ms. Edits that do not invalidate queued audio can take longer to hear. The consumer keeps its existing priming threshold. The worker prioritizes refilling half the queue before yielding and reduces optional analysis below three quarters of the reserve. The queue drains in order when normal scheduling resumes.

Bundled sessions use the Stable 40 ms output hint when no audio profile has been selected. A saved profile takes precedence. The development client keeps its existing default.

## Acceptance

Build the Docker image with the updated builder and start the services. From the repository root run `node scripts/mcp/playback-rebuild.mjs` with the scripts/mcp dependencies installed. The test requests a real rebuild. Set JACKDAW_HOST_PORT and COMPOSE_PROJECT_NAME for a dedicated stack and pass any Compose override files as arguments. JACKDAW_TABS defaults to two. Edge is the default test browser.

Each isolated page loads its own browser-local copy of test-files/80s.od and starts playback. Sample the output in a parallel worklet. Compare the browser underrun counters, PCM starvation counter, audio context state transitions and silent render blocks from before the request through a successful release change, cache refresh and five seconds of continued playback. Require the original document and script, an active reserve and measured depth above 32 in each tab. This checks the browser output path. It does not measure the physical audio device.

## December 21, 2026 results

Two Edge pages played at 48 kHz on the isolated Docker stack. A rebuild with cached dependencies took 127.03 seconds. A second run with a fresh Turbo cache executed all 26 dependency tasks and took 286.47 seconds including publication. Both runs recorded zero new browser underruns, PCM gaps, silent blocks or context interruptions on either page. During the second run the pages reached depths of 126 and 128 blocks. Startup is outside this measurement. The counters already showed three and two PCM gaps respectively before the second request.
