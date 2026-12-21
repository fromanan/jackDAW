# Jackdaw startup and connection audit

Local and stage log requests, TCP connections and browser boot events by default. Prod keeps basic server diagnostics, including errors, disconnects, page loads and slow responses. It omits the browser boot reporter by default.

## Profiles

| JACKDAW_PROFILE | Case-insensitive aliases | Default verbose logging |
| --- | --- | --- |
| local | development | On |
| stage | staging, QA | On |
| prod | release, production | Off |

Set the profile in the server or build process environment. For example, in PowerShell run `$env:JACKDAW_PROFILE = "qa"` followed by `.\run-server.bat`. Use `JACKDAW_VERBOSE=0` or `JACKDAW_VERBOSE=1` to override the profile. Use `Remove-Item Env:JACKDAW_PROFILE` and remove any verbose override to return to automatic selection. Use the environment variable for local because Vite reserves the mode name local.

Ordinary development and Docker dev servers default to local. Release builds and preview default to prod. For CI release builds the existing dev deployment destination selects stage and main selects prod. An explicit profile wins. Vite mode aliases also work, such as `--mode qa`. Build and preview with the same settings because the page includes its diagnostics at build time. Turbo includes profile and verbosity in the Studio build cache key.

The page exposes its canonical profile in the jackdaw-profile meta tag. The server logs the profile on startup and in each file record. Profiles only control diagnostics. They leave deployment routes, authentication, local automation and the existing development/production BuildInfo values alone.

## Reviewing a failed boot

Docker keeps full verbose GET request logs on disk. It skips duplicate console output for ordinary assets while retaining document, event stream, slow and error summaries. A 504 can now include Vite's fixed reason for stale optimized dependencies, processing failures or a server going away. Look for bursts immediately before a script failure and check both slots if a release changed.

Local offline snapshots use the local profile unless explicitly overridden. The Vite logger runs before the snapshot middleware so network document requests receive a Server-Timing ID. A fully cached offline navigation without that header has no matching server request. See the [startup investigation](jackdaw-startup-recovery.md) for the baseline and recovery rules.

On Windows open `%LOCALAPPDATA%\Jackdaw\logs`. Other local systems use `~/Jackdaw/logs`. The Docker supervisor's blue and green servers use separate directories in the persistent volume under `/work/control/logs/blue` and `/work/control/logs/green`. The startup line prints the directory. Set `JACKDAW_LOG_DIR` in the server environment to override it. Give simultaneous servers separate directories.

Read `client.log` for browser startup events received by Vite. Match the run UUID and page number to the document request in `server.log`. Both files use US Eastern timestamps. Check `.1` for the previous file through `.4` for the oldest retained backup. Each channel rotates independently before an append batch would exceed 5 MiB. Restarts retain the existing files. On disk errors the console warns and Studio continues. An abrupt process exit can lose queued records.

These files contain structured diagnostics. Raw browser exceptions and Vite error text stay in their respective consoles. A failure before Vite configures the plugin requires the launcher's output. For Docker also check the supervisor logs.

## Reading a failure

Match the browser page number to the server document request in the same server process. Times prefixed with + are milliseconds from navigation. Page 0 means Vite transformed HTML outside a request. Socket numbers are local to the process. Browsers share connections, so a socket cannot uniquely identify a tab.

| Boundary reviewed | Evidence and limits |
| --- | --- |
| run-server, Docker supervisor and release proxy | Existing install, build, promotion and upstream error logs. A refusal or proxy 503 before Vite cannot produce a browser report from the new page. Check the launcher or container first. |
| Vite server and middleware | Listening and close, request status and duration, disconnects, responses over three seconds. Verbose mode adds socket lifecycle, byte totals and request starts. Source module paths omit queries. Other paths use categories. Existing Vite exception stacks remain available. |
| index.html and main.ts | The warning follows either a module load error (script) or a rejected boot (exception then failed). Start without module suggests checking imports, exceptions and stalled downloads. Slow marks 15 seconds. Check the browser console for the original exception. |
| Isolation, workers, audio and WASM | Missing isolation has its own event. Boot rejections and failed HTTP requests cover downstream initialization. No audio data, project state or per-frame logging. |
| Reload recovery, DevReload and DevEvents | Offline marks the recovery signal, left marks navigation before completion. Verbose revision requests show probes and polling. Event stream starts and disconnects expose reconnects. A normal tab close can also disconnect a stream. Existing upgrade rejection stays unchanged. |
| Preview and static builds | Vite preview advertises a request ID using Server-Timing. Verbose pages on static hosts without the receiver log to the browser console only. An offline page cannot deliver events to an unreachable server. |

## Acceptance

Run the Studio Vitest suite. The integration test serves real HTML on loopback, executes the injected listener with a simulated module error, checks both log files, and rejects cross-site and malformed events. The rotation test reopens both writers repeatedly and checks archive contents and retention. For manual diagnosis, enable Preserve log, reload once and look for start, module and ready. Block the main module in browser developer tools and reload to see script. Remove the block after testing.

Reports are best effort and deduplicated per event per page. The receiver accepts only fixed event and error names and numeric fields. Browser messages, stacks, URLs and credentials are excluded from reports. A stopped server cannot receive a beacon. Browser output remains useful in that case.
