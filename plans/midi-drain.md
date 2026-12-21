# MIDI batch delivery

Reserve a 256-byte device lookup area immediately after the 16-byte records in the WASM input allocation. Read records in place through a cached DataView. Refresh it on buffer replacement between batches and after cold device resolution. This avoids copying every eventful batch and constructing a view per batch while preserving the existing device cache and full timestamps. The reservation can grow on a larger batch. Cold lookups still decode strings.

The sender posts device registrations separately from shared ring writes. The first registration callback can observe later devices in the ring before their registrations arrive. Stop at the first unknown ID and commit only the consumed prefix. The next registration resumes delivery. Explicitly registered empty device strings are valid.

Run the core-wasm midi-drain suite and core MIDIReceiver regression. The drain tests cover 256-byte IDs, growth during and between batches, timestamp precision, ring wrapping and an unattached sender. The receiver test preloads four events and queues three registrations. Before the fix, the second device arrived with an empty ID. After the fix, all four events arrive in order with the correct IDs, bytes and timestamps. No physical MIDI device or live audio timing was measured.
