import {isDeepStrictEqual} from "node:util"
import {existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync} from "node:fs"
import {randomUUID} from "node:crypto"
import {join} from "node:path"
import type {Plugin} from "vite"
import type {IncomingMessage} from "node:http"
import {AgentLibraryProtocol as Protocol} from "../src/script/AgentLibraryProtocol"

export namespace AgentLibraryServer {
    const directory = "/work/jackdaw-projects"
    const equal = (left: Protocol.Snapshot, right: Protocol.Snapshot): boolean =>
        left.graph === right.graph && isDeepStrictEqual(left.meta, right.meta)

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
        if (command.type === "list" || command.type === "open") {
            const entries = readdirSync(folder).filter(file => file.endsWith(".json")).map(file => read(file.slice(0, -5)))
            if (command.type === "list") {
                return entries.map(({id, library, revision, current: {meta: {name, modified}}, base}) =>
                    ({id, library, revision, name, modified, pending: Boolean(base)}))
            }
            const matches = entries.filter(entry => entry.current.meta.name === command.name
                && (!command.id || command.id === entry.id))
            if (matches.length !== 1) {throw Error(matches.length ? "Ambiguous name. Supply the project ID." : "No saved project with that name.")}
            return matches[0]
        }
        const {id} = command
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
            if (entry.base) {
                write({id, library: entry.library, revision: entry.revision, current: entry.current})
            }
            return {}
        }
        if (entry.base) {
            if (!equal(entry.base, command.data)) {throw Error("Both copies changed. Local save preserved.")}
            return {incoming: entry.current}
        }
        write({...entry, revision: randomUUID(), current: command.data})
        return {}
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
            server.middlewares.use(Protocol.path, (request, response) => {
                const {host, origin} = request.headers
                response.setHeader("Cache-Control", "no-store")
                if (!existsSync("/work/control/agent-library-enabled") || request.method !== "POST"
                    || !["localhost:8082", "127.0.0.1:8082"].includes(host ?? "")
                    || origin !== "http://" + host || request.headers["sec-fetch-site"] !== "same-origin"
                    || request.headers["content-type"] !== "application/json") {
                    response.writeHead(403).end()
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
