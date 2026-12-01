# Studio startup loading

Vite warms the main startup modules in development and generates native
module preload hints for production chunks. Studio discovers its fonts from
HTML and registers them by URL so the browser can reuse the preload requests.

Boot checks browser features before starting the worker and audio engine.
Worker initialization, both audio worklets, WASM compilation, and font loading
can overlap. Studio still waits for these operations before constructing its
services. WASM binaries served with the standard MIME type compile while
downloading.

Apache sends long-lived cache headers for explicitly versioned release asset
URLs. The build-info request bypasses the cache so the running app can detect
new releases.

## Acceptance

- Build Studio and check that the HTML contains module and font preload links.
- On desktop, open Studio with a cold browser cache. Check that the worker,
  worklet, and WASM requests overlap, and that each font is transferred once.
- On the deployed release, open Studio again with the browser cache enabled.
  Check that versioned assets are reused and that build-info stays fresh.
- Edit Studio source in development and confirm that the next load picks up
  the change. Confirm that the mobile landing page and contest page still open.
