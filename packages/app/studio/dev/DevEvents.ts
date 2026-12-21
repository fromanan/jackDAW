import type {ServerResponse} from "node:http"
import type {ViteDevServer} from "vite"
import {DevUpdateProtocol} from "../src/service/DevUpdateProtocol"

export namespace DevEvents {
    export const install = (server: ViteDevServer) => {
        const clients = new Set<ServerResponse>()
        server.middlewares.use(DevUpdateProtocol.EventsRoute, (request, response) => {
            if (request.method !== "GET") {response.writeHead(405).end(); return}
            response.writeHead(200, {"Content-Type": "text/event-stream", "Cache-Control": "no-store",
                "X-Accel-Buffering": "no"})
            clients.add(response)
            response.on("close", () => clients.delete(response))
            response.write("retry: 3000\n\n")
        })
        const send = (text: string) => clients.forEach(client => {
            if (!client.write(text)) {client.end(); clients.delete(client)}
        })
        const heartbeat = setInterval(() => send(": heartbeat\n\n"), 15000)
        heartbeat.unref()
        const close = () => {
            clearInterval(heartbeat)
            clients.forEach(client => client.end())
            clients.clear()
        }
        server.watcher.once("close", close)
        server.httpServer?.once("close", close)
        return {close, publish: () => send("data: revision\n\n")}
    }
}
