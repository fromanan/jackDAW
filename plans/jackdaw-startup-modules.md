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

## Docker restart and promotion, December 21

The first restart returned 404 for the saved version's index while the snapshot
directory was present. The runtime stopped Vite on that first response and the
proxy returned 503. Probe the versioned index first and retry only its 404 within
the existing 90 second deadline. Keep content validation and fatal errors for the
other probes. The saved release started successfully after the change.

For the handoff check, pause /src/main.ts in an isolated browser on the local
development route while the builder publishes. The proxy logged that green was
waiting and live.json still reported blue. Resume the script and verify the
terminal beacon precedes promotion. Page 28 reached ready at 68.810 s including
the deliberate hold, without HTTP errors. Green then became active. This check
used temporary port 18084 while Docker released 8082. Restarting on the normal
port restored green. Both startup-window tests passed in the tests service.

On port 8082 use three fresh Helium contexts per route and reload each twice.
Measure navigation to studio-boot-ready with the local profile and count same-origin
script responses outside the browser cache via Chromium network events.
The running green server and its disk cache were shared across rounds. Concurrent
builder work and different cache conditions limit comparison with direct Vite.

| Route | Cold ready (ms) | Warm ready (ms) | Median network scripts cold / warm |
| --- | --- | --- | --- |
| localhost:8082/ | 9471, 3095, 5435 | 1214, 855, 1647, 4982, 719, 4526 | 23 / 16 |
| 127.0.0.1:8082/?dev=1 | 14084, 6776, 8666 | 2515, 3311, 1944, 4072, 1526, 7356 | 689 / 681.5 |

All 18 loads reached ready without an observed HTTP error. The last localhost
reload fetched 700 scripts. The logs confirmed ready on the same release but did
not establish the reason for that spike.

## Overlapping startup verification

A separate page outside the benchmark reported start on green and hit a 504 for
zod.js on blue after another page finished. Track a same-origin start beacon even
when the document was not registered. Remove rejected and aborted registrations
and retain the same deadline and capacity limits. Exercise the additional case
in the disposable Docker tests service.

For live verification on port 8082, hold the main script on a top-level page
and an embedded Studio page under a cross-origin isolated parent. The initial
test wrapper lacked isolation and the frame reported isolated-error. With the
headers set, both pages started on green. Release the top-level script first.
Green remained active after page 2229 reached ready. Release the frame script.
Page 2235 reached ready and only then did blue take over. Neither saw HTTP errors.

Repeat the same browser benchmark on blue with the updated proxy and prepared
page routing from 1d5cf3988. All 18 loads reached local ready without observed
HTTP errors. The warm localhost script spike did not recur in this sample.

| Route | Cold ready (ms) | Warm ready (ms) | Median network scripts cold / warm |
| --- | --- | --- | --- |
| localhost:8082/ | 8597, 3357, 2915 | 1158, 259, 555, 577, 2099, 584 | 9 / 0 |
| 127.0.0.1:8082/?dev=1 | 10793, 5841, 5161 | 3224, 3350, 2196, 1870, 2225, 1760 | 688 / 679 |
