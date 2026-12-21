# Buffered stereo playback

Open Studio with `?bufferedPlayback=1` to run the WASM engine in a dedicated worker. Open the ordinary Studio URL for direct playback, recording and live monitoring. Offline rendering stays separate.

The worklet consumes preallocated stereo slots without constructing objects, waiting for a worker, or calling DSP. One producer publishes finished blocks with atomics. The reader releases slots after copying both channels. It primes at 16 blocks, fades on starvation and counts one PCM gap per starvation episode. At 48 kHz, 32 blocks add up to 85.3 ms of transport and control latency. Worker scheduling, plug-ins, graph edits and resource loading may still allocate. Device underruns are measured independently.

Run PlaybackRing, OutputGuard and render-smoke. Check wraparound, overflow rejection, wakeup, starvation and recovery. For browser acceptance, play the render-smoke fixture through the live processor with repeated seeks. Verify non-silent output, stable WASM memory, PCM gaps, invalid samples and the change in AudioContext playback statistics. Reject a zero-duration browser measurement. Compare direct and buffered runs at the same sample rate and latency hint.
