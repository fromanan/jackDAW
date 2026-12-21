import {ProjectVersions} from "./ProjectVersions"
import {Class, isDefined, Option, Progress, Provider, safeExecute, tryCatch, UUID} from "@opendaw/lib-std"
import {AudioFileBox, ProjectMetaBox, SoundfontFileBox} from "@opendaw/studio-boxes"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {Promises} from "@opendaw/lib-runtime"
import {ProjectMeta} from "./ProjectMeta"
import {Workers} from "../Workers"
import {TrashList} from "../TrashList"
import {ProjectPaths} from "./ProjectPaths"
import {ProjectEditorState} from "./ProjectEditorState"

export namespace ProjectStorage {
    const DeletedFolder = "projects/deleted/v1"
    const TrashPath = `${ProjectPaths.Folder}/trash.json`
    const ExpiryFile = "expires"
    const RetentionMillis = 7 * 24 * 60 * 60 * 1000

    export const withWriteLock = async <T>(uuid: UUID.Bytes, operation: Provider<Promise<T>>): Promise<T> =>
        isDefined(navigator.locks) ? await navigator.locks.request(`opendaw-save-${UUID.toString(uuid)}`, operation)
            : operation()

    export type ListEntry = {
        uuid: UUID.Bytes
        meta: ProjectMeta
        cover?: ArrayBuffer
        project?: ArrayBuffer
    }

    export type List = ReadonlyArray<ListEntry>
    export type DeletedEntry = Pick<ListEntry, "uuid" | "meta"> & {expiresAt: number}

    export const listProjects = async ({includeCover, includeProject, progress}: {
        includeCover?: boolean
        includeProject?: boolean
        progress?: Progress.Handler
    } = {}): Promise<List> => {
        return Workers.Opfs.list(ProjectPaths.Folder)
            .then(files => Promise.all(files.filter(file => file.kind === "directory")
                .map(async ({name}, index, {length}) => {
                    safeExecute(progress, (index + 1) / length)
                    const uuid = UUID.parse(name)
                    const array = await Workers.Opfs.read(ProjectPaths.projectMeta(uuid))
                    return ({
                        uuid,
                        meta: ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(array))),
                        cover: includeCover ? (await loadCover(uuid)).unwrapOrUndefined() : undefined,
                        project: includeProject ? await loadProject(uuid) : undefined
                    } satisfies ListEntry)
                })))
    }

    export const exists = async (uuid: UUID.Bytes): Promise<boolean> =>
        (await Promises.tryCatch(Workers.Opfs.read(ProjectPaths.projectMeta(uuid)))).status === "resolved"

    export const loadProject = async (uuid: UUID.Bytes): Promise<ArrayBuffer> => {
        return Workers.Opfs.read(ProjectPaths.projectFile(uuid)).then(array => array.buffer as ArrayBuffer)
    }

    export const loadLocalSkeleton = async (uuid: UUID.Bytes, buffer: ArrayBuffer,
                                            modified: string): Promise<ProjectSkeleton> => {
        const path = ProjectPaths.projectEditor(uuid)
        const result = await Promises.tryCatch(Workers.Opfs.exists(path).then(async exists =>
            exists ? Option.wrap(await Workers.Opfs.read(path)) : Option.None))
        if (result.status === "rejected") {console.warn("Could not read project editor state", result.error)}
        return ProjectEditorState.decodeProject(buffer, result.status === "resolved" ? result.value : Option.None, modified)
    }

    export const loadMeta = async (uuid: UUID.Bytes): Promise<ArrayBuffer> => {
        return Workers.Opfs.read(ProjectPaths.projectMeta(uuid)).then(array => array.buffer as ArrayBuffer)
    }

    export const loadCover = async (uuid: UUID.Bytes): Promise<Option<ArrayBuffer>> => {
        return Workers.Opfs.read(ProjectPaths.projectCover(uuid))
            .then(array => Option.wrap(array.buffer as ArrayBuffer), () => Option.None)
    }

    export const listVersions = (uuid: UUID.Bytes) =>
        ProjectVersions.list(Workers.Opfs, ProjectPaths.projectFolder(uuid))

    export const restoreVersion = async (uuid: UUID.Bytes, name: string): Promise<void> =>
        withWriteLock(uuid, async () => {
            const {meta, project, cover} = await ProjectVersions.read(Workers.Opfs, ProjectPaths.projectFolder(uuid), name)
            const {boxGraph} = ProjectSkeleton.decode(project.buffer)
            const box = boxGraph.boxes().find(entry => entry instanceof ProjectMetaBox)
            const now = new Date().toISOString()
            meta.name = `${meta.name} (restored)`
            meta.created = now
            meta.modified = now
            delete meta.radioToken
            if (box instanceof ProjectMetaBox) {
                boxGraph.beginTransaction()
                box.projectName.setValue(meta.name)
                box.created.setValue(now)
                box.modified.setValue(now)
                boxGraph.endTransaction()
            }
            const copy = UUID.generate()
            await Workers.Opfs.writeBatch(ProjectPaths.projectFolder(copy), [
                {name: ProjectPaths.ProjectFile, bytes: ProjectEditorState.encodeProject(boxGraph)},
                ...cover.length > 0 ? [{name: ProjectPaths.ProjectCoverFile, bytes: cover}] : [],
                {name: ProjectPaths.ProjectMetaFile, bytes: new TextEncoder().encode(JSON.stringify(meta))}
            ])
        })

    export const listUsedAssets = async (
        type: Class<AudioFileBox | SoundfontFileBox>
    ): Promise<Map<UUID.String, Array<string>>> => {
        console.debug("listUsedAssets", type.name)
        const result = new Map<UUID.String, Array<string>>()
        const exactBuffer = (bytes: Uint8Array): ArrayBuffer =>
            bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
        const active = await Workers.Opfs.list(ProjectPaths.Folder)
        const deleted = await withDeletionLock(pruneDeletedProjects)
        const folders = [...active.filter(file => file.kind === "directory")
            .map(({name}) => `${ProjectPaths.Folder}/${name}`), ...deleted.map(({uuid}) => deletedPath(uuid))]
        for (const folder of folders) {
            const projectBytes = await Promises.tryCatch(Workers.Opfs.read(`${folder}/${ProjectPaths.ProjectFile}`))
            if (projectBytes.status === "rejected") {continue}
            const metaBytes = await Promises.tryCatch(Workers.Opfs.read(`${folder}/${ProjectPaths.ProjectMetaFile}`))
            const projectName = metaBytes.status === "rejected" ? folder
                : ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(metaBytes.value))).name
            const collect = (bytes: Uint8Array): void => {
                const decoded = tryCatch(() => ProjectSkeleton.decode(exactBuffer(bytes)))
                if (decoded.status === "failure") {
                    console.warn(`listUsedAssets: failed to decode project '${projectName}'`, decoded.error)
                    return
                }
                for (const box of decoded.value.boxGraph.boxes()) {
                    if (!(box instanceof type)) {continue}
                    const key = UUID.toString(box.address.uuid)
                    const list = result.get(key) ?? []
                    if (!list.includes(projectName)) {list.push(projectName)}
                    result.set(key, list)
                }
            }
            collect(projectBytes.value)
            for (const version of await ProjectVersions.list(Workers.Opfs, folder)) {
                const snapshot = await ProjectVersions.read(Workers.Opfs, folder, version.name)
                collect(snapshot.project)
            }
        }
        return result
    }

    export const deleteProject = (uuid: UUID.Bytes, mode: "recoverable" | "permanent" = "recoverable"): Promise<void> =>
        withDeletionLock(() => withWriteLock(uuid, async () => {
            const source = ProjectPaths.projectFolder(uuid)
            if (!await Workers.Opfs.exists(source)) {return}
            await pruneDeletedProjects()
            if (mode === "recoverable") {
                const entries = await readFiles(source)
                if (!entries.some(entry => entry.name === ProjectPaths.ProjectFile)
                    || !entries.some(entry => entry.name === ProjectPaths.ProjectMetaFile)) {
                    throw new Error("Could not create a complete recovery copy of the project")
                }
                await Workers.Opfs.writeBatch(deletedPath(uuid), [...entries, {
                    name: ExpiryFile,
                    bytes: new TextEncoder().encode(String(Date.now() + RetentionMillis))
                }])
            }
            await TrashList.deleteRecorded(Workers.Opfs, TrashPath, UUID.toString(uuid), source)
            if (await Workers.Opfs.exists(source)) {throw new Error("Could not remove the project from local storage")}
            if (mode === "permanent") {await Workers.Opfs.delete(deletedPath(uuid))}
        }))

    export const purgeExpiredProjects = (): Promise<void> => withDeletionLock(async () => {
        await pruneDeletedProjects()
    })

    export const listDeletedProjects = (): Promise<ReadonlyArray<DeletedEntry>> => withDeletionLock(async () => {
        const entries = await pruneDeletedProjects()
        const recovered = await Promise.all(entries.map(async ({uuid, expiresAt}) => {
            if (await exists(uuid)) {return []}
            const meta = await Workers.Opfs.read(`${deletedPath(uuid)}/${ProjectPaths.ProjectMetaFile}`)
            return [{uuid, expiresAt, meta: ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(meta)))}]
        }))
        return recovered.flat().toSorted((left, right) => right.expiresAt - left.expiresAt)
    })

    export const restoreProject = (uuid: UUID.Bytes): Promise<void> => withDeletionLock(async () => {
        const entries = await pruneDeletedProjects()
        if (!entries.some(entry => UUID.equals(entry.uuid, uuid))) {
            throw new Error("The recovery copy has expired or is missing")
        }
        if (await exists(uuid)) {throw new Error("A project with this ID already exists")}
        const files = (await readFiles(deletedPath(uuid), ExpiryFile))
            .toSorted((left, right) => Number(left.name === ProjectPaths.ProjectMetaFile)
                - Number(right.name === ProjectPaths.ProjectMetaFile))
        const id = UUID.toString(uuid)
        const trashed = await loadTrashedIds()
        await TrashList.write(Workers.Opfs, TrashPath, trashed.filter(entry => entry !== id))
        const restored = await Promises.tryCatch(Workers.Opfs.writeBatch(ProjectPaths.projectFolder(uuid), files))
        if (restored.status === "rejected") {
            await TrashList.write(Workers.Opfs, TrashPath, trashed)
            throw restored.error
        }
        await Workers.Opfs.delete(deletedPath(uuid))
    })

    export const loadTrashedIds = async (): Promise<Array<UUID.String>> =>
        TrashList.read(Workers.Opfs, TrashPath)

    const deletedPath = (uuid: UUID.Bytes): string => `${DeletedFolder}/${UUID.toString(uuid)}`

    const withDeletionLock = async <T>(operation: Provider<Promise<T>>): Promise<T> =>
        isDefined(navigator.locks) ? await navigator.locks.request("opendaw-deleted-projects", operation) : operation()

    const readFiles = async (path: string, exclude = "") => {
        const entries = await Workers.Opfs.list(path)
        return Promise.all(entries.filter(entry => entry.kind === "file" && entry.name !== exclude)
            .map(async ({name}) => ({name, bytes: await Workers.Opfs.read(`${path}/${name}`)})))
    }

    const pruneDeletedProjects = async () => {
        const entries = await Workers.Opfs.list(DeletedFolder)
        const now = Date.now()
        const remaining = await Promise.all(entries.filter(entry => entry.kind === "directory")
            .map(async ({name}) => {
                const uuid = UUID.parse(name)
                const path = deletedPath(uuid)
                const expiry = `${path}/${ExpiryFile}`
                const expiresAt = await Workers.Opfs.exists(expiry)
                    ? Number(new TextDecoder().decode(await Workers.Opfs.read(expiry)))
                    : 0
                if (expiresAt > now) {return [{uuid, expiresAt}]}
                await Workers.Opfs.delete(path)
                return []
            }))
        return remaining.flat()
    }
}
