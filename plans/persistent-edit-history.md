# Persistent project edit history

Keep the local Undo and Redo stacks together with their cursor. Each marked action contains its original ordered modifications and serialized box updates. Loading the history installs those steps without replaying edits against the saved graph.

Save an edit-history.bin file in the same local folder as the project. Verify the saved graph and history checksums before decoding. A missing or incompatible history leaves the project openable. The project save has priority if local storage fills. The history file follows the project through trash recovery.

Capture history alongside manual saves, autosaves, Save As copies, development drafts, recovery backups and melody takes made from a live profile. Cache clean history changes when an undo returns to the saved content, including on normal project close. Dirty edits explicitly discarded on close stay discarded. Exports, remote transfers and restored version snapshots do not carry the local stack.

Verify reopen at a middle cursor, grouped edits, pointer recreation, deletions, a branched redo chain, clean redo caching, autosave, Save As isolation and damaged history. In Studio, save after Undo, close the project, reopen it, then Redo and Undo across the save boundary.
