# Timeline adapter identity

The console showed a note region failing a constructor check against a second copy of `NoteRegionBoxAdapter`. The content editor and the region and clip lookup helpers use the box visitor to identify the adapter family. The content editor selects the editor from the adapter's type. Constructor checks elsewhere report the expected constructor name so a mismatch does not include its source code.

To verify, open a project with note, audio, and automation regions and clips. Select each of the six kinds and confirm it opens the corresponding editor. Select a different region while the project is open after a dev rebuild and confirm the note editor opens without an adapter assertion. Type-check and run the adapter and app package tests.
