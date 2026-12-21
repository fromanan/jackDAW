import {isDeepStrictEqual} from "node:util"
import {existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync} from "node:fs"
import {createHash, randomUUID} from "node:crypto"
import {createReadStream, createWriteStream} from "node:fs"
import {rename, rm} from "node:fs/promises"
import {pipeline} from "node:stream/promises"
import {join} from "node:path"
import type {Plugin} from "vite"
import type {IncomingMessage, ServerResponse} from "node:http"
import {AgentLibraryProtocol as Protocol} from "../src/script/AgentLibraryProtocol"

export namespace AgentLibraryServer {
    const directory = "/work/jackdaw-projects"
    const equal = (left: Protocol.Snapshot, right: Protocol.Snapshot): boolean =>
        left.graph === right.graph && isDeepStrictEqual(left.meta, right.meta)
            && (!Object.hasOwn(left, "media") || isDeepStrictEqual(left.media, right.media))

    export const execute = (folder: string, command: Protocol.Command): unknown => {
        const path = (id: string) => join(folder, id + ".json")
        const read = (id: string) => Protocol.entry.parse(JSON.parse(readFileSync(path(id), "utf8")))
        const write = (entry: Protocol.Entry) => {
            const temporary = join(folder, randomUUID() + ".tmp")
            writeFileSync(temporary, JSON.stringify(entry), {flag: "wx", mode: 0o600})
            renameSync(temporary, path(entry.id))
            return entry
        }
        mkdirSync(folder, {recursive: true, mode: 0o700})
        if (command.type === "report") {
            const temporary = join(folder, randomUUID() + ".tmp")
            writeFileSync(temporary, JSON.stringify({...Protocol.report.parse(command), seen: new Date().toISOString()}),
                {flag: "wx", mode: 0o600})
            renameSync(temporary, join(folder, command.library + ".report"))
            return {}
        }
        if (command.type === "libraries") {
            return readdirSync(folder).filter(file => file.endsWith(".report"))
                .map(file => JSON.parse(readFileSync(join(folder, file), "utf8")))
        }
        if (command.type === "list" || command.type === "open") {
            const entries = readdirSync(folder).filter(file => file.endsWith(".json")).map(file => read(file.slice(0, -5)))
            if (command.type === "list") {
                return entries.map(({id, library, revision, current: {meta: {name, modified}, media}, base, delivery}) =>
                    ({id, library, revision, name, modified, delivery, pending: Boolean(base || delivery),
                        files: media && Object.keys(media.files).length, missing: media?.missing}))
            }
            const matches = entries.filter(entry => entry.current.meta.name === command.name
                && (!command.id || command.id === entry.id))
            if (matches.length !== 1) {throw Error(matches.length ? "Ambiguous name. Supply the project ID." : "No saved project with that name.")}
            return matches[0]
        }
        const {id} = command
        if (command.type === "create") {
            if (!existsSync(join(folder, command.library + ".report"))) {throw Error("Unknown target library.")}
            if (existsSync(path(id))) {throw Error("Project ID already exists. Check list_projects before retrying.")}
            return write({id, library: command.library, revision: randomUUID(), current: command.data, delivery: true})
        }
        if (command.type === "sync" && !existsSync(path(id))) {
            write({id, library: command.library, revision: randomUUID(), current: command.data})
            return {}
        }
        const entry = read(id)
        if (command.type === "save") {
            if (entry.revision !== command.revision) {throw Error("Stale project. Reopen the latest revision.")}
            if (entry.current.meta.name !== command.data.meta.name) {throw Error("Project name changed.")}
            const revision = randomUUID()
            writeFileSync(join(folder, revision + ".previous"), JSON.stringify(entry.current), {mode: 0o600})
            write({...entry, revision, base: entry.base ?? entry.current, current: command.data})
            return read(id)
        }
        if (entry.library !== command.library) {throw Error("Different library owns this project ID.")}
        if (command.type === "retire") {
            if (command.revision !== entry.revision) {throw Error("Project changed during removal.")}
            renameSync(path(id), join(folder, entry.revision + ".retired"))
            return {}
        }
        if (equal(entry.current, command.data)) {
            if (entry.base || entry.delivery || (!Object.hasOwn(entry.current, "media") && Object.hasOwn(command.data, "media"))) {
                write({id, library: entry.library, revision: entry.revision, current: command.data})
            }
            return {}
        }
        if (entry.delivery) {throw Error("New project delivery conflicts with browser storage. Both copies preserved.")}
        if (entry.base) {
            if (!equal(entry.base, command.data)) {throw Error("Both copies changed. Local save preserved.")}
            return {incoming: entry.current}
        }
        write({...entry, revision: randomUUID(), current: command.data})
        return {}
    }

    const transfer = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
        const digest = Protocol.digest.parse(request.headers["x-jackdaw-blob"])
        const folder = join(directory, "media")
        mkdirSync(folder, {recursive: true, mode: 0o700})
        const path = join(folder, digest)
        const action = request.headers["x-jackdaw-action"]
        if (action === "exists") {
            response.writeHead(existsSync(path) ? 204 : 404).end()
            return
        }
        if (action === "read") {
            response.setHeader("Content-Type", "application/octet-stream")
            await pipeline(createReadStream(path), response)
            return
        }
        if (action !== "write") {throw Error("Invalid media operation.")}
        const temporary = join(folder, randomUUID() + ".tmp")
        const hash = createHash("sha256")
        const upload = async () => {
            await pipeline(request, async function* (source) {
                let size = 0
                for await (const chunk of source) {
                    size += chunk.length
                    if (size > 1024 ** 3) {throw Error("Media file exceeds 1 GiB.")}
                    hash.update(chunk)
                    yield chunk
                }
            }, createWriteStream(temporary, {flags: "wx", mode: 0o600}))
            if (hash.digest("hex") !== digest) {throw Error("Media checksum mismatch.")}
            await rename(temporary, path)
        }
        await upload().finally(() => rm(temporary, {force: true}))
        response.writeHead(204).end()
    }

    const handle = async (request: IncomingMessage): Promise<string> => {
        const chunks: Array<Buffer> = []
        let size = 0
        for await (const chunk of request) {
            size += chunk.length
            if (size > 64 * 1024 * 1024) {throw Error("Project exceeds transfer limit.")}
            chunks.push(chunk)
        }
        const command = Protocol.command.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")))
        return JSON.stringify(execute(directory, command))
    }

    export const plugin: Plugin = {
        name: "jackdaw-local-projects",
        apply: "serve",
        configureServer(server) {
            server.middlewares.use("/__jackdaw-health", (request, response) => {
                response.setHeader("Cache-Control", "no-store")
                if (request.method !== "GET" || request.headers.host !== "127.0.0.1:8082"
                    || request.headers.origin || request.headers["x-jackdaw-health"] !== "1") {
                    response.writeHead(403).end()
                    return
                }
                const file = "/work/control/state.json"
                const {phase, lastExit, vite, lastSucceeded} = existsSync(file)
                    ? JSON.parse(readFileSync(file, "utf8")) : {}
                response.setHeader("Content-Type", "application/json")
                response.end(JSON.stringify({phase, lastExit, vite, lastSucceeded,
                    libraryEnabled: existsSync("/work/control/agent-library-enabled")}))
            })
            server.middlewares.use(Protocol.path, (request, response) => {
                const {host, origin} = request.headers
                response.setHeader("Cache-Control", "no-store")
                if (!existsSync("/work/control/agent-library-enabled") || request.method !== "POST"
                    || !["localhost:8082", "127.0.0.1:8082"].includes(host ?? "")
                    || origin !== "http://" + host || request.headers["sec-fetch-site"] !== "same-origin"
                    || !["application/json", "application/octet-stream"].includes(request.headers["content-type"] ?? "")) {
                    response.writeHead(403).end()
                    return
                }
                if (request.headers["content-type"] === "application/octet-stream") {
                    transfer(request, response).catch(error => {
                        if (response.headersSent) {response.destroy(error)}
                        else {response.writeHead(409).end("Media transfer failed.")}
                    })
                    return
                }
                response.setHeader("Content-Type", "application/json")
                handle(request).then(body => response.end(body), error => {
                    response.writeHead(409).end(JSON.stringify({error: error.message}))
                })
            })
        }
    }
}
