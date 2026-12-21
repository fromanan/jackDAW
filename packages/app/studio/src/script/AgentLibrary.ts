import {isDefined, isNull, UUID} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {ProjectMeta, ProjectPaths, ProjectStorage, Workers} from "@opendaw/studio-core"
import {z} from "zod"
import {AgentLibraryProtocol as Protocol} from "./AgentLibraryProtocol"

export namespace AgentLibrary {
    const key = "jackdaw.project.library"
    const route = (): boolean => import.meta.env.DEV &&
        ["http://localhost:8082", "http://127.0.0.1:8082"].includes(location.origin)
    const background = (): boolean => localStorage.getItem("jackdaw.agent.background") === "1"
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
    const sync = async (uuid: UUID.Bytes, accept: boolean): Promise<void> => ProjectStorage.withWriteLock(uuid, async () => {
        const meta = ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(await ProjectStorage.loadMeta(uuid))))
        const data = {meta: Protocol.meta.parse(meta), graph: encode(new Uint8Array(await ProjectStorage.loadProject(uuid)))}
        const command = {type: "sync", library: owner(), id: UUID.toString(uuid), data} as const
        const {incoming} = z.object({incoming: Protocol.snapshot.optional()}).parse(await request(command))
        if (!isDefined(incoming)) {return}
        if (!accept) {throw Error("Agent changes pending. Reopen Studio before editing this project.")}
        const bytes = decode(incoming.graph)
        ProjectSkeleton.decode(bytes.buffer)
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
        for (const entry of entries.filter(entry => entry.library === library)) {
            if (projects.some(project => UUID.toString(project.uuid) === entry.id)) {continue}
            if (await ProjectStorage.exists(UUID.parse(entry.id))) {continue}
            await request({type: "retire", id: entry.id, library, revision: entry.revision})
        }
        for (const {uuid} of projects) {
            const result = await Promises.tryCatch(sync(uuid, true))
            if (result.status === "rejected") {console.warn("Project sync failed", UUID.toString(uuid), result.error)}
        }
    }
}
