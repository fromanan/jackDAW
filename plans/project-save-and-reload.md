# Project save and reload

Studio tracks the open saved project's UUID in the current tab and clears it when the project closes. Startup uses the normal loader to reopen that project. Save and Reload uses the normal project save flow. A canceled or failed save leaves the current project open.

Development refresh preserves the identity of saved projects across reloads, including when it caches unsaved edits. Restored edits stay dirty until saved.

## Acceptance

- Open a saved project, make an edit, and choose Save and Reload. Verify the editor reopens the same UUID with the edit, and the project library still contains one entry for that UUID.
- Open a different project with the same name and repeat. Verify the original remains unchanged.
- Reload the tab with a saved project open. Verify the editor reopens that project. Close the project and reload again, then verify Studio stays on Home.
- Choose Save and Reload in a new project. Cancel the save dialog and verify the editor stays open. Repeat and complete the save, then verify that the new UUID reopens.
- Trigger a development refresh with unsaved edits to a saved project. Verify the edits return, then save and confirm the existing UUID is updated.
