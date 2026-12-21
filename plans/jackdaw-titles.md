# Studio titles

Set the HTML title and both menu labels directly. Open the studio and verify the tab reads “JackDAW Studio” and the upper-left button and expanded menu both read “JackDAW”.
Verify the startup header reads “Loading JackDAW…” during a reload.

Use JackDAW throughout studio copy, preserving URLs, script globals, asset keys and original source material. Check the dashboard, tour, shortcuts, cloud browser and storage warnings. Confirm the sample library still distinguishes local files from hosted assets.

Set ProjectName in packages/app/studio/src/Branding.ts. The browser title preserves the casing of ProjectName and appends Studio. Use letters, numbers, spaces, dots or hyphens, starting with a letter or number. Restart Vite after edits so the HTML and UI agree. For Docker, run docker compose exec jackdaw rebuild from .docker/jackdaw.

Verify the main page, popout, MIDI test and authentication callback serve resolved titles. Check the startup message, menu, starter script and notepad for unresolved placeholders.
