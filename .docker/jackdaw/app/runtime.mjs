import {createServer} from "node:http"
import {existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync} from "node:fs"
import {join} from "node:path"
import {releases} from "./releases.mjs"

const work = process.env.JACKDAW_WORK ?? "/work"
const control = join(work, "control")
const socket = join(control, "release.sock")
const pointer = join(control, "live.json")
const playback = join(control, "playback")
mkdirSync(control, {recursive: true})
const saved = existsSync(pointer) ? pointer : join(control, "state.json")
const state = {slot: existsSync(saved) ? JSON.parse(readFileSync(saved, "utf8")).slot : null, vite: "stopped"}
const save = changes => {
    Object.assign(state, changes)
    writeFileSync(pointer + ".pending", JSON.stringify(state))
    renameSync(pointer + ".pending", pointer)
}
const killGroup = (child, signal = "SIGTERM") => {
    if (child && child.exitCode === null && child.signalCode === null) {
        try {process.kill(-child.pid, signal)} catch (error) {if (error.code !== "ESRCH") {throw error}}
    }
}
const protectedPlayback = () => {
    const stamp = statSync(playback, {throwIfNoEntry: false})
    return state.vite === "running" && stamp && Date.now() - stamp.mtimeMs < 8000
}
const serving = releases({work, port: process.env.JACKDAW_PORT ?? 8082, playback, log: console.log,
    killGroup, save, protectedPlayback})
const queue = {tail: Promise.resolve()}
const server = createServer((request, response) => {
    queue.tail = queue.tail.then(async () => {
        if (request.method === "POST" && ["/blue", "/green"].includes(request.url)) {
            const slot = request.url.slice(1)
            if (slot === state.slot || !await serving.promote(slot)) {response.statusCode = 409}
        } else if (request.method !== "GET" || request.url !== "/") {
            response.statusCode = 400
        }
        response.end(JSON.stringify(state))
    }).catch(error => {
        console.error(error)
        response.writeHead(500).end()
    })
})
const close = () => {
    server.close()
    serving.close()
}
process.once("SIGTERM", close)
process.once("SIGINT", close)
const savedSlot = ["blue", "green"].includes(state.slot)
const restored = savedSlot && await serving.promote(state.slot)
if (!restored && work === "/work" && existsSync("/opt/seed/studio/.offline-version")) {
    await serving.promote("seed")
}
if (state.vite !== "running" && state.slot) {
    console.error("Saved release failed readiness checks, waiting for builder")
    save({slot: null, vite: "stopped"})
}
rmSync(socket, {force: true})
server.listen(socket)
