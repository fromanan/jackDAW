import {readFileSync} from "node:fs"
import {UUID} from "@opendaw/lib-std"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {NoteEventBox, NoteEventCollectionBox, NoteRegionBox, TrackBox, VaporisateurDeviceBox} from "@opendaw/studio-boxes"

export const createFixture = () => {
    const bytes = readFileSync("test-files/80s.od")
    const {boxGraph: graph} = ProjectSkeleton.decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
    const boxes = Array.from(graph.boxes())
    const synth = boxes.find(box => box instanceof VaporisateurDeviceBox)
    const unit = synth.host.targetVertex.unwrap("bass unit").box
    const track = boxes.find(box => box instanceof TrackBox && box.target.targetVertex.unwrap("target").box === unit)
    graph.beginTransaction()
    const events = NoteEventCollectionBox.create(graph, UUID.generate())
    NoteEventBox.create(graph, UUID.generate(), box => {
        box.events.refer(events.events)
        box.duration.setValue(15360)
        box.pitch.setValue(57)
        box.velocity.setValue(0.6)
    })
    NoteRegionBox.create(graph, UUID.generate(), box => {
        box.regions.refer(track.regions)
        box.events.refer(events.owners)
        box.duration.setValue(15360)
        box.loopDuration.setValue(15360)
    })
    synth.sustain.setValue(1)
    synth.attack.setValue(0.005)
    synth.cutoff.setValue(16000)
    synth.oscillators.fields()[0].volume.setValue(-12)
    graph.endTransaction()
    return Buffer.from(ProjectSkeleton.encode(graph)).toString("base64")
}
