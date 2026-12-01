# Load workspace panels when shown

Keep the default project Timeline and Devices panels synchronous. Load the dashboard, secondary workspace panels, and editors when the workspace first mounts them. While a panel loads, render its status in the existing container. Tie loading and rendering to that mount's lifecycle so closing, rebinding, or moving a panel cannot install a stale component. Keep retry available after a load failure.

## Acceptance

- Reload Hummies using alternating eager and lazy panel sources served by one warmed Vite instance, with one fresh extension-free Edge profile.
- Measure the first frame with the timeline editing surface attached and the time when the worklet has acknowledged readiness and transport is mounted. Confirm playback by observing the running engine advance.
- Open, close, and reopen the Browser while its module is loading. The latest mount should render, and collapsing it again should clear its content.
- Run the Studio type-check and tests.
