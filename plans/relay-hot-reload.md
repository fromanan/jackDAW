# Development relay restart

Use `node scripts/mcp/dev.mjs` as the development MCP stdio command. The package development script runs the same supervisor. The normal packaged relay entry stays unchanged.

The supervisor watches relay.mjs, waits for outstanding requests, pauses stdin and closes the child cleanly. It repeats only initialization and announces a tool list change. Studio reconnects using its existing WebSocket retry. No project operations are replayed.

Run `node --test scripts/mcp/dev.test.mjs scripts/mcp/relay.test.mjs`. Check that the same stdio stream accepts a ping after replacement and that competing relay clients reconnect.
