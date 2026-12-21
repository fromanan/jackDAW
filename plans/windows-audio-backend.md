# Windows audio backend

The standalone Cargo workspace in `crates/native-audio` keeps Windows driver dependencies out of every browser build. The library opens an explicitly named device through CPAL. It refuses ambiguous names, unsupported formats and mismatched sample rates. The stream adapter preserves leftover samples across callbacks, silences extra channels and converts finite stereo samples into the target format.

Use `start_engine` with a pre-render control callback and a post-render output callback. Engine state belongs to the stream thread. The first callback initializes it, so allow a warm-up period. Use the lower-level `start` for a separate prepared renderer. The included executable exercises the engine with synthetic load. It does not connect to an open browser project. A production desktop host still needs device-module hosting, project synchronization, inputs and a transport connection to the Studio interface.

## Build and verify

Run from `crates/native-audio` in an x64 MSVC developer shell.

```powershell
cargo test --release --locked
cargo run --release --locked -- wasapi
cargo run --release --locked -- wasapi "Headphones"
```

Use the exact output name from the inventory. The optional ASIO feature needs the Steinberg ASIO SDK, Windows SDK and libclang compatible with the installed MSVC headers. Set CPAL_ASIO_DIR to the SDK root and LIBCLANG_PATH to the folder containing libclang.dll. With the current SDK include its root for C++ and bindgen.

```powershell
$env:CXXFLAGS = "-I`"$env:CPAL_ASIO_DIR`""
$env:BINDGEN_EXTRA_CLANG_ARGS = $env:CXXFLAGS
cargo test --release --locked --features asio
cargo run --release --locked --features asio -- asio
```

The ASIO build and inventory ran with LLVM 20 and Windows SDK 10.0.26100.0. No ASIO output was registered. No driver was installed.

## HyperX Cloud III measurements

Use 48 kHz and the physical endpoint, warm up for three seconds, then request 8, 20 and 40 ms separately. The native test runs 64 oscillators, two filter stages per voice, an empty playing engine and all master meters for about 16 seconds per setting. Attenuation is applied after metering. The Helium test uses the same voice count with Web Audio filters, 16 monitoring copies and the Rust WASM analysis bus. Each browser run sampled 60 times at 250 ms intervals. These are synthetic workloads with different filters and clocks.

| Request | Helium output median | Browser underruns | Frames per WASAPI callback | Mean / worst render time (ms) | Budget misses |
| --- | --- | --- | --- | --- | --- |
| 8 ms | 42 ms | 0 | 480 | 0.595 / 0.789 | 0 |
| 20 ms | 52 ms | 0 | 480 | 0.604 / 0.952 | 0 |
| 40 ms | 72 ms | 0 | 480 | 0.600 / 0.898 | 0 |

CPAL estimates playback from the frames available to write. A 480-frame callback represents 10 ms at 48 kHz. A long interval is more than 1.5 times the previous callback duration. One earlier 40 ms run had one long interval. No stream errors were reported. Neither callback timing nor the browser estimate measures physical round-trip latency. Validate with hardware loopback and the same production project before making a latency claim.
