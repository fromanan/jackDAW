# Independent Studio development updates

Run the normal Studio source server with `npm run dev:studio`. Restart an older dev server once and reopen Studio after saving any sample edits. Bundled snapshots and production builds do not poll. The development menu provides **Reload Studio UI**, **Reload Audio Engine**, **Reload Workers** and the existing **Refresh Studio** fallback.

## Design

The development revision endpoint coalesces changes by target. Each tab applies only revisions newer than its boot baseline. Vite tracks inline Sass adoption and follows UI importers up to the header, footer or workspace panel factory. Only imports on changed paths receive new URLs. Styles retain their generated class and CSSStyleSheet. Panel remounts keep StudioService, project history, timeline model and transport. Local DOM state inside a replaced panel can reset. Shared services, unknown dependencies, deleted files and server generations retain the existing guarded refresh path.

Rebuild the relevant artifacts when working below Studio. Use `npm run build:wasm -w @opendaw/studio-core-wasm` for Rust and `npm run build:bundles -w @opendaw/studio-core-wasm` for worklet code. The watcher consumes emitted artifacts. It does not run Cargo. New worklet registrations use distinct names because AudioWorklet cannot unregister processors. Registrations live until the audio context closes. The replacement compiles before activation and waits through transport activity. Project synchronization replays the graph and restores the stopped position. Incompatible processors can still fail at startup.

A stable development message port drains worker calls before switching. Offline exports already running keep their original worker. The next export uses the new URL.

## Acceptance

1. Open an unsaved project. Change Header.sass during playback and verify that the same header node changes style and the playhead advances.
2. Edit TransportGroup.tsx, then Timeline.tsx. Check the affected region changes, the other region stays mounted, and undo history and playback survive.
3. Request engine reload during playback and recording. Stop and check the new processor starts at the stopped position with the same project and workspace.
4. Reload workers during a write and read the result back through the original sender. Verify a failed worker startup leaves the old sender working.
5. Change a shared schema and check the existing draft and refresh safeguards.
6. Rebuild dependencies without changing their contents. The revision endpoint should stay unchanged for identical outputs, atomic rewrites and files that Vite has never served.
7. Change a loaded shared service. After the writes settle and playback stops, expect one prompt. Choose **Keep editing**. Later updates should still hot-swap without further automatic prompts until the page reloads. **Refresh Studio** remains available.

The watcher compares file contents after a short delay and logs the path when a full refresh is needed. It tracks transformed modules, served engine binaries and the Studio entry files. A server restart starts a new revision sequence, so an existing tab needs one refresh to adopt the new client.
