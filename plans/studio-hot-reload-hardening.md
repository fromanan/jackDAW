# Studio development reloads

## Design and rollout

1. Keep each target pending through preparation. Check transport and project activity again at handoff. Back off on failures, retain the previous worker on drain timeout and restore the previous engine modules on failed startup. Never replay storage requests.
2. Follow parsed TypeScript imports and Vite importer paths to the panel, header, footer, menu, dialog, service or API factory that can accept a replacement. Compile changed WASM modules together. Keep startup, unknown shared code and removals behind the explicit refresh prompt.
3. Stage panel rendering with an independent lifetime. Preserve the panel host, layout and project. Defer during pointer interactions, composition, modal dialogs and selections. Restore matching focus, text ranges, details and scroll offsets within the owning document.
4. Compare asynchronous content hashes twice after bursts. Send event hints and retain periodic snapshots for interrupted streams. Checkpoint observed inputs, reverse imports and revision history in the development cache. Reconcile changed files when starting a new server, including a different release directory.
5. Keep a bounded diagnostic history. Use Reload diagnostics to inspect the current connection, revision, pending work, refresh reasons and recent outcomes, or retry failed jobs.

## Acceptance

Run the Studio DevChanges, DevCheckpoint, DevEvents, DevHot, DevProviders, DevReload, DevView, DevWorker and HotModules tests. Exercise an isolated Vite server with duplicate filesystem events, a Sass replacement, a restart, a header dependency and a guarded service edit. Verify that the restart retains history and only the guarded edit requests a refresh.

For a live audio check, open a project with a sample and a popped out panel. Play through a stylesheet edit and queue an engine edit. Verify that playback continues until stopped, then check position and audio after the swap. Repeat with a broken worker, a failed worklet startup and an active recording. Verify that the original project stays open. Check that an edited sample prevents a page refresh.

Browser module caches and AudioWorklet processor registrations live for the lifetime of the document or context. Reuse the current processor for binary-only edits. Existing provider instances and in-flight calls finish against the previous implementation. Local state in a custom control without a stable model or corresponding DOM element can reset.
