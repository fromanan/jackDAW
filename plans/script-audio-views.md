# Script bridge render allocations

A script may edit its sample metadata, replace channels, or retain objects between calls. Keep script-facing views and metadata independent per delivery. Reuse only the private DataView over the current WASM memory, reading the current scratch pointer after each reservation. Refresh the view after any call that can grow memory. This removes one view allocation per sample record, connected sidechain and harmony query. Validate output channels without an extra temporary array and skip sample delivery for devices with no bindings.

The focused script-audio-views test exercises the real bridge imports against a simulated engine. It changes scratch offsets, grows memory inside a resolver, replaces handle zero, verifies sidechain and harmony records and mutates the previous sample object. Run it with Vitest from packages/studio/core-wasm. Timing and garbage collection in a live worklet were not measured.
