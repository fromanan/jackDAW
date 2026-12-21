# Disposable Jackdaw browsers

Keep attached sessions intact. For each new background launch, use installed Helium unless the owning relay explicitly selects Edge for compatibility. Give the browser a unique profile and a separate helper that observes relay disconnection. Allow two minutes for startup or reconnection during a reload.

Run the MCP Node tests on Windows. Verify default selection, unknown selection rejection, explicit Edge selection and a local HTTP request from the disposable browser. Disconnect the helper and check for a successful exit and an empty profile root. Preserve existing personal and legacy relay profiles.
