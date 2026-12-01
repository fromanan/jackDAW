# Studio startup and reload

The initial HTML draws a lightweight studio skeleton before the JavaScript module graph runs. The skeleton stays visible until the real app mounts, including while project recovery is active. Startup failure paths remove it before showing an error.

Build metadata loads alongside the audio engine and storage workers. Fonts load in the background, and the WebCLAP catalog loads on demand. Project recovery still finishes before the workspace accepts input.

## Acceptance

- Load the dashboard and reload a saved project with network throttling. Check that the skeleton renders immediately and gives way to the correct workspace.
- Reload a project with a missing asset. Check that the recovery dialog can be used while the skeleton is visible and that the project opens afterward.
- Block the build-info request. Check that the startup error appears and clears the skeleton.
- Compare startup timings on cold and warm loads using the same browser profile and project. Use an extension-free profile to isolate extension messaging warnings.
