# Bundled Studio reload

Build a local production-mode snapshot with Vite and serve its bundled JavaScript. Use the source development command for the development revision watcher. Start a new bundled snapshot after code changes.

Run `npm run dev:bundled -w @opendaw/app-studio -- --port 8082`. Use the same scheme, host and port as the existing Studio profile to access its local projects. Stop the server that owns that port before starting the snapshot.

## Acceptance

- Use one warmed Vite server and a fresh Edge profile to alternate source and bundled Hummies reloads.
- Count scripts requested before boot, measure the first editable timeline frame, and verify playback by checking that the playhead advances.
- Start the packaged command and check that it serves a bundled entry and the headers and MIME types required by the audio engine.
