# Sample preview and local caching

Use the existing sample and SoundFont stores for both preview and explicit caching. Verify storage after loading because memory-only playback can succeed when disk space runs out. Limit import concurrency to four and preserve source indices.

The device browser clears playable keys on selection changes. Publish the union of attached sampler zones after all loaders complete. A stale or failed request must leave the current selection alone.

## Acceptance checks

Run the preview tests. In the device browser, switch between two presets during a slow download, then drag across a gap in the second sampler. Check note release and disabled keys. Cache a library without applying it, reopen the browser and verify local asset reads. Check storage failure and retry. The cache covers audio assets and does not install the web app or catalog offline.

## Follow-up implementation

Use a shared priority queue for browser requests. Background downloads leave capacity for a foreground selection. Aborting a consumer detaches it from a shared job. A running provider can finish for other users. Transfer and worker concurrency are bounded separately. Keep the existing peak worker and project audio lease model. The memory budget in the browser applies to preset definitions.

Verify audio from storage before publishing an offline manifest. Save the remaining instrument list after each successful instrument, and reuse existing local files on resume. Keep catalog snapshots and preset bytes in a dedicated browser cache. Protect pinned assets during ordinary cache cleanup. Disk cleanup is off by default and limited to unused, recoverable catalog files accepted by the existing project scan.

Keep the on-screen keyboard empty until the current selection and engine resources settle. Use enabled zones and velocity layers, center the keyboard on the active range, and allow octave shifts. Hardware capture is disarmed while waiting and restored on close.

## Regression and performance checks

Exercise queue saturation, duplicate consumers, cancellation, failure recovery, stale selections, velocity gaps, shared pins, catalog fallback and preset memory eviction. With the same stock instrument, compare cold and warm preview time, network bytes and queue counters in Loading details. Test interruption during a download, browser restart, failed storage, offline reopen, and removal with an active project reference. Check playback on a real MIDI device before claiming hardware parity.

## Synthetic queue check

Bundle AssetQueue.ts with the workspace esbuild for Node. Enqueue 96 jobs with 48 repeating keys before resolving any work. Each provider waits on an eight-millisecond timer. Run with one and four slots. The local check completed 48 jobs and shared 48 more in both runs, taking 750 ms and 184 ms respectively. These figures do not predict network, disk or instrument latency.

The single-sample player reads stored WAV bytes directly, releases object URLs on eject, and ignores superseded reads. Verify rapid selection, cancellation and the remote media fallback. The selection menus pin individual audio files independently of instrument manifests.

Library WAV decoding uses the same SampleEffect worker as file imports. Bound outstanding decode jobs separately from network transfers and keep the original bytes available for fallback if the worker rejects.
