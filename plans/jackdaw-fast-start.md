# Prepared Jackdaw startup, December 21

## Design and acceptance

Use the stopped build project's read-only volume to package a local release,
the source mirror, installed dependencies, Cargo registry and targets, and Turbo
cache. Verify the toolchain and successful release before export. Keep the
image local. Use the prepared Compose overlay described in the Docker README.
The router first tries the saved slot, then the prepared image. The builder
restores caches on a new volume and reconciles the checkout in the background.
The first published slot can still serve assets from the image release.

Open app/loading.html with the matching port while starting the containers.
Verify the browser waits across a refused connection, then navigates to Studio
after readiness. Verify navigations through the proxy can also wait while
health checks get 503. The split handoff integration test and both startup
window tests passed in the disposable tests service, including a rejected
candidate. A real seed-to-blue promotion completed and the old versioned
index still returned HTTP 200.

## Local benchmark

Use the same timing boundary as jackdaw-cold-volume.md, from Compose invocation
to studio-boot-ready. Docker Desktop, the local image and Helium process
already exist. Start builder and jackdaw with a fresh browser context and
open the loading file in parallel. Poll HEAD independently every 200 ms.
Run three times with distinct empty volumes and three with the same saved
blue slot, recreating containers and network between trials. Reload twice
per trial. All 18 loads reached local ready without observed Studio HTTP
errors. Connection attempts before readiness are expected. Tests ran on a
shared host and measured development builds at different revisions.

| Volume | HTTP ready (ms) | Studio ready (ms) | First reload (ms) | Second reload (ms) |
| --- | --- | --- | --- | --- |
| Empty | 4646 | 6241 | 1102 | 305 |
| Empty | 5592 | 7083 | 1672 | 499 |
| Empty | 4695 | 6905 | 387 | 722 |
| Saved | 4627 | 7189 | 1303 | 483 |
| Saved | 4804 | 8016 | 998 | 410 |
| Saved | 4251 | 7670 | 1365 | 311 |

The median empty-volume time fell from one 748.584 s baseline to 6.905 s
with the image ready. The saved-volume median fell from 12.163 s to 7.670 s
against sequential navigation and from 8.222 s with the earlier retry experiment.
For saved releases the first reload median rose from 1.160 s to 1.303 s.
All 12 new reloads together had a median of 0.611 s. The baseline measured
only one reload per run.

## Cost and remaining work

The initial isolated project build and release took about 12m47s from
invoking the base image build with cached toolchain layers. Packaging the
prepared tag took another 161.5 s. The image measures 5.16 GB including
the 3.31 GB base. Budget about 15.5 minutes of preparation on this host
before the first launch when starting without the prepared image.

The first prepared builder restored its files in 17.37 s and scanned the
checkout in 4.46 s with zero files copied, compared with the previous
88.5 s initial sync. It skipped npm ci, reused 25 of 26 Turbo tasks and
finished dependency validation in 84.9 s. Packaging and promotion completed
about 3m45s after launch while the prepared release was already available.

Two concurrent Turbo tasks completed the 26-task uncached dependency build
in 378.8 s versus the earlier 437.9 s with one task. For a matched comparison
run isolated tests service copies of the same frozen source with two CPUs,
using node_modules/.bin/turbo run build --filter='@opendaw/lib-*' --force
--output-logs=errors-only and --concurrency=1, 2, 2, 1 in sequence.
All four runs completed 12 tasks with zero hits. Times were 34.511, 28.709,
24.076 and 29.382 s. The two-task mean was 17.4% lower. This comparison
covers the library subset. Cargo stays limited to one job.
