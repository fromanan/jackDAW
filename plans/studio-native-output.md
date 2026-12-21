# Studio native project output

Run the native host in serve mode (see native-output-host.md) before opening the Audio Backend menu in local Studio. Stop transport, select WASAPI or ASIO, then choose a device matching the current Studio rate. ASIO requires a registered driver and a build with the asio feature. Browser Audio is the default for each page load. Stop the host when finished.

Existing projects and plugins render in the browser. The master worklet feeds a shared ring and a worker sends the stereo result to Rust. The tap emits silence to the browser destination so the audio clock keeps running. Recording, previews and browser plugin hosting stay in Studio. The browser and output device can run at different clock speeds. Queue underflows and dropped blocks remain possible. This route is experimental.

Open vapo-chords.od at 48 kHz. Check for increasing non-silent blocks in Output details during playback, compare underruns, driver errors and dropped blocks over a fixed interval, then stop and restore Browser Audio. Repeat at 8, 20 and 40 ms. Confirm a missing driver returns to Browser Audio. The driver estimate uses CPAL timestamps when available. Neither that estimate nor time in the host queue measures end-to-end sound delay.
