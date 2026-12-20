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

In Studio choose Connect Agent, Local Relay, Connect. Keep that tab open in the background. Socket interruptions retry automatically. A page reload requires Connect again. Disconnect ends access. All local clients under your account share the connected project. Check get_context before editing and use one editor at a time. If a reply is lost, inspect the project before retrying.
