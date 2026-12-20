# Local MCP discovery and shared access

Codex can cache the initial tool list. Advertise the five Studio tools and scripting rules immediately. The first relay serves Studio. Other local clients authenticate with a per-listener secret under the current profile and forward individual calls. A waiting relay retries binding every two seconds. No call is replayed after a lost connection.

Run node --test scripts/mcp/relay.test.mjs for cold discovery, two clients, disconnect and reconnect. A separate fresh Codex app-server probe used an ephemeral thread and the scripting fixture on an isolated port. Its adapter mapped three fixed commands to project operations. It observed an empty region, added pitch 63, reopened the graph after socket replacement, removed the note and verified an empty region. Browser execution and page reload remain unverified.

Keep the startup catalog aligned with AgentTexts. Only one client should edit at a time. The relay shares one Studio and provides no project lock.

## Opt-in development refresh

Expose agent_status and refresh_studio in the cold catalog and after Studio attaches. The local dialog grants reload consent for this tab and path only. On reload the connection resumes through the existing retry loop. An opted-in development tab uses the existing server revision check, draft recovery and editor cache. Check safety before queuing and immediately before navigation. Remote and ordinary local sessions retain manual refresh.

Acceptance covers a disconnected server probe, two clients, a refused refresh without consent, an opted-in refresh, a changed connection ID and a fresh context read. Also verify Disconnect clears consent, an unavailable server leaves the page open and a busy task blocks refresh.
