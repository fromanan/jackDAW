# Jackdaw dev server (experimental container)

The openDAW Studio dev server that `run-server.bat` starts, as a Docker Compose
service with `restart: unless-stopped`. It serves <http://localhost:8082/>, the
same origin as `run-server.bat`, so the browser keeps its projects and
settings. Stop `run-server.bat` first: both use port 8082.

`run-server.bat` and the checkout are unchanged and keep working on Windows.

## Use

Run from this folder (Docker Desktop must be running):

```powershell
docker compose up -d --build                # start, or update after the image changes
docker compose logs -f                      # sync, install, build and Vite output
docker compose exec jackdaw jackdaw-status  # phase, Vite, last sync, last build
docker compose ps jackdaw health            # runtime state and HTTP health
docker compose exec builder rebuild         # sync, build, publish and wait
docker compose exec builder rebuild --no-wait
docker compose run --rm -T tests            # isolated offline recovery tests
docker compose run --rm -T tests npm run test -w @opendaw/lib-std
docker compose restart                      # restart; the startup steps run again (cached)
docker compose down                         # stop; the volume is kept
```

Settings (put them in a `.env` file beside `compose.yaml`, or set them in the shell):

| Variable | Default | Meaning |
|---|---|---|
| `JACKDAW_CHECKOUT` | `C:/Users/fromanan/Dev/Source/Media/OpenDaw` | checkout to serve |
| `JACKDAW_HOST_PORT` | `8082` | host port, bound to 127.0.0.1 |
| `JACKDAW_SYNC_SECONDS` | `2` | active scan delay, doubling up to 60 seconds when quiet |

## Prepared local startup

From this folder, start a previously prepared image with
`docker compose -f compose.yaml -f prepared.yaml up -d --no-build`. Open
[loading.html](app/loading.html) in a browser any time, including before
Docker binds the port. It retries localhost and switches to Studio once the
router is ready. For a custom host port append `?port=18849` to the file URL.
Navigating directly to localhost during server startup also shows a waiting
page. Health checks continue to return 503 until Studio is available.

To prepare an image, use a separate project and a free loopback port. These
PowerShell commands use the checkout and a private build volume. Keep the
checkout stable through packaging. Use a fresh project name if the example
name is already in use.

```powershell
$env:JACKDAW_HOST_PORT = "18849"
docker compose -p jackdaw-pack up -d --build builder jackdaw
docker compose -p jackdaw-pack exec -T builder rebuild
# Continue only after a successful release.
docker compose -p jackdaw-pack stop builder jackdaw
node prepare.mjs jackdaw-pack
Remove-Item Env:JACKDAW_HOST_PORT
```

The default output is `jackdaw/studio-dev:prepared`. Keep it local. It contains
workspace source, installed packages, the release bundle, the checkout mirror,
Turbo results, Rust targets and the Cargo registry. Never publish this image.
Use JACKDAW_BASE_IMAGE and JACKDAW_PREPARED_IMAGE to select different local tags.
The snapshot service reads only the stopped project's volume. Reuse that
project for subsequent packaging to keep its caches.

The router prefers a saved working slot and otherwise starts the image release.
The builder restores the mirror and caches on a new volume, checks the checkout
for changes and publishes in the background. During refresh the running release
can lag the checkout. Prepared Compose accepts JACKDAW_BUILD_JOBS=1 or 2
(default 2). This bounds Turbo tasks. Rust builds still use one Cargo job.

## Service boundaries

The live `jackdaw` service runs the HTTP router and Vite on port 8082. Its build tree and checkout are unavailable. The `builder` service owns checkout scans, installs, dependency builds and offline packaging. It requests promotion through a Unix socket on the shared volume. The live router records its active slot separately from builder progress and starts the last working slot on restart.

Run automated checks in the `tests` service after the builder finishes syncing the changes under test. Each invocation copies a read-only mount of the Linux source tree including dependencies to a private writable directory. Only that source subdirectory is mounted. Test outputs disappear with the container. Avoid copying during an install or build if the test requires a consistent set of compiled files.

## How it works

The image (`jackdaw/studio-dev:dev`) is `node:25-bookworm-slim` with the same
toolchain as `.github/workflows/deploy.yml`: Rust stable and nightly (with
`rust-src`), the `wasm32-unknown-unknown` target and binaryen 120's
`wasm-opt`. Rust lives in the `node` user's default `~/.rustup` and `~/.cargo`,
because turbo's strict env mode does not pass `RUSTUP_HOME` or `CARGO_HOME` to
the package builds. `app/supervisor.mjs` runs as the non-root `node` user:

1. **Sync.** `rsync` mirrors the read-only checkout (`/checkout`) exactly into
   `/work/mirror`, filtered by `app/sync.filter`: `packages/`, `crates/`,
   `scripts/` and the root build files, without `node_modules`, `dist`,
   `crates/target` and generated sources. Only the files that rsync reports as
   changed are then copied into the build tree `/work/src`, text files with LF
   line endings: the checkout uses `core.autocrlf`, and `sh` cannot run the CRLF
   `build-wasm.sh` scripts. Files the build regenerates in `/work/src` (such as
   `crates/studio-boxes/src/registry.rs`) are therefore not reverted on every
   sync. The container never writes to the checkout, and Windows
   `node_modules` and build outputs never reach Linux.
2. **Install.** `npm ci` runs when `package-lock.json` or the root
   `package.json` changed since the last install.
3. **Build.** `turbo run build --filter=@opendaw/app-studio^...` builds every
   package the studio depends on, including the Rust/WASM engine and devices
   (`build-wasm.sh`). Turbo's cache, `crates/target` and the cargo registry stay
   in the volume, so later builds only redo what changed.
4. **Publish.** After a successful dependency build, the builder copies the runtime
   into the idle directory (`/work/blue` or `/work/green`) and creates the offline
   bundle there. The live service reads the prepared bundle and starts Vite on a private loopback port.
   Jackdaw checks the HTML, transformed entry module and engine WASM before
   routing new requests on port 8082 to that copy. Existing requests have
   up to 30 seconds to finish. Active playback defers the switch.
5. **Follow edits.** After a quiet sync, Studio edits publish a fresh copy.
   Dependency edits rebuild first. Manifest edits also run npm ci. A failed
   update leaves the current version online. Use `rebuild` to retry manually.
   Refresh the browser to load a newly published version.
6. **Restore.** Startup checks the saved copy before syncing or building.
   On the first launch without a saved copy, HTTP returns 503 until the first
   successful publish. Recreating the container briefly interrupts connections.

The build log is `/work/control/last-build.log`; the state is
`/work/control/state.json`. Monitor the Docker health status of `health`
and the running state of `jackdaw`. Start both when targeting services
explicitly. Treat a missing or stopped monitor as a monitoring failure.
Every 30 seconds the monitor fetches the full Studio page at
`http://jackdaw:8082/` over the Compose network. The localhost Host header
selects the prepared release. The probe has four seconds for HTTP and five
seconds overall, with three retries and a 30-minute startup grace period.
The monitor has no host port, workspace mount or Docker socket.

Mounts:

| Host path (override variable) | Container path | Access |
|---|---|---|
| OpenDaw checkout (`JACKDAW_CHECKOUT`) | `/checkout` | read-only |
| volume `jackdaw-work` | `/work` (`mirror`, `src`, `control`, `cargo-registry`, `npm-cache`) | read-write |

npm runs with `maxsockets=4` and retries: at full parallelism, `npm ci` timed
out on registry reads through Docker Desktop's network.

## Verified (2026-12-19)

- First start in a new volume: the sync of about 4,300 files over the Docker
  Desktop mount took 4 minutes, `npm ci` 29 s to 3 minutes, and the dependency
  build (28 packages, all Rust crates) 5.2 minutes. A restart with nothing
  changed syncs in 5 s and starts Vite from turbo's cache.
- Vite 7.3.8 serves <http://localhost:8082/> with the COOP/COEP headers; the
  Studio dashboard loads, and `/wasm-engine/wasm/engine.wasm` is served from
  the container's Rust build. The healthcheck reports healthy.
- `rebuild` with nothing changed exited 0 after 3.7 minutes (16 of 26 turbo
  tasks cached; the Rust crates build again) and restarted Vite.
- A file created under `packages/app/studio/` in the checkout appeared in
  `/work/src` after 13 s with CRLF turned into LF and caused no rebuild; its
  deletion reached `/work/src` 13 s later.
- The browser console shows a failed Vite websocket (the config sets
  `hmr: false` and `ws: false`) and `TextEncoder is not defined` from a worklet.
  Neither comes from the container, but they were not compared with a Windows
  run, because the Windows checkout's `node_modules` has no `vite` at present.

## Limits

- The first start in a new volume installs every package and builds all Rust
  crates, which takes about 10 minutes. `docker compose down -v` discards the
  volume and forces that again.
- Quiet scans can be a minute apart. Docker Desktop mount speed, build time and active playback can delay publication.
- Without `certs/` the studio serves plain HTTP. `localhost` is a secure
  context, so cross-origin isolation and the audio worklets work; other
  machines cannot reach it because the port is bound to 127.0.0.1.
- The `/manuals` proxy points at a manual server on port 8081 inside the
  container, which this service does not run.
- `git` state (branch, HEAD) is not synced; nothing in the studio build reads it.
