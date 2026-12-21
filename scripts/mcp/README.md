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

Call `open_studio` when disconnected. The relay reuses any attached Studio. Otherwise it waits up to ten minutes for the local development build on port 8082 and launches Helium with a fresh temporary profile. The default relay port is required. A single-use launch ticket expires after two minutes. No sign-in or desktop control is needed. The relay does not start Docker.

For an explicit Edge compatibility run only, set `OPENDAW_TEST_BROWSER=edge` on the owning relay process. Missing Helium never triggers an Edge fallback. Save work before ending the relay. The browser helper removes its profile after browser exit and stops the browser on relay exit or after two minutes without a Studio connection.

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

Use open_studio if disconnected, begin_task, list_projects, then open_project with the exact name and an id if ambiguous. Verify the returned project before editing. Call save_project with that id before end_task. Check pendingBrowserSync until the original browser next starts Studio. Reload an already open source tab only after saving local work. On conflict preserve both versions and compare them before editing again. Only project structure and metadata travel with the snapshot. Browser-local audio and plugins may be unavailable.
