# Native project output host

Build Studio core-wasm first. Build crates/native-audio in release mode using the Windows toolchain described in windows-audio-backend.md. To package the trusted engine, stock devices and composite metadata, run the following from the repository root, adjusting the target directory for CARGO_TARGET_DIR.

    node crates/native-audio/pack.mjs crates/native-audio/target/release/modules
    crates/native-audio/target/release/jackdaw-native-audio.exe serve

Keep modules next to the executable. Repack after changing the engine or device ABI. Use serve --mute for control tests. The host accepts one local Studio connection on loopback port 8792. It checks the browser origin and exact path. Local programs are trusted. Stop the host after use.

Protocol v2 accepts a driver selection, device options and one bounded SyncSource snapshot. No executable modules or audio samples arrive over the socket. The host compiles the Rust-built Wasm modules with Wasmtime, links the selected plugins, binds the graph and warms it before starting CPAL. The callback consumes a bounded queue of transport commands and renders 128-frame blocks directly. The network thread reads counters independently of playback. A render trap silences output and ends the session.

Run cargo test --release --locked --features asio. To benchmark a serialized initial NativeProject snapshot, append its file path after the backend and exact device name in the diagnostic CLI. For each buffer request allow three seconds of warm-up followed by 22 seconds of measurement. Require non-silent blocks, an advancing transport and no render traps. Report callback deadlines, intervals above 1.5 periods and errors separately. CPAL playback timestamps are estimates. Physical latency needs loopback.

With the 46-box vapo-chords.od graph on the HyperX at 48 kHz, 8/20/40 ms requests all delivered 480-frame callbacks. Mean render times were 0.471/0.474/0.476 ms. None of the three runs reported missed deadlines, long intervals or stream errors. Builds and other workstation activity varied across runs.
