# Audio engine sample streaming

For real-time engines with the page ABI, open locally committed mono or stereo PCM16 and float32 WAV files of at least 4 MiB using file slices. Preload the first two pages and the tail. Track generation-tagged handles and look ahead in both directions. A missing frame returns silence while the host fetches its page. Keep offline rendering resident so export never outruns asynchronous reads. Whole-buffer consumers can request promotion.

Use 16,384-frame planar pages. Reserve six to sixteen slots per stream based on device memory, active streams and available heap statistics. Shrink existing allocations under pressure. Leave more capacity for newly opened streams once pressure falls. Keep the engine, ABI and stock devices in the same build.

Automated checks cover stereo page boundaries, malformed files, cache compaction, stale handles, memory growth and page requests. For live acceptance, import a large stereo WAV, reopen the project, listen through forward and reverse page crossings, seek and remove the clip during loading. Check peak memory with many simultaneous streams and compare an offline bounce to the original. Also check an impulse response and a short sample.

## Cache pressure and seeking

A cache reduction previously kept low slot numbers even when the most recently played stereo pages were in higher slots. Before shrinking, move the most recent pages into retained slots, replacing older unpinned pages. Move both channels together and keep the directory, access stamps and owners consistent. The existing engine resize then compacts the retained slots.

The regression test shrinks eight slots to six with the two hottest pages at the end. Check both channels, the pinned first and last pages, an outstanding request and eviction of cold pages.

For a Studio stress check, drop eight distinct 60-second stereo PCM16 WAVs at 48 kHz at the same start position. Play them together. Seek 16 times across the timeline per phase, first normally, then above 70% heap usage in a disposable browser, then after releasing pressure. Check the transport, page requests, mixer level, engine memory and change in the dropout counter. A flat counter alone cannot rule out a silent sample miss.

## Streaming during transport jumps

An initial Studio capture with precise browser profiling enabled exposed 60 silent runs of at least 32 frames. Some began exactly on 16,384-frame page boundaries during steady playback. The longest gap was 16,257 frames at 48 kHz.

Warm four opening pages and the end page. Rank the playing page and its successor above speculative reads that arrive after the request clock advances. Equal priority previously allowed an incoming page to evict audio still in use. At eight or more slots, request a second page ahead. Before a playing WASM transport jumps, request the destination and a full page of source frames ahead across all overlapping streamed timeline regions. Keep playing the old mix until the pages are ready, then use the existing jump crossfade. The latest seek replaces earlier requests. Pause, stop and recording cancel pending jumps. A playing seek can complete only when the pages are ready. After 30 seconds of rendered audio, cancel an unready seek and report the failure without moving the transport. This bounds repeated readiness checks if a read never completes. It cannot guarantee uninterrupted playback if storage also starves the current position.

Use the eight-track stress check above. Give each file a different sine frequency on the left and deterministic low-level random PCM on the right. Capture both channels at the running EngineWorklet output in timestamped blocks. Check for missing blocks, non-finite samples, sustained silence and large steps on the tone channel. Locate source offsets from the right channel and compare both channels with the summed PCM, including the 240-frame crossfade at 48 kHz. Repeat the same ruler clicks across all three phases and compare destinations. This measures digital engine output before the audio device.

During playback with active streams, keep the buffered queue across a seek. Discarding it faded out and re-primed the consumer before the engine could crossfade, leaving short silent gaps. The retained queue adds up to 32 blocks (85.3 ms at 48 kHz). Stopped seeks, hard stops and projects without streams keep the existing discard policy.

For acceptance, disable precise coverage collection because it stalls the browser main thread. Leave Studio's audio routing unchanged. Use 120 BPM and a minimum interval of 90 ms between clicks. Check the following zero-based beat offsets on each pass, multiplying by 24,000 to obtain the expected sample frames.

`30, 4, 33, 12, 25, 1, 36, 18, 3, 24, 8, 32, 5, 27, 2, 18`

Reject any missing seek, discontinuous capture timestamp, or channel deviation above 0.000001 from the reference mix after applying master gain, the initial 128-frame ramp and seek crossfades. One intermediate build lost just one of eight tracks for 384 frames. Neither peak levels nor a silence detector caught it.

## Delayed sample reads

Repeat the eight-track capture with a disposable browser and the default Studio audio route. On the sample storage message ports, delay servicing the first request for page 43, 17 and 46 at the corresponding ruler clicks in each pass. Hold for 450 ms before pressure, 500 ms during pressure and 550 ms after release. This stalls the browser thread that serves storage requests while the buffered engine continues. It does not measure physical disk latency.

Record the start and end of each hold on the audio clock. Check that all nine jumps occur after release, that all 48 snapped targets match and that the old mix continues into each crossfade. The former 200 ms fallback produced nine silent gaps in this test. Exercise the cancellation path separately with the engine unit test.

A first run after the change showed two interruptions between bursts, including a 2,177-frame silent gap. Two subsequent captures matched all 96 targets and all 4,726,016 stereo frames within tolerance, including a second pass with 600 ms holds throughout. The browser heap reached 348 of 416 MiB. Studio's dropout counter rose once in the first clean capture and twice before the seeks in the second. The worklet measurement cannot establish uninterrupted hardware output.
