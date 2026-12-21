# Render result guards

Direct worklet playback calls tryCatch for each active quantum. Each result allocated a proxy, target, handler and getter to guard its inaccessible field. At 48 kHz and 128 frames this created 375 proxies per second for a single active direct engine.

Create two immutable guards during module initialization. Keep each result and its payload independent. Verify shared guard identity, immutability, preserved error messages and independent successful values and failure reasons. The callback closure and result wrapper remain. No deadline improvement is assumed from this allocation count.
