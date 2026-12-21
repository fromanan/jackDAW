# Resuming library audio

Keep complete downloads in the existing library store. For an interrupted transfer, write contiguous blocks into Cache Storage before publishing their offsets. Serialize same-URL requests with Web Locks where supported. Resume only with a known length and version. Reject inconsistent ranges and restart on replacement. Storage failure must still allow an ordinary download.

Acceptance checks cover truncated streams followed by a valid range, ignored range, changed validator and unsatisfiable range. For a browser check, interrupt a large library download after the first block, reload and verify the next request starts at the persisted offset. Compare the decoded audio with an uninterrupted copy and check that successful downloads remove the prefix.
