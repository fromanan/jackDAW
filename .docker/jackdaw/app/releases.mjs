import {createServer, request} from "node:http"
import {spawn} from "node:child_process"
import {once} from "node:events"
import {setTimeout as delay} from "node:timers/promises"
import {join} from "node:path"
import {existsSync, readFileSync} from "node:fs"

const probe = async (port, path, type, indexing = false) => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {signal: AbortSignal.timeout(10000)})
    const bytes = await response.arrayBuffer()
    if (indexing && response.status === 404) {return false}
    const valid = response.ok && response.headers.get("content-type")?.includes(type)
        && (type === "application/wasm" ? WebAssembly.validate(bytes) : bytes.byteLength > 0)
    if (!valid) {throw new Error(`Invalid ${type} response for ${path} (HTTP ${response.status})`)}
    return true
}

const startupLimit = 120000

export const startupWindow = (now = Date.now) => {
    const pending = new Map()
    const busy = () => {
        const time = now()
        pending.forEach((deadline, key) => {
            if (deadline <= time) {pending.delete(key)}
        })
        return pending.size > 0
    }
    const track = (incoming, outgoing) => {
        if (incoming.method === "POST" && incoming.headers["sec-fetch-site"] === "same-origin") {
            const match = /^\/__jackdaw-boot\?(\d+)&(start|ready|failed|script|left|isolated-error)&/.exec(incoming.url)
            if (match) {
                const [, page, event] = match
                if (event === "start") {
                    busy()
                    if (pending.has(page) || pending.size >= 256) {return}
                    pending.set(page, now() + startupLimit)
                    outgoing.once("close", () => {
                        if (!outgoing.writableFinished || outgoing.statusCode !== 204) {pending.delete(page)}
                    })
                    return
                }
                outgoing.once("finish", () => {
                    if (outgoing.statusCode === 204) {pending.delete(page)}
                })
            }
        }
        if (incoming.method !== "GET" || incoming.headers["sec-fetch-dest"] !== "document") {return}
        busy()
        if (pending.size >= 256) {return}
        const deadline = now() + startupLimit
        const ticket = Symbol()
        pending.set(ticket, deadline)
        outgoing.once("close", () => pending.delete(ticket))
        return response => {
            pending.delete(ticket)
            const id = /jackdaw;desc="(\d+)"/.exec(response.headers["server-timing"])
            if (id && response.statusCode === 200 && response.headers["content-type"]?.includes("text/html")) {
                pending.set(id[1], deadline)
                outgoing.once("close", () => {
                    if (!outgoing.writableFinished) {pending.delete(id[1])}
                })
            }
        }
    }
    return {busy, track}
}

export const releases = ({work, port, playback, log, killGroup, save, protectedPlayback}) => {
    const state = {active: null, candidate: null, closed: false}
    const loading = readFileSync(new URL("./loading.html", import.meta.url))
    const server = createServer((incoming, outgoing) => {
        const target = state.active
        if (incoming.url === "/__jackdaw-ready.svg" && target) {
            return outgoing.writeHead(200, {"Cache-Control": "no-store", "Content-Type": "image/svg+xml"})
                .end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')
        }
        if (incoming.url === "/__jackdaw-ready") {
            return outgoing.writeHead(target ? 204 : 503, {"Cache-Control": "no-store"}).end()
        }
        if (!target && incoming.method === "GET" && incoming.headers["sec-fetch-dest"] === "document" &&
            ["/", "/create"].includes(incoming.url.split("?")[0])) {
            return outgoing.writeHead(200, {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store"}).end(loading)
        }
        if (!target) {return outgoing.writeHead(503, {"Retry-After": "3"}).end("Starting Jackdaw")}
        const document = target.startups.track(incoming, outgoing)
        const path = incoming.url.replace(/^\/@fs\/work\/(?:src|blue|green)\//, `/@fs/work/${target.slot}/`)
        const upstream = request({
            host: "127.0.0.1", port: target.port, path, method: incoming.method, headers: incoming.headers
        }, response => {
            document?.(response)
            outgoing.writeHead(response.statusCode, response.headers)
            response.on("error", error => outgoing.destroy(error)).pipe(outgoing)
        })
        target.requests.add(upstream)
        outgoing.on("close", () => {
            target.requests.delete(upstream)
            upstream.destroy()
        })
        upstream.on("error", error => {
            if (outgoing.destroyed) {return}
            log(error.message)
            if (outgoing.headersSent) {outgoing.destroy(error)}
            else {outgoing.writeHead(502).end()}
        })
        incoming.pipe(upstream)
    })
    server.listen(Number(port), "0.0.0.0")
    const stop = async target => {
        if (!target || target.exited) {return}
        const exited = once(target.child, "exit")
        killGroup(target.child)
        const timer = setTimeout(() => killGroup(target.child, "SIGKILL"), 5000)
        await exited
        clearTimeout(timer)
    }
    const promote = async slot => {
        const internal = slot === "blue" ? 18082 : slot === "green" ? 18083 : 18084
        const directory = slot === "seed" ? "/opt/seed/studio" : join(work, slot)
        const marker = join(directory, ".offline-version")
        const version = existsSync(marker) ? readFileSync(marker, "utf8").trim() : ""
        if (version && !/^[a-f0-9-]{36}$/.test(version)) {throw new Error("Invalid offline version")}
        const child = spawn("npm", ["run", "dev", "--workspace", "@opendaw/app-studio", "--",
            "--host", "127.0.0.1", "--port", String(internal), "--strictPort"], {
            cwd: directory, detached: true, stdio: "inherit",
            env: {...process.env, JACKDAW_PLAYBACK_LEASE: playback, JACKDAW_OFFLINE_VERSION: version}
        })
        const target = {child, slot, port: internal, requests: new Set(), startups: startupWindow(), exited: false}
        state.candidate = target
        child.once("exit", code => {
            target.exited = true
            if (state.active !== target || state.closed) {return}
            state.active = null
            save({vite: "restarting"})
            log(`Active Vite exited (${code})`)
            process.exitCode = 1
            process.kill(process.pid, "SIGTERM")
        })
        const deadline = Date.now() + 90000
        const ready = async () => (!version || await probe(internal, `/__jackdaw/${version}/index.html`, "text/html", true))
            && await probe(internal, "/", "text/html")
            && await probe(internal, "/src/main.ts", "javascript")
            && await probe(internal, "/wasm-engine/wasm/engine.wasm", "application/wasm")
        while (!state.closed && !target.exited && Date.now() < deadline) {
            if (await ready().catch(error => {
                if (error.cause?.code !== "ECONNREFUSED") {
                    log(error.message)
                    target.failed = true
                }
                return false
            })) {
                const limit = Date.now() + startupLimit
                if (state.active?.startups.busy()) {log(`Waiting for Studio startup before serving ${slot}`)}
                while (!state.closed && !target.exited && (protectedPlayback() ||
                    (Date.now() < limit && state.active?.startups.busy()))) {await delay(500)}
                if (state.closed || target.exited) {break}
                const previous = state.active
                save({slot, vite: "running"})
                state.active = target
                state.candidate = null
                log(`Serving ${slot} on ${port}`)
                const drain = Date.now() + 30000
                while (!state.closed && previous?.requests.size && Date.now() < drain) {await delay(100)}
                await stop(previous)
                return true
            }
            if (target.failed) {break}
            await delay(500)
        }
        if (!state.closed && !target.exited && !target.failed) {log(`Readiness timed out for ${slot} version ${version}`)}
        await stop(target)
        state.candidate = null
        return false
    }
    const close = () => {
        state.closed = true
        server.close()
        server.closeAllConnections()
        killGroup(state.candidate?.child)
        killGroup(state.active?.child)
    }
    return {promote, close}
}
