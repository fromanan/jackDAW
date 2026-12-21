import {spawn} from "node:child_process"
import {watch} from "node:fs"
import {createInterface} from "node:readline"

const entry = new URL("./relay.mjs", import.meta.url)
const input = createInterface({input: process.stdin})
const pending = new Set()
const state = {closing: false, restarting: false, dirty: false, initialized: false}
const send = message => process.stdout.write(JSON.stringify(message) + "\n")
const launch = () => {
    const child = spawn(process.execPath, ["relay.mjs"], {
        cwd: new URL(".", entry), windowsHide: true, stdio: ["pipe", "pipe", "inherit"]
    })
    const output = createInterface({input: child.stdout})
    output.on("line", line => {
        const message = JSON.parse(line)
        if (state.restarting && message.id === "dev-initialize") {
            state.restarting = false
            send({jsonrpc: "2.0", method: "notifications/tools/list_changed"})
            input.resume()
            restart()
            return
        }
        pending.delete(message.id)
        send(message)
        restart()
    })
    child.on("exit", code => {
        if (state.closing) {return}
        if (!state.restarting || code !== 0) {process.exit(code || 1)}
        state.child = launch()
        if (state.initialized) {
            state.child.stdin.write(JSON.stringify(state.initialized) + "\n")
        } else {
            state.restarting = false
            input.resume()
        }
    })
    return child
}
const restart = () => {
    if (!state.dirty || state.closing || state.restarting || pending.size !== 0) {return}
    state.dirty = false
    state.restarting = true
    input.pause()
    state.child.stdin.end()
}
state.child = launch()
const schedule = () => {
    clearTimeout(state.timer)
    state.timer = setTimeout(() => {
        state.dirty = true
        restart()
    }, 300)
}
process.on("message", message => {if (message === "reload") {schedule()}})
const watcher = watch(new URL(".", entry), (event, file) => {
    if (file === "relay.mjs") {schedule()}
})
input.on("line", line => {
    if (!line.trim()) {return}
    const message = JSON.parse(line)
    if (message.id !== undefined) {pending.add(message.id)}
    if (message.method === "initialize") {state.initialized = {...message, id: "dev-initialize"}}
    state.child.stdin.write(line + "\n")
})
input.on("close", () => {
    state.closing = true
    if (process.connected) {process.disconnect()}
    watcher.close()
    clearTimeout(state.timer)
    state.child.stdin.end()
})
