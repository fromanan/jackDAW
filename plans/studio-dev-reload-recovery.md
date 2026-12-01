# Studio development reload recovery

The console capture shows a failed Vite WebSocket, versioned imports of shared modules, and a development update prompt that could not find the initialized surface. Vite still updates module timestamps with only its WebSocket disabled. A late import can then load a second copy of a class or singleton that Studio already initialized.

Studio uses its revision endpoint to control updates. Disable Vite HMR and remove the injected Vite client from development HTML. Load Studio's global styles from the HTML so they are available without the Vite client. Version the stylesheet alongside each scoped page revision while keeping shared dependency URLs stable.

Back off revision requests when the server is unavailable while continuing to cache edits as they happen. Reset the retry delay on reconnection, require confirmation before a full refresh, and leave a failed confirmation available for retry.

Start a background draft when a full update is detected. Refresh the draft on graph, editing, metadata, or cover changes, coalescing changes while a write is in flight. Keep the last complete draft until its replacement is ready. Refresh waits for the latest draft and checks server availability. Clean saved projects reopen from their existing save. Drafts keep the standard project bytes and use the normal migration path on recovery.

## Acceptance

- Load Studio and the overlay preview. Verify the development HTML has the revision baseline and no Vite client script. Verify Studio still loads the global stylesheet.
- Edit a scoped page stylesheet, then navigate to that page and check that the new style loads without refreshing Studio.
- Change a shared module while a project is open and verify the confirmation appears on the existing surface. Dismiss it and continue editing notes.
- With unsaved edits, trigger a full update and verify a recovery draft is written before clicking Refresh. Edit notes, metadata, and cover art while the update is pending. Verify the recovered project has the latest edits, including an edit made during a draft write. Click Refresh with the current draft already written and verify no additional draft write is needed.
- Switch projects while a draft is being written and verify the old project's draft cannot replace the new project's recovery state.
- Stop the development server with unsaved edits and keep the tab open. Verify retry requests slow down and the project remains editable. Restart the server and verify Studio asks before refreshing and restores cached edits after approval.
