# Project save feedback

Track pending local project writes in the profile service and show a spinner beside the project name in the footer. Use the existing notification system to confirm a completed Save or Save As.

Start tracking when the write is requested, after any Save As dialog. Keep the indicator visible while any tracked write is pending and clear it when the last write settles.

To verify in Studio, save an existing project and use Save As. During a slow write, check that the footer shows “Saving…” and that “Save successful” appears after completion. Cancel Save As and simulate a write failure to check that neither shows a success notification. With overlapping writes, check that the spinner stays visible until both settle.
