# Audio engine sample streaming

For real-time engines with the page ABI, open locally committed mono or stereo PCM16 and float32 WAV files of at least 4 MiB using file slices. Preload the first two pages and the tail. Track generation-tagged handles and look ahead in both directions. A missing frame returns silence while the host fetches its page. Keep offline rendering resident so export never outruns asynchronous reads. Whole-buffer consumers can request promotion.

Use 16,384-frame planar pages. Reserve six to sixteen slots per stream based on device memory, active streams and available heap statistics. Shrink existing allocations under pressure. Leave more capacity for newly opened streams once pressure falls. Keep the engine, ABI and stock devices in the same build.

Automated checks cover stereo page boundaries, malformed files, cache compaction, stale handles, memory growth and page requests. For live acceptance, import a large stereo WAV, reopen the project, listen through forward and reverse page crossings, seek and remove the clip during loading. Check peak memory with many simultaneous streams and compare an offline bounce to the original. Also check an impulse response and a short sample.

## Cache pressure and seeking

A cache reduction previously kept low slot numbers even when the most recently played stereo pages were in higher slots. Before shrinking, move the most recent pages into retained slots, replacing older unpinned pages. Move both channels together and keep the directory, access stamps and owners consistent. The existing engine resize then compacts the retained slots.

The regression test shrinks eight slots to six with the two hottest pages at the end. Check both channels, the pinned first and last pages, an outstanding request and eviction of cold pages.

For a Studio stress check, drop eight distinct 60-second stereo PCM16 WAVs at 48 kHz at the same start position. Play them together. Seek 16 times across the timeline per phase, first normally, then above 70% heap usage in a disposable browser, then after releasing pressure. Check the transport, page requests, mixer level, engine memory and change in the dropout counter. A flat counter alone cannot rule out a silent sample miss.
