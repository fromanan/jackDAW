import {AsyncLocalStorage} from "node:async_hooks"
import {readFileSync} from "node:fs"
import {basename, join} from "node:path"
import {stripVTControlCharacters} from "node:util"
import {createLogger, type Logger, type Plugin} from "vite"

export namespace DevServerDiagnostics {
    type RequestInfo = {id: number, method: string, path: string, started: number, reported: boolean}
    const requestLabel = ({id, method, path, started}: RequestInfo): string =>
        `request #${id} ${method} ${path} after ${(performance.now() - started).toFixed(1)} ms`

    export const create = (): {logger: Logger, plugin: Plugin} => {
        const requests = new AsyncLocalStorage<RequestInfo>()
        const base = createLogger()
        const state = {nextId: 0, nextSocket: 0, client: ""}
        const verbose = process.env.JACKDAW_VERBOSE === "1"
        const sockets = new WeakMap<object, number>()
        const trace = (message: string) => base.info(`[Jackdaw ${process.pid}] ${message}`, {timestamp: true})
        const logger: Logger = {
            ...base,
            info(message, options) {
                if (/^(?:\(client\) )?page reload(?: |$)/.test(stripVTControlCharacters(message))) {return}
                base.info(message, options)
            },
            error(message, options) {
                const request = requests.getStore()
                if (request) {request.reported = true}
                const context = request ? requestLabel(request) : "server background task"
                const error = options?.error
                const details = error?.stack && !message.includes(error.stack) ? `\n${error.stack}` : ""
                const cause = error?.cause
                const causeDetails = cause instanceof Error ? `\nCaused by: ${cause.stack ?? cause.message}` : ""
                base.error(`[openDAW dev] ${context}\n${message}${details}${causeDetails}`, options)
            }
        }
        return {
            logger,
            plugin: {
                name: "opendaw-dev-diagnostics",
                transformIndexHtml: {
                    order: "post",
                    handler(_html, context) {
                        if (!context.server || !state.client || basename(context.filename) !== "index.html") {return []}
                        return [{tag: "script", injectTo: "head-prepend",
                            children: state.client.replace("__BOOT_REQUEST__", String(requests.getStore()?.id ?? 0))}]
                    }
                },
                configureServer(server) {
                    state.client = readFileSync(join(server.config.root, "dev/BootDiagnostics.js"), "utf8")
                    server.httpServer?.once("listening", () => trace(`listening verbose=${verbose}`))
                    server.httpServer?.once("close", () => trace("server closed"))
                    server.httpServer?.on("connection", socket => {
                        if (!verbose) {return}
                        const id = ++state.nextSocket
                        sockets.set(socket, id)
                        trace(`socket #${id} connected`)
                        socket.once("error", error => trace(`socket #${id} ${error.name}`))
                        socket.once("close", failed => trace(`socket #${id} closed failed=${failed} rx=${socket.bytesRead} tx=${socket.bytesWritten}`))
                    })
                    if (server.config.server.ws === false) {
                        server.httpServer?.on("upgrade", (_request, socket) => {
                            socket.on("error", (error: NodeJS.ErrnoException) => {
                                if (error.code !== "ECONNRESET") {
                                    logger.error(`Dev server upgrade socket error: ${error.message}`, {error})
                                }
                            })
                            socket.destroy()
                        })
                    }
                    server.middlewares.use((request, response, next) => {
                        const context = {
                            id: ++state.nextId, method: request.method ?? "UNKNOWN",
                            path: request.url?.split("?")[0] ?? "/", started: performance.now(), reported: false
                        }
                        if (context.path === "/__jackdaw-boot") {
                            const match = /^\/__jackdaw-boot\?(\d{1,10})&(start|module|slow|ready|offline|failed|script|exception|rejection|isolated-error|left)&(\d{1,9})&(Error|TypeError|SyntaxError|RangeError|AbortError|NetworkError|SecurityError|none)$/.exec(request.url ?? "")
                            request.resume()
                            if (request.method !== "POST" || request.headers["sec-fetch-site"] !== "same-origin" || !match) {
                                response.writeHead(400).end()
                                return
                            }
                            const [, page, event, elapsed, kind] = match
                            trace(`client page #${page} ${event} +${elapsed}ms ${kind}`)
                            response.writeHead(204).end()
                            return
                        }
                        const page = request.headers["sec-fetch-dest"] === "document"
                        const stream = context.path === "/__opendaw-dev-events"
                        const label = page ? "document" : stream ? "events" :
                            context.path === "/__opendaw-dev-revision" ? "revision" :
                                /\.(?:js|ts|tsx|wasm|css|sass)$/.exec(context.path)?.[0] ?? "other"
                        const asset = /^\/src\/[\w./-]+\.(?:js|ts|tsx|css|sass)$/.test(context.path) ? context.path : label
                        const summary = () => requestLabel({...context, path: asset}) +
                            (verbose ? ` socket #${sockets.get(request.socket) ?? "unknown"}` : "")
                        if (verbose || page || stream) {trace(`begin ${summary()}`)}
                        response.once("close", () => {
                            if (!response.writableFinished) {trace(`disconnected ${summary()}`)}
                        })
                        response.once("finish", () => {
                            if (verbose || page || stream || response.statusCode >= 400 || performance.now() - context.started > 3000) {
                                trace(`HTTP ${response.statusCode} ${summary()}`)
                            }
                            if (response.statusCode >= 500 && !context.reported) {
                                base.error(`[openDAW dev] HTTP ${response.statusCode} for ${requestLabel(context)}`)
                            }
                        })
                        requests.run(context, next)
                    })
                }
            }
        }
    }
}
