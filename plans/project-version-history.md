# Local project version history

Preserve the previous saved arrangement, metadata and cover when a project batch replaces the graph and metadata. Route normal saves, autosaves and library replacements through the same storage boundary. Leave initial saves and editor-only writes alone. Snapshot data stays in the project folder so trash recovery carries it along. Retain the newest 50 prior saves, newest first. Referenced samples and soundfonts stay in the device library and count as in use.

Read the previous save before writing. A failed primary write must not advance history. Report failure to store a version without reporting a completed primary save as failed. Local versions start with the next overwrite. Undo operations between saves are session-local.

Use History in the project browser to select a timestamp and restore a separate project. Give it a new ID, clear the radio token and update both stored names. Leave the source and its history intact.

Automated checks cover 52 overwrites with a fixed clock, failed saves, trash recovery, restoration of tuning and artwork, and invalid paths. For interactive acceptance, save a song, edit and autosave, reopen the browser and restore the earlier version as a copy. Check both arrangements independently.
