# Jackdaw background updates

Keep the build tree private. Publish a copy on a second Vite port and save the
active directory in the atomic supervisor state file only after HTTP probes
pass. Restore that directory before the next sync. Stream requests through a
stable HTTP listener and allow the outgoing server to drain.

Run from the repository root with the Jackdaw image installed.

```powershell
docker run --rm --init -v "${PWD}/.docker/jackdaw/app:/app:ro" -v "${PWD}/.docker/jackdaw:/tests:ro" --entrypoint node jackdaw/studio-dev:dev /tests/handoff.test.mjs
```

The fixture checks first publish, failed dependencies, restart during a broken
checkout, invalid WASM, reinstall, successful replacement and Studio-only edits.
For a real Studio, request the HTML, main module and engine through port 8082
on both sides of a rebuild. Verify playback delays publication and a failed
update leaves the saved version available.
