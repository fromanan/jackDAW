# Local MCP discovery and shared access

Codex can cache the initial tool list. Advertise the five Studio tools and scripting rules immediately. The first relay serves Studio. Other local clients authenticate with a per-listener secret under the current profile and forward individual calls. A waiting relay retries binding every two seconds. No call is replayed after a lost connection.

Run node --test scripts/mcp/relay.test.mjs for cold discovery, two clients, disconnect and reconnect. A separate fresh Codex app-server probe used an ephemeral thread and the scripting fixture on an isolated port. Its adapter mapped three fixed commands to project operations. It observed an empty region, added pitch 63, reopened the graph after socket replacement, removed the note and verified an empty region. Browser execution and page reload remain unverified.

Keep the startup catalog aligned with AgentTexts. Only one client should edit at a time. The relay shares one Studio and provides no project lock.

## Opt-in development refresh

Expose agent_status and refresh_studio in the cold catalog and after Studio attaches. The local dialog grants reload consent for this tab and path only. On reload the connection resumes through the existing retry loop. An opted-in development tab uses the existing server revision check, draft recovery and editor cache. Check safety before queuing and immediately before navigation. Remote and ordinary local sessions retain manual refresh.

Acceptance covers a disconnected server probe, two clients, a refused refresh without consent, an opted-in refresh, a changed connection ID and a fresh context read. Also verify Disconnect clears consent, an unavailable server leaves the page open and a busy task blocks refresh.

## Recovery during startup

Studio can normalize /create to / before AgentConnection starts. Treat those routes as one workspace during reload, reject other navigation and keep Disconnect authoritative. Install a loopback development service worker only after local opt-in. Failed navigation waits for the revision endpoint. A separate entry script error handler covers a server disappearing after HTML arrives and before Studio boots. No script edit is replayed.

Test with an isolated temporary browser profile, a loopback fault proxy and a separate Codex relay. Start with opt-in once. Create an unsaved instrument and note, issue refresh_studio, interrupt the document request, restore service and verify a new connection ID, the project and the note. Repeat a normal refresh and remove the instrument by identity. Also interrupt the entry module, clear consent, reload and confirm it stays off. Simulate a generation change after downtime without requesting refresh to exercise the automatic update path.

## Closed browser recovery

Use one locally enabled open_studio tool. The listener serializes launches, reuses an attached Studio, waits for the development entry module, and starts an isolated background Edge profile. Validate a short-lived ticket once at the relay before entering the normal opted-in local connection path. Keep normal browser tabs and remote relay settings unchanged.

Acceptance uses a fresh Codex client with no Studio socket. Open, poll for a connection, read the dashboard, and verify a repeated request reuses it. Close only the empty test instance. Confirm disconnection, issue two launch requests, verify one new browser and a new connection ID, and read the empty dashboard again. Check a disabled launch and peer forwarding with node --test scripts/mcp/relay.test.mjs.

### Saved library acceptance

Mirror saved graphs into an opt-in local Docker volume by UUID. Compare revisions before accepting changes from either side and retain the preceding snapshot. Publish browser saves and reconcile on startup under the project write lock. Keep the dedicated agent profile separate.

Exercise duplicate names and stale saves in tests. For the browser round trip, save a disposable project, close the source browser, open by name from a second profile via Codex, add a MIDI note and save. Restart the source profile and check the note identity, pitch, duration and cleared pending flag. Keep real projects read-only during verification.

### Automation and recovery verification

Extend the local library protocol with source reports, draft delivery, media checksums and optimistic acknowledgement. Keep relay task ownership separate across clients, including when a fresh client forwards through a legacy listener. Bound startup retries and reject worker startup failures so a render can return an error.

The isolated Codex test used two temporary browser profiles with the source closed during edits. It saved three notes, a filter automation lane, a send, effects and a generated sample, then created a second named project. After source restart, verify both delivery flags clear, three media files present, no missing paths, original note pitches and durations, mix settings and nonzero render. Verify the WAV transfer header and last chunk, import a separate tiny WAV and confirm its new region. Reject a stale export after ending the task. Use no real music for the test.

Run node --test scripts/mcp/relay.test.mjs and the Studio AgentLibrary and AgentResume Vitest suites. Verify the installed relay in a fresh registered Codex client. A locally running older listener may keep serving other sessions. A healthy transport alone does not prove a source library was visited or every plugin can run.

### Reload identity

A cold-launch test caught a restored graph that no longer had its agent project ID. Retain the local profile UUID, remote ID, revision and saved graph digest in the opted-in tab session. Restore the association only for the same local UUID. Use the original revision for conflict checks and keep altered graphs dirty. Test a different profile, a fresh session and explicit close. In a disposable browser verify that a note and project ID survive an MCP refresh before discarding that exact unpublished draft.
