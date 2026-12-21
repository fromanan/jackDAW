import {describe, expect, it} from "vitest"
import {UUID} from "@opendaw/lib-std"
import {AudioFileBox, AudioRegionBox, AudioUnitBox, TapeDeviceBox, TrackBox, ValueEventCollectionBox} from "@opendaw/studio-boxes"
import {ProjectSkeleton, TrackType} from "@opendaw/studio-adapters"
import {TimeBase} from "@opendaw/lib-dsp"
import {loadFullEngine} from "./helpers/load-full-engine"
import {connectSyncToEngine} from "./helpers/connect-sync"

const buildProject = () => {
    const {boxGraph: source, mandatoryBoxes: {rootBox, primaryAudioBusBox}} =
        ProjectSkeleton.empty({createOutputMaximizer: false, createDefaultUser: false})
    source.beginTransaction()
    const unit = AudioUnitBox.create(source, UUID.generate(), box => {
        box.collection.refer(rootBox.audioUnits)
        box.output.refer(primaryAudioBusBox.input)
        box.index.setValue(1)
    })
    TapeDeviceBox.create(source, UUID.generate(), box => box.host.refer(unit.input))
    const track = TrackBox.create(source, UUID.generate(), box => {
        box.type.setValue(TrackType.Audio)
        box.enabled.setValue(true)
        box.index.setValue(0)
        box.target.refer(unit)
        box.tracks.refer(unit.tracks)
    })
    const file = AudioFileBox.create(source, UUID.generate(), box => {
        box.startInSeconds.setValue(0.0)
        box.endInSeconds.setValue(1.0)
        box.fileName.setValue("synthetic")
    })
    const collection = ValueEventCollectionBox.create(source, UUID.generate())
    AudioRegionBox.create(source, UUID.generate(), box => {
        box.position.setValue(0)
        box.timeBase.setValue(TimeBase.Seconds)
        box.duration.setValue(1.0)
        box.loopDuration.setValue(1.0)
        box.regions.refer(track.regions)
        box.file.refer(file)
        box.events.refer(collection.owners)
    })
    source.endTransaction()
    return source
}

// The largest inter-sample jump in the reconstructed L channel (each quantum is planar [L(half)|R(half)]).
const maxLeftJump = (output: Float32Array, len: number, quanta: number): {jump: number, at: number} => {
    const half = len >>> 1
    const left = new Float32Array(quanta * half)
    for (let q = 0; q < quanta; q++) {left.set(output.subarray(q * len, q * len + half), q * half)}
    let jump = 0, at = -1
    for (let i = 1; i < left.length; i++) {
        const delta = Math.abs(left[i] - left[i - 1])
        if (delta > jump) {jump = delta; at = i}
    }
    return {jump, at}
}

describe("late sample click", () => {
    const QUANTA = 24
    const DELAY_BLOCKS = 5 // the sample only becomes ready after this many blocks of play

    const run = async (readyBeforePlay: boolean) => {
        const source = buildProject()
        const {engine, memory, drainSamples} = await loadFullEngine()
        const sync = connectSyncToEngine(engine, memory, source)
        await sync.settle(); engine.bind(); await sync.settle()
        engine.set_metronome_enabled(0)
        if (readyBeforePlay) {expect(drainSamples()).toBeGreaterThan(0)}
        const len = engine.output_len() >>> 0
        engine.stop(); engine.play()
        const output = new Float32Array(QUANTA * len)
        for (let q = 0; q < QUANTA; q++) {
            if (!readyBeforePlay && q === DELAY_BLOCKS) {expect(drainSamples()).toBeGreaterThan(0)}
            engine.render()
            const outputPtr = engine.output_ptr()
            output.set(new Float32Array(memory.buffer, outputPtr, len), q * len)
        }
        return {output, len}
    }

    it("declicks late arrival without delaying the source or muting the rest of playback", async () => {
        const {output: baseline, len} = await run(true)
        const {output} = await run(false)
        expect(maxLeftJump(baseline, len, QUANTA).jump).toBeLessThan(0.05)
        expect(maxLeftJump(output, len, QUANTA).jump).toBeLessThan(0.05)
        const arrival = DELAY_BLOCKS * len
        expect(output.subarray(0, arrival).every(value => Math.abs(value) < 1e-6)).toBe(true)
        expect(output.subarray(arrival, arrival + len).some(value => Math.abs(value) > 0.001)).toBe(true)
        const steady = (DELAY_BLOCKS + 8) * len
        expect(baseline.subarray(steady).some(value => Math.abs(value) > 0.05)).toBe(true)
        for (let index = steady; index < output.length; index++) {
            expect(output[index]).toBeCloseTo(baseline[index], 4)
        }
    }, 60000)
})
