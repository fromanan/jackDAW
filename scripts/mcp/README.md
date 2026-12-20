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

In Studio choose Connect Agent, Local Relay, Connect. Keep that tab open in the background. Socket interruptions retry automatically. For unattended updates, choose Connect Local + Auto-Refresh in the Connect Agent dialog. This opts the current tab and path into reconnecting on reload. Development Studio can then refresh automatically when the server publishes a shared update. Without that choice, reload requires Connect again. Disconnect ends access. All local clients under your account share the connected project. Check get_context before editing and use one editor at a time. If a reply is lost, inspect the project before retrying.

## Background operations

The user-level Codex registration applies across workspaces. Clients share one Studio tab. Each client needs a fresh tool catalog after the upgrade. No desktop automation is required.

1. Call agent_status before starting a task. It reports the loopback development endpoint on port 8082, Studio attachment, connection ID, automation consent, refresh support and outstanding requests. A running server can have no attached tab. A loaded tab can remain connected while the server rebuilds.
2. Use begin_task and get_context to verify the expected project. End with end_task even after an error.
3. To load a new development build, finish the task and call refresh_studio. A queued response only acknowledges scheduling. Wait for agent_status to show a connected tab with a different connection ID. Verify get_context again. Never replay a write after a dropped reply.
4. Playback, recording, active tasks, transactions and unsaved sample edits prevent automatic refresh. The existing development draft and editor cache must succeed. A closed tab, initial consent, or a different path requires opening and connecting the desired Studio again. Disconnect revokes automatic access.

The relay retries listener ownership and Studio retries socket loss. No refresh call can open a closed browser or restart Docker.
