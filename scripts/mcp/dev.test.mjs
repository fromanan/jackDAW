import {test} from "node:test"
import assert from "node:assert/strict"
import {fork} from "node:child_process"
import {createInterface} from "node:readline"
import {once} from "node:events"
import {createServer} from "node:net"

test("development relay keeps stdio initialized across a restart", {timeout: 15000}, async context => {
    const reserve = createServer().listen(0, "127.0.0.1")
    await once(reserve, "listening")
    const port = String(reserve.address().port)
    reserve.close()
    const relay = fork(new URL("./dev.mjs", import.meta.url), [], {
        silent: true, windowsHide: true, env: {...process.env, OPENDAW_MCP_PORT: port}
    })
    context.after(() => relay.stdin.end())
    const lines = createInterface({input: relay.stdout})[Symbol.asyncIterator]()
    const read = async () => JSON.parse((await lines.next()).value)
    const send = (id, method) => relay.stdin.write(JSON.stringify({
        jsonrpc: "2.0", id, method, params: {protocolVersion: "2025-03-26"}
    }) + "\n")
    send(1, "initialize")
    assert.equal((await read()).id, 1)
    relay.send("reload")
    assert.equal((await read()).method, "notifications/tools/list_changed")
    send(2, "ping")
    assert.deepEqual(await read(), {jsonrpc: "2.0", id: 2, result: {}})
})
