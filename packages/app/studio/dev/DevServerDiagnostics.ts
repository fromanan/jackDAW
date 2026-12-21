import {AsyncLocalStorage} from "node:async_hooks"
import {errorMonitor} from "node:events"
import {readFileSync} from "node:fs"
import {basename, dirname, join} from "node:path"
import {homedir} from "node:os"
import {randomUUID} from "node:crypto"
import {RotatingLog} from "./RotatingLog"
import {stripVTControlCharacters} from "node:util"
import {createLogger, type Logger, type Plugin, type PreviewServer, type ViteDevServer} from "vite"
import {StudioProfile} from "./StudioProfile"

export namespace DevServerDiagnostics {
    type RequestInfo = {id: number, method: string, path: string, started: number, reported: boolean}
    const requestLabel = ({id, method, path, started}: RequestInfo): string =>
        `request #${id} ${method} ${path} after ${(performance.now() - started).toFixed(1)} ms`

    const logDirectory = (): string => {
        const lease = process.env.JACKDAW_PLAYBACK_LEASE
        if (lease) {return join(dirname(lease), "logs", basename(join(process.cwd(), "../../..")))}
        return join(process.env.LOCALAPPDATA || homedir(), "Jackdaw", "logs")
    }

    export const create = ({name, verbose} = StudioProfile.resolve({command: "serve", mode: "development"})) => {
        const requests = new AsyncLocalStorage<RequestInfo>()
        const base = createLogger()
        const state = {nextId: 0, nextSocket: 0, client: ""}
        const directory = process.env.JACKDAW_LOG_DIR || logDirectory()
        const supervised = Boolean(process.env.JACKDAW_PLAYBACK_LEASE)
        const files = {server: new RotatingLog(directory, "server"), client: new RotatingLog(directory, "client")}
        const run = randomUUID()
        const clock = new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit",
            minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3, timeZoneName: "short", hourCycle: "h23"
        })
        const record = (channel: keyof typeof files, message: string) =>
            files[channel].write(`[${clock.format(Date.now())}] [${run}] [${name}] ${message}`)
        const sockets = new WeakMap<object, number>()
        const trace = (message: string, channel: keyof typeof files = "server") => {
            record(channel, message)
            base.info(`[Jackdaw ${process.pid}] ${message}`, {timestamp: true})
        }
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
                const kind = error?.name?.match(/^[a-zA-Z]{1,48}$/)?.[0] ?? "Error"
                const code = stripVTControlCharacters(message).match(/\bE(?:ADDRINUSE|ACCES|NOENT|CONNRESET|CONNREFUSED|TIMEDOUT)\b/)?.[0]
                record("server", `error ${code ?? kind} ${request ? "request #" + request.id : "background"}`)
                const details = error?.stack && !message.includes(error.stack) ? `\n${error.stack}` : ""
                const cause = error?.cause
                const causeDetails = cause instanceof Error ? `\nCaused by: ${cause.stack ?? cause.message}` : ""
                base.error(`[openDAW dev] ${context}\n${message}${details}${causeDetails}`, options)
            }
        }
        const configure = (server: ViteDevServer | PreviewServer) => {
            trace(`starting profile=${name} verbose=${verbose} logs=${directory}`)
            server.httpServer?.on(errorMonitor, (error: NodeJS.ErrnoException) =>
                trace(`server error ${error.code ?? error.name}`))
            server.httpServer?.once("listening", () => trace(`listening verbose=${verbose}`))
            server.httpServer?.once("close", () => trace("server closed"))
            register(server)
        }
        return {
            logger,
            drain: () => Promise.all([files.server.drain(), files.client.drain()]),
            plugin: {
                name: "opendaw-dev-diagnostics",
                config: () => ({define: {
                    "import.meta.env.JACKDAW_PROFILE": JSON.stringify(name),
                    "import.meta.env.JACKDAW_VERBOSE": JSON.stringify(verbose)
                }}),
                configResolved(config) {
                    if (verbose) {state.client = readFileSync(join(config.root, "dev/BootDiagnostics.js"), "utf8")}
                },
                transformIndexHtml: {
                    order: "post",
                    handler(_html, context) {
                        if (basename(context.filename) !== "index.html") {return []}
                        const meta = {tag: "meta", attrs: {name: "jackdaw-profile", content: name}}
                        if (!state.client) {return [meta]}
                        return [meta, {tag: "script", injectTo: "head-prepend",
                            children: state.client.replace("__BOOT_REQUEST__", String(requests.getStore()?.id ?? 0))}]
                    }
                },
                configureServer: configure,
                configurePreviewServer: configure
            } satisfies Plugin
        }
        function register(server: ViteDevServer | PreviewServer): void {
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
                if (verbose && request.headers["sec-fetch-dest"] === "document") {
                    response.setHeader("Server-Timing", `jackdaw;desc="${context.id}"`)
                }
                if (context.path === "/__jackdaw-boot") {
                    if (!verbose) {
                        request.resume()
                        response.writeHead(204).end()
                        return
                    }
                    const match = /^\/__jackdaw-boot\?(\d{1,10})&(start|module|slow|ready|offline|failed|script|exception|rejection|isolated-error|left)&(\d{1,9})&(Error|TypeError|SyntaxError|RangeError|AbortError|NetworkError|SecurityError|none)$/.exec(request.url ?? "")
                    request.resume()
                    if (request.method !== "POST" || request.headers["sec-fetch-site"] !== "same-origin" || !match) {
                        response.writeHead(400).end()
                        return
                    }
                    const [, page, event, elapsed, kind] = match
                    trace(`client page #${page} ${event} +${elapsed}ms ${kind}`, "client")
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
                const fileOnly = supervised && !page && !stream && request.method === "GET"
                if (verbose || page || stream) {
                    const message = `begin ${summary()}`
                    if (fileOnly) {record("server", message)} else {trace(message)}
                }
                response.once("close", () => {
                    if (!response.writableFinished) {trace(`disconnected ${summary()}`)}
                })
                response.once("finish", () => {
                    const important = response.statusCode >= 400 || performance.now() - context.started > 3000
                    if (verbose || page || stream || important) {
                        const reason = response.statusCode === 504 && ["Outdated Optimize Dep", "Outdated Request",
                            "Optimize Deps Processing Error"].includes(response.statusMessage) ? ` (${response.statusMessage})` : ""
                        const message = `HTTP ${response.statusCode} ${summary()}${reason}`
                        if (fileOnly && !important) {record("server", message)} else {trace(message)}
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
