# Leave warnings follow project content

Use the existing saved-box comparison for project changes. Preserve its original values for changed boxes in a versioned development draft sidecar so a restored edit can be reversed. Keep the conservative dirty flag for older drafts that have no baseline. Compare cover bytes and restore the original cover identifier when an edit is reversed. Sample edits compare channel contents with the saved audio after each splice. The native leave handler continues to protect new recordings and unsaved sample data.

Check that editor selection, display changes, identical operations and manual reversions are clean. Change a label and the cover, reload through a development draft and revert each separately. Verify the warning clears only after both match the saved version. Undo the reversion and check it returns. Repeat with sample edits across two channels.
