import {expect, it} from "vitest"
import {PlaybackRing} from "./PlaybackRing"

it("keeps stereo ordered through wraparound and rejects overflow", () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const state = new Int32Array(buffer, 0, 2)
    state.fill(2147483640)
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    for (let index = 0; index < PlaybackRing.capacity; index++) {
        expect(writer.push(left.fill(index), right.fill(-index))).toBe(true)
    }
    expect(writer.push(left, right)).toBe(false)
    for (let index = 0; index < PlaybackRing.capacity; index++) {
        reader.pull(left, right, index * 128)
        expect(left[127]).toBe(index)
        expect(right[0]).toBe(-index)
    }
    expect(writer.depth).toBe(0)
    expect(writer.frame).toBe(PlaybackRing.capacity * 128)
})

it("primes silently and counts a single gap with fades on both sides", async () => {
    const ring = new PlaybackRing(new SharedArrayBuffer(PlaybackRing.bytes))
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    ring.pull(left, right, 0)
    expect(ring.gaps).toBe(0)
    const fill = () => {
        for (let index = 0; index < PlaybackRing.capacity; index++) {ring.push(left.fill(1), right.fill(-1))}
    }
    fill()
    const ready = ring.waitForSpace()
    for (let index = 0; index <= PlaybackRing.capacity; index++) {ring.pull(left, right, index * 128)}
    await ready
    expect(left[0]).toBeCloseTo(1, 1)
    expect(right[127]).toBeCloseTo(0)
    ring.pull(left, right, 0)
    expect(left[0]).toBe(0)
    expect(ring.gaps).toBe(1)
    fill()
    ring.pull(left, right, 0)
    expect(left[0]).toBeCloseTo(0, 1)
    expect(right[127]).toBe(-1)
})
