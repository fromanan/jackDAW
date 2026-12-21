# Buffered stereo playback

Studio uses buffered stereo playback by default when the worker and asynchronous atomics are available. Use `?bufferedPlayback=0` to force direct playback. Offline rendering stays separate.

Recording and connected input monitors hold the direct engine. The first request switches through the existing project restart lifecycle and restores the position and running transport. Recording waits for readiness before preparing capture. Concurrent monitors, count-in, takes and transport locks prevent a premature return to buffering. Once released, return at the next stopped transport. An engine restart can interrupt sound briefly.

Run PlaybackRouting, BrowserMonitor, RecordingSession, RestartChainTerminated and EngineFacade. Verify the default, the direct override, both monitoring modes, overlapping users, capture refusal, position restoration and return to buffering after stop.

The worklet consumes preallocated stereo slots without constructing objects, waiting for a worker, or calling DSP. One producer publishes finished blocks with atomics. The reader releases slots after copying both channels. It primes at 16 blocks, fades on starvation and counts one PCM gap per starvation episode. At 48 kHz, 32 blocks add up to 85.3 ms of transport and control latency. Worker scheduling, plug-ins, graph edits and resource loading may still allocate. Device underruns are measured independently.

Run PlaybackRing, OutputGuard and render-smoke. Check wraparound, overflow rejection, wakeup, starvation and recovery. For browser acceptance, play the render-smoke fixture through the live processor with repeated seeks. Verify non-silent output, stable WASM memory, PCM gaps, invalid samples and the change in AudioContext playback statistics. Reject a zero-duration browser measurement. Compare direct and buffered runs at the same sample rate and latency hint.
