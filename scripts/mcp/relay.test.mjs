import {test} from "node:test"
import assert from "node:assert/strict"
import {spawn} from "node:child_process"
import {once} from "node:events"
import {createInterface} from "node:readline"
import {createServer} from "node:net"
import WebSocket from "ws"

test("cold discovery, competing clients and Studio reconnect", {timeout: 15000}, async context => {
    const reserve = createServer().listen(0, "127.0.0.1")
    await once(reserve, "listening")
    const port = String(reserve.address().port)
    reserve.close()
    const start = () => {
        const child = spawn(process.execPath, ["relay.mjs"], {
            cwd: new URL(".", import.meta.url), windowsHide: true,
            env: {...process.env, OPENDAW_MCP_PORT: port}
        })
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
    assert.deepEqual(catalog.map(tool => tool.name), ["get_api", "run_script", "begin_task", "end_task", "get_context"])
    const secondary = start()
    const read = client => client("tools/call", {name: "get_context"})
    assert.match((await read(secondary)).content[0].text, /No studio/)
    const connect = async () => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}`)
        context.after(() => socket.terminate())
        await once(socket, "open")
        socket.send(JSON.stringify({type: "agent", tools: catalog}))
        socket.on("message", data => {
            const {id, name} = JSON.parse(String(data))
            socket.send(JSON.stringify({type: "tool-result", id, text: name}))
        })
        socket.ping()
        await once(socket, "pong")
        return socket
    }
    const first = await connect()
    assert.equal((await read(secondary)).content[0].text, "get_context")
    first.close()
    await once(first, "close")
    assert.equal((await read(primary)).isError, true)
    await connect()
    assert.equal((await read(secondary)).content[0].text, "get_context")
})
