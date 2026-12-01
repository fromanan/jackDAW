# Project content and editor state

Use the normal openDAW project encoding for material content. Save local selections, active editors, track view state, mixer expansion, modular collapse, and piano display in a separate `editor-state.bin` file. Keep playback settings, routing, patch layout, and MIDI mappings in the project. Compare committed material box data with the last successful save so undo can clear the dirty indicator even when editor state changed.

Cache editor state every five seconds when it has changed, independently of project autosave. Tie the editor-state file to the saved project revision and omit references to unsaved objects. Load older project files with their embedded state until a matching sidecar is available.

Publish development recovery drafts as directories of plain files after all files have been written. Update only the editor-state file on editor-only changes. Read older ZIP drafts for recovery during rollout.

## Acceptance

- Open and close editors, select clips, and collapse mixer sections or tracks. Confirm the save indicator stays clean and reopening restores editor state.
- Edit notes or routing, then undo. Confirm the indicator marks the edit and clears on undo, including when editor state changed since the save.
- Detect a development update while the project has unsaved material edits. Change editor state and verify the draft project file stays unchanged. Refresh and verify both the material edits and view state are restored.
