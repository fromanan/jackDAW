import {Option, RuntimeNotifier, RuntimeSignal, UUID} from "@opendaw/lib-std"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {AudioRegionBox, NoteEventBox, ProjectMetaBox} from "@opendaw/studio-boxes"
import {
    ProjectEditorState, ProjectMeta, ProjectPaths, ProjectProfile, ProjectSignals, ProjectStorage, Workers
} from "@opendaw/studio-core"
import {AgentLibrary} from "@/script/AgentLibrary"

export namespace MelodyArchive {
    const takes = new WeakMap<ProjectProfile, number>()

    export const capture = async (profile: ProjectProfile): Promise<void> => {
        const {project, contentRevision} = profile
        if (project.isRecording() || project.boxGraph.inTransaction() || takes.get(profile) === contentRevision) {return}
        takes.set(profile, contentRevision)
        await save(project.boxGraph, profile.meta.name).catch(error => {
            if (takes.get(profile) === contentRevision) {takes.delete(profile)}
            warn(error)
        })
    }

    const snapshot = (source: ProjectSkeleton["boxGraph"], name: string) => {
        if (!source.boxes().some(box => box instanceof NoteEventBox || box instanceof AudioRegionBox)) {return Option.None}
        const bytes = ProjectEditorState.encodeProject(source)
        const {boxGraph} = ProjectSkeleton.decode(bytes.slice().buffer)
        const box = boxGraph.boxes().find(entry => entry instanceof ProjectMetaBox)
        const now = new Date()
        const stamp = now.toLocaleString("en-US", {timeZone: "America/New_York", timeZoneName: "short"})
        const meta = ProjectMeta.init(`${name || "Untitled"} · Take ${stamp}`)
        meta.created = meta.modified = now.toISOString()
        if (box instanceof ProjectMetaBox) {
            boxGraph.beginTransaction()
            box.projectName.setValue(meta.name)
            box.created.setValue(meta.created)
            box.modified.setValue(meta.modified)
            boxGraph.endTransaction()
            meta.artist = box.artist.getValue()
            meta.description = box.description.getValue()
        }
        return Option.wrap({bytes: ProjectEditorState.encodeProject(boxGraph), meta})
    }

    export const save = async (source: ProjectSkeleton["boxGraph"], name: string): Promise<void> => {
        const take = snapshot(source, name)
        if (take.isEmpty()) {return}
        const {bytes, meta} = take.unwrap("take")
        const uuid = UUID.generate()
        await ProjectStorage.withWriteLock(uuid, () => Workers.Opfs.writeBatch(ProjectPaths.projectFolder(uuid), [
            {name: ProjectPaths.ProjectFile, bytes},
            {name: ProjectPaths.ProjectMetaFile, bytes: new TextEncoder().encode(JSON.stringify(meta))}
        ]))
        RuntimeSignal.dispatch(ProjectSignals.StorageUpdated)
        if (!import.meta.env.DEV) {return}
        await AgentLibrary.publish(uuid)
    }

    export const warn = (error: unknown): void => {
        console.warn("Melody archive", error)
        RuntimeNotifier.notify({message: "Could not confirm the archived take. Save a copy manually.", icon: "Warning"})
    }
}
