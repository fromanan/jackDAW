# Studio development reloads

## Automated playback regression

After installing dependencies and building the Studio worker and WASM artifacts, run
`npm run test:hot-reload -w @opendaw/app-studio` on a machine with a working Web Audio clock.
Set `CHROME_BIN` to a Chromium executable if Edge or Chrome is outside the standard locations.
Run this separately from Vitest. Append `-- --strict-audio` on an idle host to fail on new browser
underruns during updates. The default run logs the counter because other workloads can cause underruns.

The command starts a loopback Vite server and a muted browser with a disposable profile. It redirects
fixture reads in its own Node process and forwards file events from temporary copies to Studio's
development listener. It skips offline publication and date generation. It tests built artifacts,
so it does not verify Rust compilation or an external build watcher.

The test loads a generated WAV through a deliberately stale worker. An initial missing decodeWav
error is expected. It checks advancing transport and nonzero PCM after CSS, timeline, header and
worker updates, and checks the underrun counter where available. The marked WASM must wait for stop.
The replacement worklet must produce audio again and the unsaved tempo edit must survive undo and redo.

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

## Live playback regression

Vite also imports its browser client from variable dynamic imports to supply the query helper. Removing the HTML script alone leaves a second reload transport attempting to connect. In the development transform, suppress only the installed client's connection call. The HotModules test checks the installed Vite source so an upstream change to that call requires review.

Run Studio in an isolated browser profile with a real AudioContext and a fresh, unsaved project. Enable the metronome, edit the tempo to 137 BPM, attach an analyser to the worklet and confirm nonzero samples. Record the playback cursor and browser underrun counter after startup. Use copied files and the development watcher to exercise the following checks without editing a shared project.

1. Change a header Sass variable and verify the existing element's computed style.
2. Edit the timeline while the welcome dialog is open. Dismiss it and verify the replacement code executes while the header remains mounted. Then change the transport component and verify header replacement.
3. Replace the worker and check that playback advances on the original worklet. Queue a WASM binary with an identifiable custom section. Confirm the live worklet remains attached until playback stops.
4. Stop playback, verify compilation of the marked binary and replacement of the worklet with the header intact. Resume and check for nonzero audio. Compare underruns against the baseline, check project identity and dirty state, then undo and redo the tempo edit.
5. Verify the browser opens no Vite HMR socket and that the event stream still reports all revisions.

For a stale worker check, omit the WAV decoder from the initial development worker and import a WAV file. An uncaught worker failure must reject pending calls so the decoder can fall back to the browser and the queue can drain. Ignore late replies to rejected calls. Never replay failed requests. Replace the worker with a current build and confirm the replacement starts without interrupting playback.
