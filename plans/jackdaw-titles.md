# Studio titles

Set the HTML title and both menu labels directly. Open the studio and verify the tab reads “JackDAW Studio” and the upper-left button and expanded menu both read “JackDAW”.
Verify the startup header reads “Loading JackDAW…” during a reload.

Use JackDAW throughout studio copy, preserving URLs, script globals, asset keys and original source material. Check the dashboard, tour, shortcuts, cloud browser and storage warnings. Confirm the sample library still distinguishes local files from hosted assets.

Set ProjectName in packages/app/studio/src/Branding.ts. The browser title preserves the casing of ProjectName and appends Studio. Use letters, numbers, spaces, dots or hyphens, starting with a letter or number. Restart Vite after edits so the HTML and UI agree. For Docker, run docker compose exec jackdaw rebuild from .docker/jackdaw.

Verify the main page, popout, MIDI test and authentication callback serve resolved titles. Check the startup message, menu, starter script and notepad for unresolved placeholders.

Follow the active profile and its metadata for the browser tab. Verify a new project shows “JackDAW Studio | Untitled” until named. Save, rename, switch projects, and close to confirm the title follows the active name and returns to “JackDAW Studio” on the dashboard.
Edit a saved or untitled project and verify the suffix ` (*)` appears after the name. Undo to the saved state or save and verify it clears. Switch projects and check that the previous project cannot update the title.
Use the existing footer check for both indicators. Verify My Song (*) matches the tab suffix and clears after saving, without changing the editable project name.
Compute one display label in the active profile listener and reuse it verbatim in the footer and tab. Before saving, rename a new project and confirm the footer and JackDAW Studio tab immediately show the new name with the same unsaved suffix. Check blank names, first save, edits, undo, switching, and dashboard reset. Remove the competing startup title listener.
