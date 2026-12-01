# Restore the timeline while audio starts

Run worker startup, app loading, and audio module loading concurrently. Restore the saved project when storage is ready, then attach the worklet to the active profile when audio modules finish. Attach engine subscriptions to each active worklet and keep transport locked until the worklet acknowledges readiness.

Keep the timeline available if audio initialization fails. Discard delayed work if the project closed or changed while modules were loading.

## Acceptance

- Alternate baseline and candidate reloads of Hummies on a warmed Vite server in clean Edge. Measure the first editable timeline frame and playback readiness independently against the 1.2-second goal.
- Delay audio initialization for a candidate reload and verify the timeline appears before the worklet reports ready.
- Check that playback advances after the handshake and that the timeline can add and undo a track.
