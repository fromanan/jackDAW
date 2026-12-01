import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"
import {isDefined, UUID} from "@opendaw/lib-std"
import {ProjectMeta} from "./ProjectMeta"
import {ProjectPaths} from "./ProjectPaths"
import {ProjectStorage} from "./ProjectStorage"

const disk = vi.hoisted(() => ({
    files: new Map<string, Uint8Array>(),
    beforeBatch: vi.fn()
}))

vi.mock("../Workers", () => ({
    Workers: {Opfs: {
        read: async (path: string) => {
            const bytes = disk.files.get(path)
            if (!isDefined(bytes)) {throw new Error("File is missing")}
            return bytes
        },
        write: async (path: string, bytes: Uint8Array) => {disk.files.set(path, bytes)},
        writeBatch: async (path: string, entries: ReadonlyArray<{name: string, bytes: Uint8Array}>) => {
            disk.beforeBatch(path)
            entries.forEach(({name, bytes}) => disk.files.set(`${path}/${name}`, bytes))
        },
        exists: async (path: string) =>
            Array.from(disk.files.keys()).some(key => key === path || key.startsWith(`${path}/`)),
        delete: async (path: string) => Array.from(disk.files.keys())
            .filter(key => key === path || key.startsWith(`${path}/`))
            .forEach(key => disk.files.delete(key)),
        list: async (path: string) => {
            const children = new Map<string, {name: string, kind: "file" | "directory"}>()
            for (const key of disk.files.keys()) {
                if (!key.startsWith(`${path}/`)) {continue}
                const [name, child] = key.slice(path.length + 1).split("/")
                children.set(name, {name, kind: isDefined(child) ? "directory" : "file"})
            }
            return Array.from(children.values())
        }
    }}
}))

const seedProject = () => {
    const uuid = UUID.generate()
    const meta = ProjectMeta.init("Recovery test")
    disk.files.set(ProjectPaths.projectFile(uuid), Uint8Array.of(1, 2))
    disk.files.set(ProjectPaths.projectMeta(uuid), new TextEncoder().encode(JSON.stringify(meta)))
    disk.files.set(ProjectPaths.projectCover(uuid), Uint8Array.of(3, 4))
    return {uuid, meta}
}

describe("deleted project recovery", () => {
    beforeEach(() => {
        disk.files.clear()
        disk.beforeBatch.mockReset()
        vi.useFakeTimers()
    })
    afterEach(() => vi.useRealTimers())

    it("restores project bytes, metadata and cover under the original ID", async () => {
        const {uuid, meta} = seedProject()
        await ProjectStorage.deleteProject(uuid)
        expect(await ProjectStorage.listProjects()).toEqual([])
        expect(await ProjectStorage.listDeletedProjects()).toMatchObject([{uuid, meta}])
        expect(await ProjectStorage.loadTrashedIds()).toEqual([UUID.toString(uuid)])
        await ProjectStorage.restoreProject(uuid)
        expect(await ProjectStorage.listProjects()).toMatchObject([{uuid, meta}])
        expect(disk.files.get(ProjectPaths.projectFile(uuid))).toEqual(Uint8Array.of(1, 2))
        expect(disk.files.get(ProjectPaths.projectCover(uuid))).toEqual(Uint8Array.of(3, 4))
        expect(await ProjectStorage.listDeletedProjects()).toEqual([])
        expect(await ProjectStorage.loadTrashedIds()).toEqual([])
    })

    it("expires and removes recovery files after seven days", async () => {
        const {uuid} = seedProject()
        await ProjectStorage.deleteProject(uuid)
        const week = 7 * 24 * 60 * 60 * 1000
        vi.setSystemTime(Date.now() + week - 1)
        expect(await ProjectStorage.listDeletedProjects()).toHaveLength(1)
        vi.setSystemTime(Date.now() + 1)
        await ProjectStorage.purgeExpiredProjects()
        expect(await ProjectStorage.listDeletedProjects()).toEqual([])
        expect(Array.from(disk.files.keys())).toEqual([`${ProjectPaths.Folder}/trash.json`])
        await expect(ProjectStorage.restoreProject(uuid)).rejects.toThrow("expired")
    })

    it("leaves the saved project intact if the recovery copy cannot be written", async () => {
        const {uuid} = seedProject()
        disk.beforeBatch.mockImplementationOnce(() => {throw new Error("Disk full")})
        await expect(ProjectStorage.deleteProject(uuid)).rejects.toThrow("Disk full")
        expect(await ProjectStorage.exists(uuid)).toBe(true)
        expect(await ProjectStorage.loadTrashedIds()).toEqual([])
    })

    it("retains the recovery copy for a retry if restoring fails", async () => {
        const {uuid} = seedProject()
        await ProjectStorage.deleteProject(uuid)
        disk.beforeBatch.mockImplementationOnce(() => {throw new Error("Disk full")})
        await expect(ProjectStorage.restoreProject(uuid)).rejects.toThrow("Disk full")
        expect(await ProjectStorage.listDeletedProjects()).toHaveLength(1)
        expect(await ProjectStorage.loadTrashedIds()).toEqual([UUID.toString(uuid)])
    })

    it("keeps explicit storage cleanup permanent", async () => {
        const {uuid} = seedProject()
        await ProjectStorage.deleteProject(uuid, "permanent")
        expect(await ProjectStorage.exists(uuid)).toBe(false)
        expect(await ProjectStorage.listDeletedProjects()).toEqual([])
    })
})
