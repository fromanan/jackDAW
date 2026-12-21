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
docker compose exec jackdaw rebuild         # sync, rebuild the dependencies, restart Vite, and wait
docker compose exec jackdaw rebuild --no-wait
docker compose restart                      # restart; the startup steps run again (cached)
docker compose down                         # stop; the volume is kept
```

Settings (put them in a `.env` file beside `compose.yaml`, or set them in the shell):

| Variable | Default | Meaning |
|---|---|---|
| `JACKDAW_CHECKOUT` | `C:/Users/fromanan/Dev/Source/Media/OpenDaw` | checkout to serve |
| `JACKDAW_HOST_PORT` | `8082` | host port, bound to 127.0.0.1 |
| `JACKDAW_SYNC_SECONDS` | `2` | how often the checkout is synced |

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
4. **Publish.** After a successful dependency build, rsync copies the runtime
   into the idle directory (`/work/blue` or `/work/green`). Each copy has its
   own dependencies and Vite cache. Vite starts on a private loopback port.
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
`/work/control/state.json`. The healthcheck asks Vite for `/` and allows
30 minutes for the first start.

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
- An edit takes 10 to 15 s to reach the container: each sync stats every file
  over the Docker Desktop mount, which takes about 5 s.
- Without `certs/` the studio serves plain HTTP. `localhost` is a secure
  context, so cross-origin isolation and the audio worklets work; other
  machines cannot reach it because the port is bound to 127.0.0.1.
- The `/manuals` proxy points at a manual server on port 8081 inside the
  container, which this service does not run.
- `git` state (branch, HEAD) is not synced; nothing in the studio build reads it.
