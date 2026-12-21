# Native project output host

Start jackdaw-native-audio.exe serve from the release build described in windows-audio-backend.md. Use the asio feature to include ASIO. The host runs until terminated. Only one local Studio session can own it at a time. The browser origin check covers local HTTP Studio on port 8082. Local programs on this computer are trusted. No microphone or system device changes are needed.

The host lists matching outputs and opens a selected stereo device. It validates each 128-frame planar float block on the socket thread. A bounded queue separates network timing from the device callback. After starvation it outputs silence until the queue reaches its start threshold again. The threshold is at least 16 ms, even for an 8 ms driver request.

Run cargo test --release --features asio for origin rejection and gap recovery. Test with an existing Studio project. Verify the selected device, increasing non-silent block count, and clean disconnection. Compare counter deltas after warm-up. Queue time starts at host receipt and ends at consumption. Measuring physical latency requires an independent loopback.
