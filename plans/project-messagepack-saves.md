# MessagePack project saves

New project files use the `ODMP` header followed by a versioned MessagePack payload. The payload contains a box type table and creation-ordered rows with binary UUIDs and numbered field maps. Byte fields use MessagePack binary values. Extensions preserve negative zero and unpaired UTF-16 code units.

Continue to read the existing `OPEN` project format and keep the binary snapshots that feed the engine and sync log. Studio builds predating the MessagePack reader require an update to read new saves.

## Acceptance

- Open legacy fixtures and round-trip them into MessagePack. Compare the serialized fields and box creation order.
- Save and reopen a project with a separate editor-state file. Check that the new project header identifies MessagePack and that the cached editor state survives.
