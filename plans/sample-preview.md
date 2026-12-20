# Sample preview and local caching

Use the existing sample and SoundFont stores for both preview and explicit caching. Verify storage after loading because memory-only playback can succeed when disk space runs out. Limit import concurrency to four and preserve source indices.

The device browser clears playable keys on selection changes. Publish the union of attached sampler zones after all loaders complete. A stale or failed request must leave the current selection alone.

## Acceptance checks

Run the preview tests. In the device browser, switch between two presets during a slow download, then drag across a gap in the second sampler. Check note release and disabled keys. Cache a library without applying it, reopen the browser and verify local asset reads. Check storage failure and retry. The cache covers audio assets and does not install the web app or catalog offline.
