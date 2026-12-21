# Studio native project playback

Build and run the host as described in native-output-host.md. Open a project at the device rate, stop playback and select Audio Backend, WASAPI or ASIO, then the matching output. ASIO requires a registered driver. Select Browser Audio to release the host. Nothing changes the Windows default device.

Studio sends one project snapshot. The Windows host runs the graph, transport and supported stock plugins in the device callback. Studio suspends browser DSP and polls transport and timing. Polls do not drive rendering. The browser retains its project for fallback. Recording, project edits and engine replacement return to Browser Audio. Reconnect after editing. Sample-backed projects, JS devices, NAM and WebCLAP require Browser Audio. Use Browser Audio for live inputs, clip launching and monitoring. Browser automation, project updates and third-party plugin hosting are not mirrored during native playback.

Run the native-project Vitest case to rebuild vapo-chords.od from a single snapshot. With serve --mute, check that the HyperX picker opens, playhead and non-silent counts advance, stop rewinds and Browser Audio can be restored. Check that the socket carries one binary snapshot, transport commands and polling only. The footer uses N/A for unavailable hardware dropout counters. Output details shows timing proxies.
