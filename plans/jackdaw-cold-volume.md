# Jackdaw cold startup, December 21

## Method and fix

Use an isolated Compose project, localhost port 18842, local verbose profile and an
empty project volume. Start the clock before Compose up with both services and
stop at the browser's studio-boot-ready mark. Poll the published port every
200 ms until HEAD succeeds. Navigate a fresh Helium context and reload it once.
Keep Docker Desktop and the browser process running. The image is built in
advance. OS caches, host load and network throughput are uncontrolled.

The first attempt failed before install. Runtime tmpfs mount points appeared on
the shared volume as root-owned directories and rsync returned code 23. Create
src, mirror and crates as the node user in the image so Docker seeds those paths
on an empty volume. Check that all three have UID and GID 1000 and that the
builder can sync when the runtime starts first. Existing volumes keep their
previous ownership. Never remove a user's volume to perform this check.

The isolated image used the checkout's original health check and the directory
fix. A concurrent change to the health check landed during the run. Measurements
use actual HTTP and browser readiness, independent of the Docker health interval.

## Empty volume

One successful run. Times are approximate from host and container timestamps.

| Sequential phase | Seconds |
| --- | ---: |
| Compose invocation to both containers started | 5.0 |
| Initial sync and setup, 4452 files | 88.5 |
| npm ci | 58.3 |
| Dependency build, 26 tasks and zero hits | 437.9 |
| Copy into release slot | 15.5 |
| Offline packaging through version marker | 194.9 |
| Vite launch, probes and HTTP readiness | 5.1 |
| Browser navigation to ready | 3.2 |
| Total | 748.6 |

Browser module ready at 1.60 s, Studio ready at 3.18 s, reload at 1.41 s.
Serial Turbo log creation and modification times suggest core-wasm 180 s,
Matchering 66 s, scripting 37 s, core 28 s and forge-boxes 22 s.

## Recreated containers with the same release

Remove only the isolated containers and network between runs, retaining the
test volume. Use a fresh browser process and context per trial. HTTP time is
cumulative from Compose invocation. Reload time is navigation only.

| Browser strategy | HTTP (s) | Studio ready (s) | Reload (s) |
| --- | --- | --- | --- |
| Navigate after HTTP success | 3.56, 4.31, 4.82 | 16.40, 11.09, 12.16 | 0.44, 1.16, 1.34 |
| Navigate in parallel, retry at HTTP success | 5.52, 5.27, 5.12 | 7.81, 8.84, 8.22 | 0.45, 1.23, 0.62 |

The third sequential navigation spent 5.66 s before DNS, with DNS under 1 ms.
A runtime-only control still spent 5.52 s before DNS and reached ready at
12.88 s. The browser-side cause remains unresolved. Every parallel run needed
a retry. Both groups reached ready on the saved blue release. Sequential
groups on a shared host cannot establish a causal speedup.

## Next experiments

1. Seed a version-matched prepared release with the image and refresh it in
   the background. Measure image transfer and extraction as well as readiness.
2. Cache Rust and Turbo outputs by source, toolchain and lockfile. Compare
   single-task and two-task builds with memory and playback monitoring.
3. Try a launcher loading page with readiness retries. Trace the delay before
   network dispatch and retest with interleaved runs before changing defaults.
