import {expect, it} from "vitest"
import {RenderHealth} from "@opendaw/studio-adapters"
import {BufferedTransport} from "./BufferedTransport"
import {PlaybackRing} from "./PlaybackRing"

it("protects low queues under heap pressure without extending the transport horizon", () => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const host = new RenderHealth()
    host.attachPlayback(buffer)
    const worker = new RenderHealth(host.buffer)
    const ring = new PlaybackRing(buffer)
    const transport = new BufferedTransport(ring)
    const audio = new Float32Array(PlaybackRing.frames)
    host.heapPressure = true
    expect(worker.heapPressure).toBe(true)
    expect(worker.pressure).toBe(false)
    expect(ring.target).toBe(32)
    for (let block = 0; block < 23; block++) {transport.push(audio, audio)}
    expect(transport.reduceAnalysis(false, worker.heapPressure)).toBe(true)
    transport.push(audio, audio)
    expect(transport.reduceAnalysis(false, worker.heapPressure)).toBe(false)
    host.buildReserve = true
    host.heapPressure = false
    expect(worker.heapPressure).toBe(false)
    expect(ring.target).toBe(ring.limit)
    host.buildReserve = false
    expect(ring.target).toBe(32)
})

it("reduces analysis only during recovery from a depleted live queue", () => {
    const ring = new PlaybackRing(new SharedArrayBuffer(PlaybackRing.bytes))
    const transport = new BufferedTransport(ring)
    const audio = new Float32Array(PlaybackRing.frames)
    const fill = (depth: number) => {
        while (ring.depth < depth) {transport.push(audio, audio)}
    }
    expect(transport.reduceAnalysis(true)).toBe(false)
    fill(24)
    expect(transport.reduceAnalysis(true)).toBe(false)
    for (let block = 0; block < 16; block++) {ring.pull(audio, audio, block * PlaybackRing.frames)}
    expect(transport.reduceAnalysis(true)).toBe(true)
    fill(23)
    expect(transport.reduceAnalysis(true)).toBe(true)
    fill(24)
    expect(transport.reduceAnalysis(true)).toBe(false)
    expect(transport.discard()).toBe(true)
    ring.pull(audio, audio, 16 * PlaybackRing.frames)
    expect(transport.reduceAnalysis(true)).toBe(false)
    fill(24)
    expect(transport.reduceAnalysis(true)).toBe(false)
    expect(transport.reduceAnalysis(false)).toBe(false)
    for (let block = 17; block < 33; block++) {ring.pull(audio, audio, block * PlaybackRing.frames)}
    expect(transport.reduceAnalysis(true)).toBe(false)
})

it("preserves published events until their audio has left the queue", () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new BufferedTransport(new PlaybackRing(buffer))
    const reader = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    for (let block = 0; block < PlaybackRing.capacity; block++) {
        if (block === 3 || block === 7) {writer.protectBlock()}
        writer.push(audio.fill(block + 1), audio)
    }
    for (let block = 0; block < 8; block++) {
        expect(writer.discard()).toBe(false)
        reader.pull(audio, audio, block * PlaybackRing.frames)
        expect(audio[127]).toBe(block + 1)
        writer.push(audio.fill(100), audio)
    }
    expect(writer.discard()).toBe(true)
    reader.pull(audio, audio, 8 * PlaybackRing.frames)
    expect(audio[127]).toBe(0)
    expect(reader.depth).toBe(0)
    expect(reader.gaps).toBe(0)
    expect(writer.discard()).toBe(false)
})

it("retains a protected block written after an unacknowledged seek", () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new BufferedTransport(new PlaybackRing(buffer))
    const reader = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    writer.push(audio.fill(1), audio)
    expect(writer.discard()).toBe(true)
    writer.protectBlock()
    for (let block = 0; block < 16; block++) {writer.push(audio.fill(2), audio)}
    expect(writer.discard()).toBe(false)
    reader.pull(audio, audio, 0)
    expect(reader.depth).toBe(16)
    expect(writer.discard()).toBe(false)
    reader.pull(audio, audio, PlaybackRing.frames)
    expect(audio[127]).toBe(2)
    expect(writer.discard()).toBe(true)
})
