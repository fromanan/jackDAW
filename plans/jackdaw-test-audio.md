# Jackdaw test audio

Use Chromium's fake output stream and synthetic capture devices in disposable browsers.
Mute playback as a second safeguard. Keep the analyser before the silent gain so the
audio test still checks samples and clock progress. Leave attached Studio sessions alone.

The macOS capture audit measures actual loopback timing. Require BlackHole 2ch as
the default output before launch to cover startup and routing fallback. Keep that
route in place throughout the audit.

Run the relay tests and Studio audio probe. Check that the probe sees a tone for
six seconds and that the browser uses the isolation switches. On macOS, verify
that a physical default output stops the audit before either browser starts.
