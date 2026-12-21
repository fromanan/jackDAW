import {writeFile} from "node:fs/promises"
import type {ViteDevServer} from "vite"

export namespace PlaybackProtection {
    export const install = (server: ViteDevServer): void => {
        const lease = process.env.JACKDAW_PLAYBACK_LEASE
        if (typeof lease !== "string" || lease.length === 0) {return}
        const state = {last: -Infinity}
        server.ws.on("jackdaw:playing", () => {
            const now = performance.now()
            if (now - state.last < 1000) {return}
            state.last = now
            void writeFile(lease, String(Date.now())).catch(error => console.warn("Playback lease unavailable", error))
        })
    }
}
