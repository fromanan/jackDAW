# Studio and panel startup

Show a compact audio meter during boot. Keep the shared service recovery gate, then load visible panels independently and yield before constructing each view. A slow import can finish after the warning. Disposing a panel cancels its warning and prevents stale rendering.

Acceptance checks

- Hold the entry module for 15 seconds and verify Refresh page reloads the current URL. Fail the module and check for immediate recovery guidance.
- Delay Timeline and verify other panels remain usable. Switch layouts before resolution and check that the old view stays gone.
- Fail a panel import, retry locally, and confirm the warning disappears on success. Check reduced motion with the meter stationary.
