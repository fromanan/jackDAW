# Audio dropout diagnosis and recovery

## Design

- Keep the transport and worklet available after a protective pause. Treat an unusable processor or a divergent engine graph as a fatal error and offer a page refresh.
- Correlate output underrun counters with worklet load, browser timing, output routing and project delay compensation. Keep DSP profiling opt-in because its high-resolution clock uses a busy worker.
- Include the full render callback in DSP timing. Keep recoverable plug-in sample reports separate from fatal processor errors and limit worklet-to-page warning traffic.

## Acceptance

- Verify that new underruns and render deadline misses produce actionable diagnostics while keeping browser counters distinct from engine measurements.
- Reproduce a protective pause, then scrub and press Play in the same session. Trigger a deliberate fatal worklet failure in a disposable session and check the refresh prompt.
- Compare an empty project and the affected project on the same output. Record the browser base and device latencies, project compensation, underrun duration and DSP load when available. Compare a direct physical output with any virtual route if the affected session uses one.
- Verify that a reported non-finite plug-in sample does not trigger the fatal dialog, while a rejected engine graph transaction does.
