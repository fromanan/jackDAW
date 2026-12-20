# Local MCP discovery and shared access

Codex can cache the initial tool list. Advertise the five Studio tools and scripting rules immediately. The first relay serves Studio. Other local clients authenticate with a per-listener secret under the current profile and forward individual calls. A waiting relay retries binding every two seconds. No call is replayed after a lost connection.

Run node --test scripts/mcp/relay.test.mjs for cold discovery, two clients, disconnect and reconnect. A separate fresh Codex app-server probe used an ephemeral thread and the scripting fixture on an isolated port. Its adapter mapped three fixed commands to project operations. It observed an empty region, added pitch 63, reopened the graph after socket replacement, removed the note and verified an empty region. Browser execution and page reload remain unverified.

Keep the startup catalog aligned with AgentTexts. Only one client should edit at a time. The relay shares one Studio and provides no project lock.
