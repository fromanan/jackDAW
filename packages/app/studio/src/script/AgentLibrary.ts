import {isDefined, isNull, UUID} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {ProjectMeta, ProjectPaths, ProjectStorage, Workers} from "@opendaw/studio-core"
import {z} from "zod"
import {AgentLibraryProtocol as Protocol} from "./AgentLibraryProtocol"
import {AgentMedia} from "./AgentMedia"

export namespace AgentLibrary {
    const key = "jackdaw.project.library"
    const route = (): boolean => (import.meta.env.DEV || import.meta.env.BASE_URL.startsWith("/__jackdaw/")) &&
        ["http://localhost:8082", "http://127.0.0.1:8082"].includes(location.origin)
    export const background = (): boolean => localStorage.getItem("jackdaw.agent.background") === "1"
    const owner = (): string => {
        const stored = localStorage.getItem(key)
        if (!isNull(stored)) {return stored}
        const id = crypto.randomUUID()
        localStorage.setItem(key, id)
        return id
    }
    export const encode = (graph: Uint8Array): string => {
        const chunks: Array<string> = []
        for (let offset = 0; offset < graph.length; offset += 24576) {
            chunks.push(btoa(String.fromCharCode(...graph.subarray(offset, offset + 24576))))
        }
        return chunks.join("")
    }
    export const decode = (graph: string): Uint8Array<ArrayBuffer> =>
        Uint8Array.from(atob(graph), character => character.charCodeAt(0))
    export const request = async (command: Protocol.Command): Promise<unknown> => {
        if (!route()) {throw Error("The project library requires local development Studio.")}
        const response = await fetch(Protocol.path, {
            method: "POST", headers: {"Content-Type": "application/json"},
            body: JSON.stringify(command), signal: AbortSignal.timeout(15000)
        })
        if (!response.ok) {
            if (response.status === 409) {throw Error(z.object({error: z.string()}).parse(await response.json()).error)}
            throw Error("Local project library unavailable: " + response.status)
        }
        return response.json()
    }
    export const list = async () => z.array(Protocol.summary).parse(await request({type: "list"}))
    const deliver = async (entry: z.infer<typeof Protocol.summary>) => {
        const uuid = UUID.parse(entry.id)
        await ProjectStorage.withWriteLock(uuid, async () => {
            if (await ProjectStorage.exists(uuid)) {throw Error("Destination already exists.")}
            const saved = Protocol.entry.parse(await request({type: "open", id: entry.id, name: entry.name}))
            if (!saved.delivery || saved.library !== owner() || saved.revision !== entry.revision) {
                throw Error("Delivery changed. Retry on next startup.")
            }
            const data = saved.current
            const bytes = decode(data.graph)
            const skeleton = ProjectSkeleton.decode(bytes.buffer)
            if (isDefined(data.media)) {await AgentMedia.restore(skeleton, data.media, false)}
            await Workers.Opfs.writeBatch(ProjectPaths.projectFolder(uuid), [
                {name: ProjectPaths.ProjectFile, bytes},
                {name: ProjectPaths.ProjectMetaFile, bytes: new TextEncoder().encode(JSON.stringify(data.meta))}
            ])
            await request({type: "sync", library: saved.library, id: saved.id, data})
        })
    }
    const sync = async (uuid: UUID.Bytes, accept: boolean): Promise<void> => ProjectStorage.withWriteLock(uuid, async () => {
        const meta = ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(await ProjectStorage.loadMeta(uuid))))
        const project = await ProjectStorage.loadProject(uuid)
        const media = await AgentMedia.capture(ProjectSkeleton.decode(project))
        const data = {meta: Protocol.meta.parse(meta), graph: encode(new Uint8Array(project)), media}
        const command = {type: "sync", library: owner(), id: UUID.toString(uuid), data} as const
        const {incoming} = z.object({incoming: Protocol.snapshot.optional()}).parse(await request(command))
        if (!isDefined(incoming)) {return}
        if (!accept) {throw Error("Agent changes pending. Reopen Studio before editing this project.")}
        const bytes = decode(incoming.graph)
        const skeleton = ProjectSkeleton.decode(bytes.buffer)
        if (isDefined(incoming.media)) {await AgentMedia.restore(skeleton, incoming.media, false)}
        const metadata = Object.assign(ProjectMeta.copy(meta), incoming.meta)
        await Workers.Opfs.writeBatch(ProjectPaths.projectFolder(uuid), [
            {name: ProjectPaths.ProjectFile, bytes},
            {name: ProjectPaths.ProjectMetaFile, bytes: new TextEncoder().encode(JSON.stringify(metadata))}
        ])
        await request({...command, data: incoming})
    })
    export const publish = async (uuid: UUID.Bytes): Promise<void> => {
        if (route() && !background()) {await sync(uuid, false)}
    }
    export const install = async (): Promise<void> => {
        if (!route() || background()) {return}
        const entries = await list()
        const library = owner()
        const projects = await ProjectStorage.listProjects()
        const failed: Array<string> = []
        for (const entry of entries.filter(entry => entry.library === library)) {
            if (projects.some(project => UUID.toString(project.uuid) === entry.id)) {continue}
            if (entry.delivery) {
                const result = await Promises.tryCatch(deliver(entry))
                if (result.status === "rejected") {
                    failed.push(entry.id)
                    console.warn("Project delivery failed", entry.id, result.error)
                }
                continue
            }
            if (await ProjectStorage.exists(UUID.parse(entry.id))) {continue}
            await request({type: "retire", id: entry.id, library, revision: entry.revision})
        }
        for (const {uuid} of projects) {
            const result = await Promises.tryCatch(sync(uuid, true))
            if (result.status === "rejected") {
                failed.push(UUID.toString(uuid))
                console.warn("Project sync failed", UUID.toString(uuid), result.error)
            }
        }
        await request({type: "report", library, origin: location.hostname === "localhost" ? "localhost" : "127.0.0.1",
            total: (await ProjectStorage.listProjects()).length, failed})
    }
}
