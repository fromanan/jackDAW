import {expect, it} from "vitest"
import {BufferedTransport} from "./BufferedTransport"
import {PlaybackRing} from "./PlaybackRing"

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
