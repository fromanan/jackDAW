# Live telemetry memory and recovery

The shared packet holds a flag per package, three 32-bit framing words, four bytes per scalar and a four-byte length plus the payload bytes per array. Count typed array byteLength directly. Keep power-of-two allocation and existing capacity reuse. Integer and float serialization use indexed loops to avoid a callback per array and iterator overhead.

Always write payload bytes. Read a packet only under the existing lock. Suppress array delivery when the producer flag was clear or the last subscriber has gone, including when a subscription changes during transit. Recreate cached arrays when lengths change so a byte array cannot misalign subsequent records. Release cached arrays on teardown. An empty stream still needs a view for framing and lock handoff. Return the lock and reset the read cursor even if subscriber code throws, and propagate that exception.

Acceptance covers an 8192-byte shared buffer for a 1024-element integer array, five floats and one integer, previously 32768 bytes. Tests cover resize from two to five to one byte, subscriber failure and recovery, removing the last package, and subscription changes between flush and dispatch. The fusion package passed all 98 tests and its TypeScript check. Live audio timing was not measured.
