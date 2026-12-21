import {expect, it, vi} from "vitest"
import {Provider, UUID} from "@opendaw/lib-std"
import {ProjectSkeleton, TrackType} from "@opendaw/studio-adapters"
import {NoteEventBox, NoteEventCollectionBox, NoteRegionBox, TrackBox} from "@opendaw/studio-boxes"
import {MelodyArchive} from "./MelodyArchive"

vi.mock("@/script/AgentLibrary", () => ({AgentLibrary: {publish: vi.fn()}}))
const writes = vi.hoisted(() => vi.fn())
vi.mock("@opendaw/studio-core", async () => ({
    Workers: {Opfs: {writeBatch: writes}},
    ProjectStorage: {withWriteLock: (uuid: UUID.Bytes, write: Provider<Promise<void>>) => write()},
    ProjectPaths: {projectFolder: UUID.toString, ProjectFile: "project.od", ProjectMetaFile: "meta.json"},
    ProjectSignals: {StorageUpdated: "storage"},
    ...await import("../../../../studio/core/src/project/ProjectEditorState"),
    ...await import("../../../../studio/core/src/project/ProjectMeta")
}))

it("keeps separate editable takes and skips empty projects", async () => {
    const {boxGraph, mandatoryBoxes: {primaryAudioUnitBox}} = ProjectSkeleton.empty({createDefaultUser: true, createOutputMaximizer: false})
    await MelodyArchive.save(boxGraph, "Test")
    expect(writes).not.toHaveBeenCalled()
    boxGraph.beginTransaction()
    const collection = NoteEventCollectionBox.create(boxGraph, UUID.generate())
    const track = TrackBox.create(boxGraph, UUID.generate(), box => {
        box.type.setValue(TrackType.Notes)
        box.tracks.refer(primaryAudioUnitBox.tracks)
        box.target.refer(primaryAudioUnitBox)
    })
    NoteRegionBox.create(boxGraph, UUID.generate(), box => {
        box.duration.setValue(3840)
        box.loopDuration.setValue(3840)
        box.regions.refer(track.regions)
        box.events.refer(collection.owners)
    })
    const note = NoteEventBox.create(boxGraph, UUID.generate(), box => {
        box.events.refer(collection.events)
        box.pitch.setValue(60)
        box.duration.setValue(960)
    })
    boxGraph.endTransaction()
    await MelodyArchive.save(boxGraph, "Test")
    boxGraph.beginTransaction()
    note.pitch.setValue(67)
    boxGraph.endTransaction()
    await MelodyArchive.save(boxGraph, "Test")
    expect(writes).toHaveBeenCalledTimes(2)
    expect(writes.mock.calls[0][0]).not.toBe(writes.mock.calls[1][0])
    const pitches = writes.mock.calls.map(([, entries]) => {
        const [project, metadata] = entries
        expect(project.name).toBe("project.od")
        expect(metadata.name).toBe("meta.json")
        expect(JSON.parse(new TextDecoder().decode(metadata.bytes)).name).toContain("Test")
        return ProjectSkeleton.decode(project.bytes.slice().buffer).boxGraph
            .findBox<NoteEventBox>(note.address.uuid).unwrap("note").pitch.getValue()
    })
    expect(pitches).toEqual([60, 67])
})
