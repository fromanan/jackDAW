# OPFS metadata read contention

## Design

Concurrent requests for the same `meta.json` can share a pending read. Each response gets a distinct buffer because the worker transfers ownership of that buffer when sending the response.

## Plan

Coalesce overlapping metadata reads by path in the OPFS worker. End the group when the read settles or another operation queues for the same path. Use the existing exclusive storage handle and lock queue for the actual read.

## Acceptance

- Two requests for slow metadata open a single storage handle and both get the full bytes.
- Transferring one result buffer leaves the other result intact.
- A read queued after a write sees the new bytes even while a read from before the write is pending.
