# Jackdaw startup and connection audit

The Studio Vite development server logs requests and TCP connections by default. Set `$env:JACKDAW_VERBOSE = "0"` before launching to limit logging to startup, page loads, browser events, event streams, disconnects, errors and slow responses. Remove that override to restore verbose logging.

## Reviewing a failed boot

On Windows open `%LOCALAPPDATA%\Jackdaw\logs`. Other local systems use `~/Jackdaw/logs`. The Docker supervisor's blue and green servers use separate directories in the persistent volume under `/work/control/logs/blue` and `/work/control/logs/green`. The startup line prints the directory. Set `JACKDAW_LOG_DIR` in the server environment to override it. Give simultaneous servers separate directories.

Read `client.log` for browser startup events received by Vite. Match the run UUID and page number to the document request in `server.log`. Both files use US Eastern timestamps. Check `.1` for the previous file through `.4` for the oldest retained backup. Each channel rotates independently before an append batch would exceed 5 MiB. Restarts retain the existing files. On disk errors the console warns and Studio continues. An abrupt process exit can lose queued records.

These files contain structured diagnostics. Raw browser exceptions and Vite error text stay in their respective consoles. A failure before Vite configures the plugin requires the launcher's output. For Docker also check the supervisor logs.

## Environments

Studio BuildInfo supports development and production. The normal local and Docker dev commands use Vite development. Bundled preview uses a production build. CI can deploy a release build to dev or main. There is no separate staging or QA runtime profile. Deployment targets do not enable the development logging plugin.

## Reading a failure

Match the browser page number to the server document request in the same server process. Times prefixed with + are milliseconds from navigation. Page 0 means Vite transformed HTML outside a request. Socket numbers are local to the process. Browsers share connections, so a socket cannot uniquely identify a tab.

| Boundary reviewed | Evidence and limits |
| --- | --- |
| run-server, Docker supervisor and release proxy | Existing install, build, promotion and upstream error logs. A refusal or proxy 503 before Vite cannot produce a browser report from the new page. Check the launcher or container first. |
| Vite server and middleware | Listening and close, request status and duration, disconnects, responses over three seconds. Verbose mode adds socket lifecycle, byte totals and request starts. Source module paths omit queries. Other paths use categories. Existing Vite exception stacks remain available. |
| index.html and main.ts | The warning follows either a module load error (script) or a rejected boot (exception then failed). Start without module suggests checking imports, exceptions and stalled downloads. Slow marks 15 seconds. Check the browser console for the original exception. |
| Isolation, workers, audio and WASM | Missing isolation has its own event. Boot rejections and failed HTTP requests cover downstream initialization. No audio data, project state or per-frame logging. |
| Reload recovery, DevReload and DevEvents | Offline marks the recovery signal, left marks navigation before completion. Verbose revision requests show probes and polling. Event stream starts and disconnects expose reconnects. A normal tab close can also disconnect a stream. Existing upgrade rejection stays unchanged. |
| Bundled preview, cached offline builds and production | The injected listener and receiver are limited to Vite development. Cached pages and builds without the plugin cannot send these events. Independent native audio and collaboration connections are outside the Studio startup transport. |

## Acceptance

Run the Studio Vitest suite. The integration test serves real HTML on loopback, executes the injected listener with a simulated module error, checks both log files, and rejects cross-site and malformed events. The rotation test reopens both writers repeatedly and checks archive contents and retention. For manual diagnosis, enable Preserve log, reload once and look for start, module and ready. Block the main module in browser developer tools and reload to see script. Remove the block after testing.

Reports are best effort and deduplicated per event per page. The receiver accepts only fixed event and error names and numeric fields. Browser messages, stacks, URLs and credentials are excluded from reports. A stopped server cannot receive a beacon. Browser output remains useful in that case.
