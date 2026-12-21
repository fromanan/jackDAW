# Local Studio startup

For local Vite serve, pre-optimize the dependency set observed in both development slots.
Disable discovery so a new import cannot replace the optimizer cache during navigation.
Add future CommonJS dependencies to the include list and exercise their lazy routes.
Bundle selected compiled workspace barrels independently, keeping bare imports external.
Track every build input and invalidate its entry on stable development changes.
Leave Studio UI, workers and asset-sensitive packages to Vite.

During a Docker release switch, wait for in-flight HTML and the terminal boot beacons
of pages with Jackdaw server timing. Track up to 256 navigations per slot. Missing
reports expire after two minutes and startup alone cannot delay promotion beyond
two minutes. Playback protection remains independent. This requires updated proxy
code and boot diagnostics. The direct Vite benchmark does not exercise the proxy.

## Local acceptance

From packages/app/studio with built workspace dependencies, import StartupBenchmark
from ./dev/StartupBenchmark.mjs in a dedicated Node process. Pass a Playwright
Chromium browser to await StartupBenchmark.run(browser, 3), close the browser in
finally and exit after cleanup. Use the same browser and machine for both revisions.
The baseline uses the harness alone without the optimizer changes.
Each round creates a fresh Vite cache and browser context, opens /?dev=1 and
reloads twice. The harness skips date generation and offline serving. Script counts
are GETs reaching Vite with script destination. Ready measures navigation through
studio-boot-ready, excluding server listen time. OS file caches are not flushed.

| Median | Before | After |
| --- | ---: | ---: |
| Server listen | 1.034 s | 4.646 s |
| Cold scripts | 1401 | 689 |
| Cold ready | 64.521 s | 6.657 s |
| Warm scripts | 1399 | 679 |
| Warm ready | 8.588 s | 2.659 s |

Cold ready samples in ms were 56191, 64521, 79319 before and 6305, 7421,
6657 after. Warm samples were 7957, 20589, 11108, 5769, 9218, 4128 before
and 3522, 1586, 2475, 2842, 3563, 1744 after. All 18 local verbose loads
reached ready with zero observed GET errors. Runs were sequential on a shared
machine with variable load. Timing differences are indicative.

Check nested library invalidation and run node --test .docker/jackdaw/startup-window.test.mjs
from the repository root. For deployment verification, promote a candidate during
a slow local development navigation and confirm the slot stays unchanged until ready.
