# Shared master processing

Build the same engine crate as a WASM dynamic library and native Rust library. The browser owns the AudioWorklet and its subscriptions. Rust owns the master peak and RMS history, both spectra, waveform, stereo metrics, goniometer, K-weighting, true peak and loudness histograms. The meter input is the pre-click analysis bus. Read the current linear memory for each broadcast after calling into the engine.

The analysis mask selects spectrum (1), low band (2), waveform (4), stereo (8), goniometer (16) and loudness (32). Peaks run continuously. Reading 64 resets loudness and 128 clears the peak history. Reload the worklet and engine binary together.

Run the engine and DSP tests, build the release engine using the Studio linker flags, and run both loudness suites against that binary. The suites pass at 44.1 and 48 kHz. The antiphase test checks side energy, spectrum visibility and mono cancellation.

The native entry points share the engine implementation. Device modules still use a WASM function table and 32-bit offsets. A native desktop host needs a compatible module loader and project synchronization before it can replace the browser worklet for arbitrary Studio projects.
