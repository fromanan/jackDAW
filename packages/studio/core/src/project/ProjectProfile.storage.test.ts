import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"
import {isDefined, Option, Terminable, UUID} from "@opendaw/lib-std"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import type {ProjectEnv} from "./ProjectEnv"

if (!isDefined(Reflect.get(globalThis, "AudioWorkletNode"))) {
    Reflect.set(globalThis, "AudioWorkletNode", class {})
}

// a disk with a budget: a write that does not fit keeps the old bytes of a file, or leaves a new one empty
const disk = vi.hoisted(() => ({
    files: new Map<string, Uint8Array>(),
    free: Number.POSITIVE_INFINITY,
    beforeWrite: (_path: string) => Promise.resolve()
}))

vi.mock("../Workers", () => {
    const opfs = {
        write: async (path: string, bytes: Uint8Array) => {
            await disk.beforeWrite(path)
            const previous = disk.files.get(path)?.length ?? 0
            if (bytes.length - previous > disk.free) {
                if (previous === 0) {disk.files.set(path, new Uint8Array(0))}
                throw new DOMException("No space available for this operation", "QuotaExceededError")
            }
            disk.free -= bytes.length - previous
            disk.files.set(path, bytes.slice())
        },
        read: async (path: string) => {
            const bytes = disk.files.get(path)
            if (!isDefined(bytes)) {throw new Error("Missing file")}
            return bytes.slice()
        },
        exists: async (path: string) => Array.from(disk.files.keys()).some(key => key === path || key.startsWith(`${path}/`)),
        delete: async (path: string) => Array.from(disk.files.keys())
            .filter(key => key === path || key.startsWith(`${path}/`))
            .forEach(key => {
                disk.free += disk.files.get(key)?.length ?? 0
                disk.files.delete(key)
            })
    }
    return {Workers: {Opfs: {...opfs, writeBatch: async (
        path: string, entries: ReadonlyArray<{name: string, bytes: Uint8Array}>
    ) => {
        const existed = await opfs.exists(path)
        try {
            for (const {name, bytes} of entries) {await opfs.write(`${path}/${name}`, bytes)}
        } catch (error) {
            if (!existed) {await opfs.delete(path)}
            throw error
        }
    }}}}
})

import {Project} from "./Project"
import {ProjectProfile} from "./ProjectProfile"
import {ProjectMeta} from "./ProjectMeta"
import {ProjectPaths} from "./ProjectPaths"
import {ProjectStorage} from "./ProjectStorage"

const createProfile = (saved: boolean) => {
    const sampleManager = {
        getOrCreate: () => ({data: Option.None, peaks: Option.None, subscribe: () => Terminable.Empty}),
        record: () => {}, invalidate: () => {}, remove: () => {}, register: () => Terminable.Empty
    }
    const env = {
        audioContext: {currentTime: 0, sampleRate: 48000}, audioWorklets: undefined, sampleManager,
        soundfontManager: undefined, sampleService: undefined, soundfontService: undefined
    } as unknown as ProjectEnv
    const project = Project.fromSkeleton(env, ProjectSkeleton.empty({createDefaultUser: true, createOutputMaximizer: false}))
    return new ProjectProfile(UUID.generate(), project, ProjectMeta.init("Song"), Option.None, saved)
}
const filesOf = (uuid: UUID.Bytes) => Array.from(disk.files.keys())
    .filter(path => path.startsWith(ProjectPaths.projectFolder(uuid)))

describe("ProjectProfile storage", () => {
    beforeEach(() => {
        disk.files.clear()
        disk.beforeWrite = () => Promise.resolve()
        disk.free = Number.POSITIVE_INFINITY
        vi.spyOn(console, "warn").mockImplementation(() => {})
        vi.spyOn(console, "debug").mockImplementation(() => {})
    })
    afterEach(() => vi.restoreAllMocks())

    it("leaves nothing behind when the first save of a project does not fit", async () => {
        const profile = createProfile(false)
        disk.free = 10
        await expect(profile.saveAs(profile.meta)).rejects.toThrow("No space")
        expect(filesOf(profile.uuid)).toEqual([])
    })

    it("writes project metadata after the project and caches editor state separately", async () => {
        const profile = createProfile(false)
        await profile.saveAs(profile.meta)
        expect(Array.from(disk.files.keys()).filter(path => path.startsWith(ProjectPaths.projectFolder(profile.uuid))))
            .toEqual([ProjectPaths.projectFile(profile.uuid), ProjectPaths.projectMeta(profile.uuid),
                ProjectPaths.projectEditor(profile.uuid)])
    })

    it("caches editor-only changes without changing the project file or its save date", async () => {
        const profile = createProfile(false)
        await profile.saveAs(profile.meta)
        const path = ProjectPaths.projectFile(profile.uuid)
        const projectBytes = disk.files.get(path)
        const savedModified = profile.lastSavedModified
        const user = profile.project.userInterfaceBoxes[0]
        profile.project.editing.modify(() => user.mixerAudioEffectsCollapsed.setValue(true), false)
        profile.project.editing.modify(() => profile.project.rootBox.pianoMode.noteLabels.setValue(true))
        expect(profile.hasUnsavedChanges()).toBe(false)
        expect(profile.hasUncachedEditorState()).toBe(true)
        await profile.cacheEditorState()
        expect(disk.files.get(path)).toBe(projectBytes)
        expect(profile.lastSavedModified).toBe(savedModified)
        expect(profile.hasUncachedEditorState()).toBe(false)
        const buffer = await ProjectStorage.loadProject(profile.uuid)
        expect(ProjectSkeleton.decode(buffer).mandatoryBoxes.userInterfaceBoxes[0]
            .mixerAudioEffectsCollapsed.getValue()).toBe(false)
        const local = await ProjectStorage.loadLocalSkeleton(profile.uuid, buffer, savedModified)
        expect(local.mandatoryBoxes.userInterfaceBoxes[0].mixerAudioEffectsCollapsed.getValue()).toBe(true)
        expect(local.mandatoryBoxes.rootBox.pianoMode.noteLabels.getValue()).toBe(true)
        expect(ProjectSkeleton.decode(buffer).mandatoryBoxes.rootBox.pianoMode.noteLabels.getValue()).toBe(false)
    })

    it("clears material dirty state after undo even when the editor state differs", async () => {
        const profile = createProfile(false)
        await profile.saveAs(profile.meta)
        const user = profile.project.userInterfaceBoxes[0]
        profile.project.editing.modify(() => profile.project.primaryAudioBusBox.label.setValue("New output"))
        profile.project.editing.modify(() => user.mixerMidiEffectsCollapsed.setValue(true))
        expect(profile.hasUnsavedChanges()).toBe(true)
        profile.project.editing.undo()
        expect(profile.hasUnsavedChanges()).toBe(true)
        profile.project.editing.undo()
        expect(profile.hasUnsavedChanges()).toBe(false)
        profile.project.editing.modify(() => user.mixerAudioEffectsCollapsed.setValue(true))
        expect(profile.hasUnsavedChanges()).toBe(false)
        const originalName = profile.meta.name
        profile.updateMetaData("name", "New name")
        expect(profile.hasUnsavedChanges()).toBe(true)
        profile.updateMetaData("name", originalName)
        expect(profile.hasUnsavedChanges()).toBe(false)
    })

    it("ignores no-ops, reverted covers and editor changes across a draft reload", async () => {
        const profile = createProfile(false)
        const original = new Uint8Array([1, 2, 3])
        profile.updateCover(Option.wrap(original.buffer))
        const id = profile.coverId
        await profile.saveAs(profile.meta)
        profile.updateModifyDate()
        profile.updateCover(Option.wrap(original.slice().buffer))
        profile.project.editing.modify(() => profile.project.rootBox.pianoMode.noteLabels.setValue(true))
        expect(profile.hasUnsavedChanges()).toBe(false)
        profile.updateCover(Option.None)
        expect(profile.hasUnsavedChanges()).toBe(true)
        profile.updateCover(Option.wrap(original.slice().buffer))
        expect(profile.coverId).toBe(id)
        expect(profile.hasUnsavedChanges()).toBe(false)
        profile.updateCover(Option.wrap(new Uint8Array([4, 5, 6]).buffer))
        const label = profile.project.primaryAudioBusBox.label.getValue()
        profile.project.editing.modify(() => profile.project.primaryAudioBusBox.label.setValue("Different"))
        const restored = new ProjectProfile(profile.uuid, profile.project.copy(), ProjectMeta.copy(profile.meta),
            profile.cover, true, Option.wrap(profile.lastSavedModified))
        restored.restoreDraftBaseline(profile.draftBaseline().unwrap("saved content"))
        expect(restored.hasUnsavedChanges()).toBe(true)
        restored.updateCover(Option.wrap(original.slice().buffer))
        expect(restored.hasUnsavedChanges()).toBe(true)
        restored.project.editing.modify(() => restored.project.primaryAudioBusBox.label.setValue(label))
        expect(restored.hasUnsavedChanges()).toBe(false)
        restored.project.editing.undo()
        expect(restored.hasUnsavedChanges()).toBe(true)
    })

    it("tracks real changes on a new project even after a development refresh", () => {
        const profile = createProfile(false)
        profile.updateMetaData("name", "Edited")
        const restored = new ProjectProfile(profile.uuid, profile.project.copy(), ProjectMeta.copy(profile.meta),
            profile.cover, false, Option.None, true)
        restored.restoreDraftBaseline(profile.draftBaseline().unwrap("new project baseline"))
        expect(restored.hasUnsavedChanges()).toBe(true)
        restored.updateMetaData("name", "Song")
        restored.project.editing.modify(() => restored.project.userInterfaceBoxes[0].mixerMidiEffectsCollapsed.setValue(true))
        expect(restored.hasUnsavedChanges()).toBe(false)
    })

    it("autosaves idle edits only after the project has a first save", async () => {
        const now = vi.spyOn(performance, "now").mockReturnValue(0)
        const profile = createProfile(false)
        profile.updateMetaData("name", "First edit")
        now.mockReturnValue(6_000)
        await profile.autosave(() => true)
        expect(filesOf(profile.uuid)).toEqual([])
        await profile.saveAs(profile.meta)
        profile.updateMetaData("name", "Second edit")
        await profile.autosave(() => true)
        expect(profile.hasUnsavedChanges()).toBe(true)
        now.mockReturnValue(12_000)
        vi.spyOn(profile.project, "isRecording").mockReturnValueOnce(true)
        await profile.autosave(() => true)
        expect(profile.hasUnsavedChanges()).toBe(true)
        vi.spyOn(profile.project.engine.isPlaying, "getValue").mockReturnValueOnce(true)
        await profile.autosave(() => true)
        expect(profile.hasUnsavedChanges()).toBe(true)
        await profile.autosave(() => false)
        expect(profile.hasUnsavedChanges()).toBe(true)
        await profile.autosave(() => true)
        expect(profile.hasUnsavedChanges()).toBe(false)
        const metadata = disk.files.get(ProjectPaths.projectMeta(profile.uuid))
        expect(JSON.parse(new TextDecoder().decode(metadata)).name).toBe("Second edit")
    })

    it("leaves local edits unsaved when another tab updated the stored project", async () => {
        const now = vi.spyOn(performance, "now").mockReturnValue(0)
        const profile = createProfile(false)
        await profile.saveAs(profile.meta)
        profile.updateMetaData("name", "My edit")
        const path = ProjectPaths.projectMeta(profile.uuid)
        const meta = ProjectMeta.copy(profile.meta)
        meta.modified = "newer"
        const latest = new TextEncoder().encode(JSON.stringify(meta))
        disk.files.set(path, latest)
        now.mockReturnValue(6_000)
        await expect(profile.autosave(() => true)).rejects.toThrow("Project was saved in another tab")
        expect(disk.files.get(path)).toEqual(latest)
        expect(profile.hasUnsavedChanges()).toBe(true)
    })

    it("saves a restored draft back to the original project", async () => {
        const profile = createProfile(false)
        await profile.saveAs(profile.meta)
        const originalPaths = Array.from(disk.files.keys())
        const modified = profile.lastSavedModified
        profile.updateMetaData("name", "Draft edit")
        const restored = new ProjectProfile(profile.uuid, profile.project.copy(), ProjectMeta.copy(profile.meta),
            profile.cover, true, Option.wrap(modified))
        expect(restored.hasUnsavedChanges()).toBe(true)
        await restored.save()
        expect(restored.hasUnsavedChanges()).toBe(false)
        expect(Array.from(disk.files.keys())).toEqual(originalPaths)
        const metadata = disk.files.get(ProjectPaths.projectMeta(profile.uuid))
        expect(JSON.parse(new TextDecoder().decode(metadata)).name).toBe("Draft edit")
    })

    it("keeps a restored draft dirty if the original project has a newer save", async () => {
        const profile = createProfile(false)
        await profile.saveAs(profile.meta)
        const restored = new ProjectProfile(profile.uuid, profile.project.copy(), ProjectMeta.copy(profile.meta),
            profile.cover, true, Option.wrap(profile.lastSavedModified))
        const path = ProjectPaths.projectMeta(profile.uuid)
        const meta = ProjectMeta.copy(profile.meta)
        meta.modified = "newer"
        const latest = new TextEncoder().encode(JSON.stringify(meta))
        disk.files.set(path, latest)
        await expect(restored.save()).rejects.toThrow("Project was saved in another tab")
        expect(restored.hasUnsavedChanges()).toBe(true)
        expect(disk.files.get(path)).toEqual(latest)
    })

    it("keeps edits made during a save dirty and queues the next write", async () => {
        const profile = createProfile(false)
        await profile.saveAs(profile.meta)
        profile.updateMetaData("name", "First edit")
        const started = Promise.withResolvers<void>()
        const release = Promise.withResolvers<void>()
        let writes = 0
        disk.beforeWrite = async path => {
            if (path !== ProjectPaths.projectFile(profile.uuid)) {return}
            writes++
            if (writes === 1) {
                started.resolve()
                await release.promise
            }
        }
        const saving = profile.save()
        await started.promise
        profile.updateMetaData("name", "During save")
        const verifySnapshot = saving.then(() => expect(profile.hasUnsavedChanges()).toBe(true))
        const nextSave = profile.save()
        expect(writes).toBe(1)
        release.resolve()
        await verifySnapshot
        await nextSave
        expect(writes).toBe(2)
        expect(profile.hasUnsavedChanges()).toBe(false)
        const metadata = disk.files.get(ProjectPaths.projectMeta(profile.uuid))
        expect(JSON.parse(new TextDecoder().decode(metadata)).name).toBe("During save")
    })

    it("keeps the last save of a project when saving it again does not fit", async () => {
        const profile = createProfile(false)
        await profile.saveAs(profile.meta)
        const before = disk.files.get(ProjectPaths.projectFile(profile.uuid))
        const beforePaths = filesOf(profile.uuid)
        profile.updateMetaData("name", "A much longer name than the one before")
        disk.free = 0
        await expect(profile.save()).rejects.toThrow("No space")
        expect(disk.files.get(ProjectPaths.projectFile(profile.uuid))).toEqual(before)
        expect(filesOf(profile.uuid)).toEqual(beforePaths)
    })
})
