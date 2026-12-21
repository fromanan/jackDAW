# Audio engine sample streaming

For real-time engines with the page ABI, open locally committed mono or stereo PCM16 and float32 WAV files of at least 4 MiB using file slices. Preload the first two pages and the tail. Track generation-tagged handles and look ahead in both directions. A missing frame returns silence while the host fetches its page. Keep offline rendering resident so export never outruns asynchronous reads. Whole-buffer consumers can request promotion.

Use 16,384-frame planar pages. Reserve six to sixteen slots per stream based on device memory, active streams and available heap statistics. Shrink existing allocations under pressure. Leave more capacity for newly opened streams once pressure falls. Keep the engine, ABI and stock devices in the same build.

Automated checks cover stereo page boundaries, malformed files, cache compaction, stale handles, memory growth and page requests. For live acceptance, import a large stereo WAV, reopen the project, listen through forward and reverse page crossings, seek and remove the clip during loading. Check peak memory with many simultaneous streams and compare an offline bounce to the original. Also check an impulse response and a short sample.
