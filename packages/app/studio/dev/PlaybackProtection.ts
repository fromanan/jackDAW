import {writeFile} from "node:fs/promises"
import type {ViteDevServer} from "vite"

export namespace PlaybackProtection {
    export const install = (server: ViteDevServer): void => {
        const lease = process.env.JACKDAW_PLAYBACK_LEASE
        const state = {last: -Infinity}
        server.middlewares.use("/__opendaw-playing", (request, response) => {
            if (request.method !== "POST" || request.headers["sec-fetch-site"] !== "same-origin") {
                response.writeHead(403).end()
                return
            }
            response.writeHead(204).end()
            if (typeof lease !== "string" || lease.length === 0) {return}
            const now = performance.now()
            if (now - state.last < 1000) {return}
            state.last = now
            void writeFile(lease, String(Date.now())).catch(error => console.warn("Playback lease unavailable", error))
        })
    }
}
