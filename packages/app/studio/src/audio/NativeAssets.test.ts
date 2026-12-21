import {expect, it} from "vitest"
import {UUID} from "@opendaw/lib-std"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {AudioFileBox, AudioUnitBox, ApparatDeviceBox, WclapDeviceBox, WclapSampleBox} from "@opendaw/studio-boxes"
import {NativeAssets} from "./NativeAssets"

it("orders assets before graph changes and sends only changed script revisions", async () => {
    const {boxGraph, mandatoryBoxes: {rootBox, primaryAudioBusBox}} = ProjectSkeleton.empty({createOutputMaximizer: false, createDefaultUser: false})
    boxGraph.beginTransaction()
    const unit = AudioUnitBox.create(boxGraph, UUID.generate(), box => {
        box.collection.refer(rootBox.audioUnits)
        box.output.refer(primaryAudioBusBox.input)
    })
    const file = AudioFileBox.create(boxGraph, UUID.generate())
    const device = WclapDeviceBox.create(boxGraph, UUID.generate(), box => {
        box.host.refer(unit.audioEffects)
        box.url.setValue("radar")
    })
    WclapSampleBox.create(boxGraph, UUID.generate(), box => {
        box.owner.refer(device.samples)
        box.file.refer(file)
    })
    const script = ApparatDeviceBox.create(boxGraph, UUID.generate(), box => {
        box.host.refer(unit.input)
        box.code.setValue("// @apparat js 1 1\nclass Processor {}")
    })
    boxGraph.endTransaction()
    const packets: Array<Blob | string> = []
    const write = NativeAssets.writer(boxGraph, async () => ({
        frames: [new Float32Array(new SharedArrayBuffer(8))], numberOfChannels: 1, numberOfFrames: 2, sampleRate: 48000
    }), async () => ({files: [{path: "module.wasm", bytes: Uint8Array.of(1)}]}), packet => packets.push(packet))
    const initial = write(new ArrayBuffer(1))
    const edit = write(new ArrayBuffer(1))
    boxGraph.beginTransaction()
    script.code.setValue("// @apparat js 1 2\nclass Processor {}")
    boxGraph.endTransaction()
    await Promise.all([initial, edit, write(new ArrayBuffer(1))])
    const kinds = await Promise.all(packets.map(async packet => {
        if (typeof packet === "string") {return packet}
        const buffer = await packet.arrayBuffer()
        const length = new DataView(buffer).getUint32(0, true)
        return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))).type
    }))
    expect(kinds.slice(0, 3).sort()).toEqual(["bundle", "sample", "script"])
    expect(kinds.slice(3)).toEqual(["snapshot", "start", "edit", "script", "edit"])
})
