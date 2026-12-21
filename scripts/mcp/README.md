# @opendaw/mcp-relay

Connects an AI agent like Claude Code to the [openDAW](https://opendaw.studio) studio open in your browser. Everything stays on your computer.

## Setup

1. In openDAW, open the openDAW menu, choose Connect Agent..., select Local Relay and copy the command.
2. Run it once in your terminal:

```
claude mcp add -s user opendaw-local -- npx -y @opendaw/mcp-relay
```

3. Click Connect in openDAW, then start a new Claude Code session and ask it to make music.

## How it works

The agent starts this relay. The studio connects to it on `ws://127.0.0.1:8790` and sends the tools, the rules and the scripting API. The agent's calls run as scripts in the open project, all changes of one request are a single undo step.

Set `OPENDAW_MCP_PORT` to use another port.

Without installing anything there is also the openDAW server mode, see Connect Agent in the studio.

## Codex local setup

Register once with `codex mcp add opendaw-local -- node <absolute-path-to-relay.mjs>` after installing the relay and its ws dependency. Keep the installed path stable. After upgrading from a single-client relay, reconnect the owning MCP server once and refresh clients that cached a failed handshake.

In Studio choose Connect Agent, Local Relay, Connect. Keep that tab open in the background. Socket interruptions retry automatically. For unattended updates, choose Connect Local + Auto-Refresh in the Connect Agent dialog. This opts the current tab into reconnecting on reload. Studio treats the dashboard and /create as one workspace. Development Studio can then refresh automatically when the server publishes a shared update. Without that choice, reload requires Connect again. Disconnect ends access. All local clients under your account share the connected project. Check get_context before editing and use one editor at a time. If a reply is lost, inspect the project before retrying.

## Open a background workspace on Windows

The user can opt into on-demand launch by creating an empty file at `%USERPROFILE%\.mythic\opendaw-local\background-enabled`. Remove that file to prevent further launches. It does not close a running session. Only enable it for trusted local MCP clients and a trusted Jackdaw development server.

Call `open_studio` when disconnected. The relay reuses any attached Studio. Otherwise it waits up to ten minutes for the local development build on port 8082 and launches Chromium Headless Shell directly with a fresh temporary profile. The default relay port is required. A single-use launch ticket expires after two minutes. No sign-in or desktop control is needed. The relay does not start Docker.

Background automation and offline mixdowns default to Headless Shell. A mixdown uses the Studio holding the project, so an already connected session keeps its browser. For a fresh real-browser session set `OPENDAW_TEST_BROWSER=helium` on the owning relay. Reserve `OPENDAW_TEST_BROWSER=edge` for explicit compatibility runs. There is no browser fallback. Save work before ending the relay. Ending a task releases the editing lease. The browser helper removes its profile after browser exit and stops the browser on relay exit or after two minutes without a Studio connection.

### Browser setup and test commands

From the repository root run `npm ci --prefix scripts/mcp` and `npm --prefix scripts/mcp run install:shell` on Windows x64. Playwright Core is a development dependency. The relay needs only the installed shell binary and its normal runtime dependencies. Use the default per-user Playwright cache or set the same absolute `PLAYWRIGHT_BROWSERS_PATH` for installation and the relay. Keep the shell revision in browser.mjs aligned with the pinned Playwright version.

| Command from repository root | Coverage |
| --- | --- |
| `npm test` | Node relay tests, workspace tests including Vitest, and Rust tests without launching a browser |
| `npm --prefix scripts/mcp run test:browser` | Direct worker launch against a loopback page and profile cleanup |
| `npm run test:ui` | Playwright with Headless Shell opens Studio and creates a project |
| `npm run test:audio` | Disposable Helium with a muted 48 kHz AudioWorklet probe |
| `npm run test:hot-reload -w @opendaw/app-studio` | Live playback through a Studio reload in disposable Helium on Windows. Set `CHROME_BIN` only for an explicit alternative |
| `npm run test:visual` | Visible disposable Helium captures the editor. Set `JACKDAW_SCREENSHOT` to retain the PNG |
| `npm run test:edge` | Explicit Edge compatibility check |

The four Studio checks require Jackdaw at `http://127.0.0.1:8082/`. Each opens a separate Playwright browser with temporary storage. They leave the shared MCP connection alone.

Poll `agent_status` for connected, waiting, starting, failed or unavailable. After connecting, check `get_context` before acting. A fresh workspace can have no project. This profile does not share a personal browser's library or unsaved changes. Never assume the earlier project has reopened. Open only a user-authorized project. Closing the browser does not cause it to respawn until an agent requests it.

## Background operations

The user-level Codex registration applies across workspaces. Clients share one Studio tab. Each client needs a fresh tool catalog after the upgrade. No desktop automation is required.

1. Call agent_status before starting a task. It reports the loopback development endpoint on port 8082, Studio attachment, connection ID, automation consent, refresh support and outstanding requests. A running server can have no attached tab. A loaded tab can remain connected while the server rebuilds.
2. Use begin_task and get_context to verify the expected project. End with end_task even after an error.
3. To load a new development build, finish the task and call refresh_studio. A queued response only acknowledges scheduling. Wait for agent_status to show a connected tab with a different connection ID. Verify get_context again. Never replay a write after a dropped reply.
4. Playback, recording, active tasks, transactions and unsaved sample edits prevent automatic refresh. The existing development draft and editor cache must succeed. Disconnect revokes automatic reconnection for that tab. A later open_studio request can launch a separate workspace when enabled.

The relay retries listener ownership and Studio retries socket loss. No refresh call can open a closed browser or restart Docker.

On localhost and 127.0.0.1, opted-in development tabs install a network-only recovery worker. It does not cache music, scripts or app responses. During a rebuild a failed workspace reload can wait for the development revision endpoint and reload again. The same tab can retry a failed entry module before the workspace appears. Keep the original tab open. Browser first visits, hard reloads bypassing service workers, disabled site storage and a conflicting root worker cannot rely on this fallback. If a tab was already on a browser error page before the fix was installed, reload it once after the server returns.

### Saved projects in local development

After the owner authorizes the whole local library, enable it with `docker exec jackdaw-jackdaw-1 touch /work/control/agent-library-enabled`. Load Studio once in the browser profile and origin holding the library. Each source browser using this enabled server can publish saved projects and read the shared collection. Keep the server local. Removing the marker disables access and leaves the volume intact.

Use open_studio if disconnected, begin_task, list_projects, then open_project with the exact name and an id if ambiguous. Verify the returned project before editing. Call save_project with that id before end_task. Check pendingBrowserSync until the original browser next starts Studio. Reload an already open source tab only after saving local work. On conflict preserve both versions and compare them before editing again. The snapshot includes referenced local sample data, peaks, metadata, soundfonts and local WebCLAP archives when available. Check missing files before rendering.

### Background operation

Use a fresh Codex client after a catalog change. The registered command must point to the installed relay with its ws dependency. A prompt cannot add missing tools to an already cached client. No Windows UI bridge is required for the following workflow.

1. Call ensure_studio. Check agent_status for ready, connectionId, pending, the Studio server phase, last build exit and libraryEnabled. A working previous build may serve during a failed update. A cold launch waits for the existing server. It does not restart Docker or change credentials.
2. Use begin_task and library_status. Sources are identified by browser-generated UUID and origin. Their totals reflect the last startup scan. Projects shows current names, revision IDs, file counts, missing paths and pending status. Select a known destination explicitly. An unvisited browser profile cannot be scanned remotely.
3. Use open_project with an exact name and optional ID or create_project from the empty dashboard. Use get_context and get_api before run_script. Use await openDAW.getProject() for the existing project and project.openInStudio() to apply edits. Inspect changes with another read.
4. import_wav takes base64 WAV bytes up to 16 MiB and inserts a Tape region. render_mixdown returns a 44.1 or 48 kHz WAV handle up to 48 MiB. Read successive read_export chunks starting at byte offset 0, decode each separately and verify the total byte count. Handles expire after ten minutes, a new render or end_task. Save any exported bytes at the destination approved by the user.
5. Commit with save_project using the returned project ID. Only a new draft takes a library ID. Confirm the revision through list_projects. close_project refuses dirty saved projects. discardDraft applies only to unpublished drafts. End with end_task. The source profile reconciles on next Studio startup. No agent may overwrite changed browser files or resolve conflicts by blindly retrying.
6. If a call loses its connection, inspect agent_status, get_context and library_status before continuing. A reloaded workspace may require reopening the saved revision by ID. Keep any recovered unsaved work. A timed-out write has an unknown outcome. Never resend it automatically. Current clients identify tasks separately. Older untagged processes share a legacy identity.

Development media uses content-addressed files under the existing local project volume. Individual uploads are limited to 1 GiB. Local WebCLAP archives are restored only in the agent workspace and checked against the referenced ID. The source browser must already have any required plugins installed. This does not copy an entire preset collection, grant plugin licenses or fetch missing third-party services. Snapshots, previous versions and media remain in the volume after disconnect.

### Recovering an editing session

After a refresh, call agent_status and wait for a connected Studio with a new connectionId. Check get_context.agentProject before making changes. It reports the project ID, revision, draft flag and whether edits are pending. A recovered draft remains unpublished until explicitly saved. If the ID is absent, preserve any unsaved workspace and inspect list_projects before reopening a saved revision. A newly launched browser has a new session. Do not rely on a closed disposable browser to retain an unpublished draft.
