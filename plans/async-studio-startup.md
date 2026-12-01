# Defer optional Studio startup work

Mount the workspace after browser checks, audio engine initialization, and project recovery. Embed the build ID and timestamp in the running client so the server metadata request can run after mount.

Load the agent connection, storage maintenance, and build monitoring in the background. Opening the agent dialog before background loading finishes shares the in-flight connection promise. Loading the agent module does not open a socket. Load Neural Demux from its dashboard, menu, and Spotlight actions.

## Acceptance

- Delay or block `/build-info.json` and verify the workspace opens and audio plays.
- Delay the agent chunk and verify the workspace opens. Use Connect Agent while the chunk is loading, then connect and disconnect from both the menu and footer.
- Verify the published build mismatch dialog, Firefox persistence prompt, storage warning, and development reload still work.
- Open Neural Demux from the dashboard, menu, and Spotlight and verify that the file picker opens after approval.
