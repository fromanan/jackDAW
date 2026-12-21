import {readFile, writeFile} from "node:fs/promises"
import {dirname, join} from "node:path"
import type {ViteDevServer} from "vite"

export namespace PlaybackProtection {
    export const install = (server: ViteDevServer): void => {
        const lease = process.env.JACKDAW_PLAYBACK_LEASE
        const development = {last: -Infinity}
        const bundled = {last: -Infinity}
        const sessions = new Map<string, number>()
        server.middlewares.use("/__opendaw-playing", (request, response) => {
            if (request.method !== "POST" || request.headers["sec-fetch-site"] !== "same-origin") {
                response.writeHead(403).end()
                return
            }
            if (typeof lease !== "string" || lease.length === 0) {
                response.writeHead(204).end()
                return
            }
            const snapshot = request.headers["x-jackdaw"] === "bundled"
            const state = snapshot ? bundled : development
            const now = performance.now()
            if (snapshot) {
                const id = request.headers["x-jackdaw-tab"]
                for (const [key, stamp] of sessions) {
                    if (now - stamp >= 8000) {sessions.delete(key)}
                }
                if (typeof id === "string" && /^[a-f0-9-]{36}$/.test(id)) {sessions.set(id, now)}
                void readFile(join(dirname(lease), "state.json"), "utf8").then(body => {
                    const busy = sessions.size > 1 || ["preparing", "installing", "building", "publishing"].includes(JSON.parse(body).phase)
                    response.writeHead(204, {
                        "X-Jackdaw-Build": busy ? "busy" : "idle",
                        "X-Jackdaw-Playback": sessions.size > 1 ? "shared" : "single"
                    }).end()
                }).catch(error => {
                    console.warn("Playback build status unavailable", error)
                    response.writeHead(503).end()
                })
            } else {response.writeHead(204).end()}
            if (now - state.last < 1000) {return}
            state.last = now
            void writeFile(snapshot ? lease + ".bundled" : lease, String(Date.now()))
                .catch(error => console.warn("Playback lease unavailable", error))
        })
    }
}
