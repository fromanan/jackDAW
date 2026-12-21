import {expect, it, onTestFinished} from "vitest"
import {performance, PerformanceEntry, PerformanceObserver} from "node:perf_hooks"
import {setImmediate} from "node:timers/promises"
import {isDefined, UUID} from "@opendaw/lib-std"
import {RenderQuantum} from "@opendaw/lib-dsp"
import {ProjectSkeleton, TrackType} from "@opendaw/studio-adapters"
import {
    AudioFileBox, AudioRegionBox, AudioUnitBox, TapeDeviceBox, TrackBox, ValueEventCollectionBox
} from "@opendaw/studio-boxes"
import {connectSyncToEngine} from "./helpers/connect-sync"
import {loadFullEngine} from "./helpers/load-full-engine"

const RATE = 48_000
const SOURCE_RATE = 44_100
const TRACKS = 16
const WARMUP = 512
const BLOCKS = 3_000
const SECONDS = 12
const BUDGET_US = RenderQuantum * 1e6 / RATE

const project = () => {
    const {boxGraph, mandatoryBoxes: {rootBox, primaryAudioBusBox}} =
        ProjectSkeleton.empty({createOutputMaximizer: false, createDefaultUser: false})
    boxGraph.beginTransaction()
    const file = AudioFileBox.create(boxGraph, UUID.generate(), box => {
        box.startInSeconds.setValue(0)
        box.endInSeconds.setValue(SECONDS)
        box.fileName.setValue("stereo-probe")
    })
    for (let index = 0; index < TRACKS; index++) {
        const unit = AudioUnitBox.create(boxGraph, UUID.generate(), box => {
            box.collection.refer(rootBox.audioUnits)
            box.output.refer(primaryAudioBusBox.input)
            box.index.setValue(index + 1)
        })
        TapeDeviceBox.create(boxGraph, UUID.generate(), box => box.host.refer(unit.input))
        const track = TrackBox.create(boxGraph, UUID.generate(), box => {
            box.type.setValue(TrackType.Audio)
            box.enabled.setValue(true)
            box.index.setValue(0)
            box.target.refer(unit)
            box.tracks.refer(unit.tracks)
        })
        const events = ValueEventCollectionBox.create(boxGraph, UUID.generate())
        AudioRegionBox.create(boxGraph, UUID.generate(), box => {
            box.position.setValue(0)
            box.duration.setValue(38_400)
            box.loopDuration.setValue(38_400)
            box.gain.setValue(-30)
            box.regions.refer(track.regions)
            box.file.refer(file)
            box.events.refer(events.owners)
        })
    }
    boxGraph.endTransaction()
    return boxGraph
}

it("measures warm release WASM render deadlines with simultaneous stereo resampling", async () => {
    const {engine, memory} = await loadFullEngine(RATE)
    const sync = connectSyncToEngine(engine, memory, project())
    try {
        await sync.settle()
        expect(engine.bind()).toBe(0)
        await sync.settle()
        engine.set_metronome_enabled(0)
        const frames = SOURCE_RATE * SECONDS
        const handle = engine.sample_take_request(engine.input_reserve(16))
        expect(handle).toBeGreaterThanOrEqual(0)
        const pointer = engine.sample_allocate(handle, frames * 2 * Float32Array.BYTES_PER_ELEMENT)
        const sample = new Float32Array(memory.buffer, pointer, frames * 2)
        for (let frame = 0; frame < frames; frame++) {
            sample[frame] = Math.sin(frame * 2 * Math.PI * 440 / SOURCE_RATE) * 0.5
            sample[frames + frame] = Math.sin(frame * 2 * Math.PI * 659 / SOURCE_RATE) * 0.5
        }
        engine.sample_set_ready(handle, frames, 2, SOURCE_RATE)
        await sync.settle()
        engine.stop()
        engine.play()
        const beforeWarmup = memory.buffer.byteLength
        for (let block = 0; block < WARMUP; block++) {engine.render()}
        const before = memory.buffer.byteLength
        const liveBefore = engine.heap_used() >>> 0
        const allocations = engine.heap_total_allocations?.()
        const allocatedBytes = engine.heap_total_allocated_bytes?.()
        const times = new Float64Array(BLOCKS)
        const starts = new Float64Array(BLOCKS)
        const collections: Array<PerformanceEntry> = []
        const observer = new PerformanceObserver(list => collections.push(...list.getEntries()))
        let output = new Float32Array(memory.buffer, engine.output_ptr(), RenderQuantum * 2)
        let exceeded = 0
        let weakestChannelEnergy = Infinity
        const render = (block: number) => {
            const start = performance.now()
            engine.render()
            const elapsed = (performance.now() - start) * 1000
            starts[block] = start
            times[block] = elapsed
            if (elapsed > BUDGET_US) {exceeded++}
            const offset = engine.output_ptr()
            if (output.buffer !== memory.buffer || output.byteOffset !== offset) {
                output = new Float32Array(memory.buffer, offset, RenderQuantum * 2)
            }
            for (let channel = 0; channel < 2; channel++) {
                let energy = 0
                for (let frame = 0; frame < RenderQuantum; frame++) {
                    const value = output[channel * RenderQuantum + frame]
                    energy += value * value
                }
                if (!Number.isFinite(energy)) {throw new Error(`Invalid audio at block ${block}, channel ${channel}`)}
                weakestChannelEnergy = Math.min(weakestChannelEnergy, energy)
            }
        }
        onTestFinished(() => observer.disconnect())
        observer.observe({entryTypes: ["gc"]})
        for (let block = 0; block < BLOCKS; block++) {render(block)}
        const after = memory.buffer.byteLength
        const liveAfter = engine.heap_used() >>> 0
        const allocationCount = isDefined(allocations) ? Number(engine.heap_total_allocations() - allocations) : "unavailable"
        const bytes = isDefined(allocatedBytes) ? Number(engine.heap_total_allocated_bytes() - allocatedBytes) : "unavailable"
        await setImmediate()
        await setImmediate()
        collections.push(...observer.takeRecords())
        observer.disconnect()
        const end = (block: number) => starts[block] + times[block] / 1000
        const gc = collections.filter(entry => entry.startTime < end(BLOCKS - 1) &&
            entry.startTime + entry.duration > starts[0])
        let gcOverlaps = 0
        let outsideExceeded = 0
        let maxOutsideUs = 0
        for (let block = 0; block < BLOCKS; block++) {
            if (times[block] > BUDGET_US && gc.some(entry => entry.startTime < end(block) &&
                entry.startTime + entry.duration > starts[block])) {gcOverlaps++}
            if (block === 0) {continue}
            const outsideUs = (starts[block] - end(block - 1)) * 1000
            if (outsideUs > BUDGET_US) {outsideExceeded++}
            maxOutsideUs = Math.max(maxOutsideUs, outsideUs)
        }
        times.sort()
        const percentile = (fraction: number) => Number(times[Math.ceil(fraction * BLOCKS) - 1].toFixed(2))
        process.stdout.write(JSON.stringify({
            tracks: TRACKS, sampleRate: RATE, quantum: RenderQuantum, warmup: WARMUP, blocks: BLOCKS,
            renderUs: {p50: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99), max: percentile(1)},
            budgetUs: BUDGET_US, exceeded, memoryBytes: {beforeWarmup, before, after}, weakestChannelEnergy,
            nodeGc: {events: gc.length, overrunsOverlappingGc: gcOverlaps}, outsideExceeded, maxOutsideUs,
            heap: {liveBefore, liveAfter, allocationCount, bytes}
        }) + "\n")
        expect(weakestChannelEnergy).toBeGreaterThan(0)
        if (isDefined(allocations) && isDefined(allocatedBytes)) {
            expect(allocations).toBeGreaterThan(0n)
            expect(allocatedBytes).toBeGreaterThan(0n)
            expect(allocationCount).toBe(0)
            expect(bytes).toBe(0)
        }
    } finally {
        sync.close()
    }
}, 120_000)
