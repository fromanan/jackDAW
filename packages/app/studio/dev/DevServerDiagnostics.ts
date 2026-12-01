import {AsyncLocalStorage} from "node:async_hooks"
import {stripVTControlCharacters} from "node:util"
import {createLogger, type Logger, type Plugin} from "vite"

export namespace DevServerDiagnostics {
    type RequestInfo = {id: number, method: string, path: string, started: number, reported: boolean}
    const requestLabel = ({id, method, path, started}: RequestInfo): string =>
        `request #${id} ${method} ${path} after ${(performance.now() - started).toFixed(1)} ms`

    export const create = (): {logger: Logger, plugin: Plugin} => {
        const requests = new AsyncLocalStorage<RequestInfo>()
        const base = createLogger()
        const state = {nextId: 0}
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
                configureServer(server) {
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
                        response.once("finish", () => {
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
