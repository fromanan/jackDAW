# Jackdaw browser selection

The local benchmark showed lower startup time and private memory with Chromium Headless Shell, while Helium used less CPU during live audio. Launch Shell directly for new automation sessions. Render offline in the current project so changing the default never transfers an unsaved project between browsers.

Keep the Node, Vitest and Rust unit path independent of browser installation. Use Playwright Core only for integration checks, pin its Shell build, and use disposable Helium for real-time and visible checks. Allow Edge only by explicit selection.

Verify browser selection without starting a browser. Exercise direct worker cleanup, create an untitled project through the UI, and verify the Helium worklet and screenshot. Check the installed relay's process tree and offline WAV output. Reject missing browsers without switching to another executable.
