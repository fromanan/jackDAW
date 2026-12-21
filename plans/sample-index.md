# Sample lookup and render budget

The engine looked up audio files by scanning the slot table. Every 128-frame render also visited the entire table to find pending PCM conversions, even when all copies were ready.

Index live UUIDs with a BTreeMap of generation-tagged handles and remove each mapping before recycling its slot. Lookup is logarithmic in live sample count. Keep the handle generation checks. Store active 16-bit conversion indices in descending order, reserve queue capacity during registration, and pop completed entries from the end. This preserves the original lowest-slot-first order and shared budget. An empty conversion pass now does constant work. Inserting or cancelling work may move active indices. Free and immediate offline completion remove pending work before reuse.

The queue adds no allocation during conversion. The existing lazy first request for a float copy still reserves PCM storage and can fail. No unused samples are eagerly expanded. This change does not guarantee an allocation-free first request or change the handle bit layout.

Acceptance includes reverse-order and duplicate requests, shared budgets, partial free, repeated free, stale generations, replacement slots, unchanged queue capacity, immediate offline conversion and idle completion. All 351 engine library tests passed serially with the locked Cargo workspace. Browser callback timing was not measured.
