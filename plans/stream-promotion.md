# Incremental stereo sample promotion

A paged sample can acquire a reader requiring contiguous float planes during playback. Previously the worklet accumulated the entire recording in JavaScript, then allocated and zeroed the same size in WASM before copying the whole recording at once.

The new sample_stream_stage export reserves the final allocation on the first page reply. Each sequential call initializes at most 16,384 frames per channel in that allocation. The reader then writes only the current page, refreshing its view after memory growth. A stereo page carries at most 128 KiB. The last call to sample_stream_promote switches resolution from the active cache to the completed storage without another PCM copy. A ten-minute stereo file at 48 kHz avoids a temporary 230,400,000-byte JavaScript buffer.

The storage length records contiguous bytes initialized in the first plane. Each page initializes the corresponding range of the second plane at a distance of one plane from the current start of spare capacity. Enforce exact sequential offsets and reserve once before initializing any bytes. Publish the complete length only after both ranges of the last page have been initialized. A partial buffer stays private. The cancellation sentinel is the unsigned maximum page index. Failure releases storage and preserves paging. Older engines use the original one-shot promotion path and older hosts can still request an unstaged allocation.

The full WASM reservation can still grow linear memory on the first page and the stream cache remains live until commit. The implementation bounds initialization and copy work per reply, not the number of messages the browser delivers in a single audio interval.

Verification covers sequential and duplicate page indices, stereo tails, cache resizing, cancellation, failed allocations, dead handles and memory growth between replies. The real engine test binds a Tape region and checks all 65,538 samples of a two-channel file with a one-frame final page. All 355 native engine tests and 44 focused integration tests passed using the rebuilt release engine. The shared Tape fixture is also used by the late-arrival regression.
