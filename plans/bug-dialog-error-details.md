# Bug dialog error details

## Design

Show the raw error message in a selectable, scrollable code block. Keep the error name as the heading. The Copy error action sends only the message to the clipboard and keeps the dialog open.

## Plan

Use the existing dialog buttons and clipboard helper. Bound the code block height, wrap long lines, and let the footer actions wrap on narrow screens. Preserve native keyboard access to the code block and footer actions.

## Acceptance

- Open the bug dialog with a multiline error longer than the viewport. The message scrolls within the code block and the footer stays available.
- Activate Copy error and paste into a text editor. The pasted text matches the code block, including its indentation and line breaks.
- Repeat with no recovery command. Copy error remains available.
- Tab to the code block and scroll with the keyboard. Tab to Copy error and activate it with Enter or Space.
