# Jackdaw startup investigation

The first sample from both Docker log directories on December 20, 2026 contained 22 completed starts with a module timestamp. Median time to ready was 19.26 seconds. Fourteen exceeded 15 seconds. The median fraction of each boot before the module event was 89%. This includes navigation, downloads, dependency evaluation and early initialization. The median interval from module to ready was 2.19 seconds.

All three recorded failures were module script errors. Two coincided to the second with HTTP 504 responses for JavaScript. Page 2808 started on green and a script failure with that page number appeared on blue around 61 seconds later. The timing is consistent with a handoff, but request numbers are process-local and the original logs lack the 504 reason. This does not establish a single root cause. Incomplete and abandoned starts were excluded from the timing sample.

## Recovery and scheduling

Keep snapshot recovery available during boot. Delay the background update until after ready, with a load-based fallback for clients without diagnostics. Start preparing a recovery snapshot immediately after failure if no navigation is underway. For ordinary local Studio routes prefer the cached snapshot. If a same-origin JavaScript 504 was observed during a failed boot, allow one fresh navigation per tab in two minutes. Require the preloader to still be present. Explicit dev URLs retain their existing behavior.

Run StartupRecovery and OfflineStudio tests. Check that the updater starts once, a second failed navigation cannot loop, a cached snapshot wins, and neither a 404 nor a failure after startup reloads a project.
