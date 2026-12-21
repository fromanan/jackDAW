import {test} from "node:test"
import assert from "node:assert/strict"
import {spawn} from "node:child_process"
import {once} from "node:events"
import {createInterface} from "node:readline"
import {createServer} from "node:net"
import WebSocket from "ws"

test("cold discovery, competing clients and Studio reconnect", {timeout: 90000}, async context => {
    const reserve = createServer().listen(0, "127.0.0.1")
    await once(reserve, "listening")
    const port = String(reserve.address().port)
    reserve.close()
    const start = () => {
        const child = spawn(process.execPath, ["relay.mjs"], {
            cwd: new URL(".", import.meta.url), windowsHide: true,
            env: {...process.env, OPENDAW_MCP_PORT: port}
        })
        context.signal.addEventListener("abort", () => child.kill(), {once: true})
        context.after(() => child.stdin.end())
        const lines = createInterface({input: child.stdout})[Symbol.asyncIterator]()
        return async (method, params = {}) => {
            child.stdin.write(JSON.stringify({id: 1, method, params}) + "\n")
            const response = JSON.parse((await lines.next()).value)
            assert.equal(response.id, 1)
            return response.result
        }
    }
    const primary = start()
    const catalog = (await primary("tools/list")).tools
    assert.deepEqual(catalog.map(tool => tool.name), ["get_api", "run_script", "begin_task", "end_task", "get_context",
        "render_mixdown", "read_export", "import_wav", "library_status", "create_project", "close_project", "list_projects", "open_project", "save_project",
        "ensure_studio", "open_studio", "agent_status", "refresh_studio"])
    const secondary = start()
    assert.equal((await secondary("tools/call", {name: "import_wav", arguments: {name: "test", base64: "AA=="}})).isError, true)
    assert.equal((await secondary("tools/call", {name: "read_export", arguments: {id: "wrong", offset: 0}})).isError, true)
    const read = client => client("tools/call", {name: "get_context"})
    assert.match((await read(secondary)).content[0].text, /No Studio/)
    const status = async () => JSON.parse((await secondary("tools/call", {name: "agent_status"})).content[0].text)
    const refresh = () => secondary("tools/call", {name: "refresh_studio"})
    assert.equal((await status()).connected, false)
    assert.match((await refresh()).content[0].text, /agent_status/)
    const connect = async (automation = false) => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}`)
        context.after(() => socket.terminate())
        await once(socket, "open")
        socket.send(JSON.stringify({type: "agent", tools: catalog.slice(0, 5), automation, refresh: true}))
        socket.on("message", data => {
            const {id, name} = JSON.parse(String(data))
            socket.send(JSON.stringify({type: "tool-result", id, text: name}))
        })
        socket.ping()
        await once(socket, "pong")
        return socket
    }
    const open = () => secondary("tools/call", {name: "open_studio"})
    assert.equal((await open()).isError, true)
    const invalid = new WebSocket(`ws://127.0.0.1:${port}/launch`, {origin: "http://127.0.0.1:8082"})
    const replies = []
    invalid.on("message", data => replies.push(String(data)))
    await once(invalid, "open")
    invalid.send("unrequested")
    await once(invalid, "close")
    assert.deepEqual(replies, [])
    assert.equal((await status()).connected, false)
    const first = await connect()
    assert.match((await open()).content[0].text, /Already connected/)
    assert.equal((await read(secondary)).content[0].text, "get_context")
    assert.match((await read(primary)).content[0].text, /Another MCP client/)
    assert.equal((await status()).taskActive, true)
    assert.equal((await secondary("tools/call", {name: "end_task"})).content[0].text, "end_task")
    assert.equal((await read(primary)).content[0].text, "get_context")
    assert.equal((await primary("tools/call", {name: "end_task"})).content[0].text, "end_task")
    const before = await status()
    assert.equal(before.connected, true)
    assert.equal((await refresh()).isError, true)
    first.close()
    await once(first, "close")
    assert.equal((await read(primary)).isError, true)
    await connect(true)
    assert.notEqual((await status()).connectionId, before.connectionId)
    assert.equal((await refresh()).content[0].text, "refresh_studio")
    assert.equal((await read(secondary)).content[0].text, "get_context")
})
