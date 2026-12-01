# Bug dialog error details

## Design

Show the raw error message in a selectable, scrollable code block. Keep the error name as the heading. The Copy error action sends only the message to the clipboard and keeps the dialog open.

## Plan

Use the existing dialog buttons and clipboard helper. Place Copy error next to the code block. Under a divider, show Close, Refresh, and Send Report for every error. Refresh saves a recovery copy when available before reloading. Send Report opens the GitHub issue form.

## Acceptance

- Open the bug dialog with a multiline error longer than the viewport. The message scrolls within the code block and the footer stays available.
- Activate Copy error and paste into a text editor. The pasted text matches the code block, including its indentation and line breaks.
- Repeat with no recovery command. All four actions remain available.
- Close dismisses the dialog and leaves the page open. Refresh reloads the page after saving a recovery copy when available. Send Report opens the issue form.
- Tab to the code block and scroll with the keyboard. Tab to Copy error and activate it with Enter or Space.
