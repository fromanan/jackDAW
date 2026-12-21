import {expect, it, vi} from "vitest"
import {PlaybackRing} from "./PlaybackRing"
import {RenderHealth} from "@opendaw/studio-adapters"

it("covers a 154 ms build stall without extending priming or dropping queued samples", () => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    health.buildPressure = true
    health.buildReserve = false
    expect(reader.primeDepth).toBe(16)
    expect(writer.target).toBe(64)
    for (let block = 0; block < writer.target; block++) {
        expect(writer.push(left.fill(block), right.fill(-block))).toBe(true)
    }
    for (let block = 0; block < 58; block++) {
        reader.pull(left, right, block * 128)
        expect(left[127]).toBe(block)
        expect(right[127]).toBe(-block)
    }
    expect(reader.gaps).toBe(0)
    health.playbackProtection = true
    expect(writer.target).toBe(80)
    expect(reader.primeDepth).toBe(16)
    health.playbackProtection = false
    expect(writer.target).toBe(64)
    health.buildReserve = true
    expect(writer.target).toBe(writer.limit)
    health.buildPressure = false
    health.playbackProtection = true
    expect(writer.target).toBe(80)
    health.playbackProtection = false
    expect(writer.target).toBe(32)
    expect(writer.depth).toBe(6)
})

it("holds the first sample through startup and hands off to the current reserve", context => {
    const now = vi.spyOn(performance, "now").mockReturnValue(100)
    context.onTestFinished(() => {now.mockRestore()})
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    health.primePlayback("loading")
    const ring = new PlaybackRing(buffer)
    expect(ring.primeDepth).toBe(120)
    health.primePlayback("play")
    health.buildReserve = false
    expect(ring.primeDepth).toBe(64)
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    expect(ring.target).toBe(128)
    for (let index = 1; index < 64; index++) {
        ring.push(left.fill(index), right.fill(-index))
        ring.pull(left, right, index * 128)
        expect(left[127]).toBe(0)
    }
    ring.push(left.fill(64), right.fill(-64))
    ring.pull(left, right, 64 * 128)
    expect(left[127]).toBe(1)
    expect(right[127]).toBe(-1)
    expect(ring.gaps).toBe(0)
    now.mockReturnValue(3101)
    health.buildReserve = true
    expect(ring.primeDepth).toBe(16)
    expect(ring.target).toBe(256)
    health.buildReserve = false
    expect(ring.target).toBe(32)
    expect(ring.depth).toBe(63)
})

it("expands during a build and drains the reserve in order after publication", () => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const left = new Float32Array(PlaybackRing.frames)
    const right = new Float32Array(PlaybackRing.frames)
    expect(writer.target).toBe(32)
    health.buildReserve = true
    expect(writer.target).toBe(256)
    for (let block = 0; block < writer.target; block++) {
        expect(writer.push(left.fill(block), right.fill(-block))).toBe(true)
    }
    health.buildReserve = false
    expect(writer.target).toBe(32)
    expect(writer.depth).toBe(256)
    for (let block = 0; block < 256; block++) {
        reader.pull(left, right, block * PlaybackRing.frames)
        expect(left[127]).toBe(block)
        expect(right[0]).toBe(-block)
    }
    expect(reader.gaps).toBe(0)
})

it.each([false, true])("parks through surplus reserve until refilling is useful, re-expand %s", async expand => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    health.buildReserve = true
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    reader.pull(audio, audio, 0)
    const capacity = writer.target
    for (let block = 0; block < capacity; block++) {writer.push(audio, audio)}
    const wake = writer.waitForSpace()
    expect(wake).not.toBe("refill")
    health.buildReserve = false
    const notify = vi.spyOn(Atomics, "notify")
    try {
        const surplus = capacity - (expand ? 128 : PlaybackRing.capacity)
        for (let block = 1; block <= surplus; block++) {reader.pull(audio, audio, block * PlaybackRing.frames)}
        expect(notify).not.toHaveBeenCalled()
        if (expand) {health.buildReserve = true}
        for (let block = 1; block <= PlaybackRing.wakeInterval; block++) {
            reader.pull(audio, audio, (surplus + block) * PlaybackRing.frames)
        }
        expect(notify).toHaveBeenCalledTimes(1)
    } finally {
        notify.mockRestore()
    }
    expect(await wake).toBe("ok")
    expect(writer.waitForSpace()).toBe("refill")
    expect(reader.gaps).toBe(0)
})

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
    expect(writer.nextFrame).toBe(PlaybackRing.capacity * 128)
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

it("keeps the write clock continuous through frame and queue counter wrap", () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    new Int32Array(buffer, 0, 2).fill(-8)
    const audio = new Float32Array(PlaybackRing.frames)
    const start = 2 ** 32 - 2 * PlaybackRing.frames
    expect(writer.consumedFrame).toBe(0)
    reader.pull(audio, audio, start - PlaybackRing.frames)
    expect(writer.consumedFrame).toBe(start)
    expect(writer.nextFrame).toBe(start)
    for (let index = 0; index < PlaybackRing.capacity; index++) {writer.push(audio, audio)}
    for (let index = 0; index < PlaybackRing.capacity; index++) {
        reader.pull(audio, audio, start + index * PlaybackRing.frames)
        expect(writer.consumedFrame).toBe(start + (index + 1) * PlaybackRing.frames)
        expect(writer.nextFrame).toBe(start + PlaybackRing.capacity * PlaybackRing.frames)
    }
    reader.pull(audio, audio, start + PlaybackRing.capacity * PlaybackRing.frames)
    expect(writer.nextFrame).toBe(start + (PlaybackRing.capacity + 1) * PlaybackRing.frames)
})

it("publishes frame and consumed block count as one snapshot", () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new PlaybackRing(buffer)
    const state = new Int32Array(buffer, 0, 16)
    const audio = new Float32Array(PlaybackRing.frames)
    for (let index = 0; index < PlaybackRing.capacity; index++) {writer.push(audio, audio)}
    const expected = PlaybackRing.capacity * PlaybackRing.frames
    // Interrupt the consumer after the low frame word, then after publication before releasing the slot.
    Atomics.store(state, 7, PlaybackRing.frames)
    expect(writer.nextFrame).toBe(expected)
    Atomics.store(state, 9, 1)
    Atomics.store(state, 3, 1)
    expect(writer.nextFrame).toBe(expected)
    Atomics.store(state, 1, 1)
    expect(writer.nextFrame).toBe(expected)
    writer.push(audio, audio)
    expect(writer.nextFrame).toBe(expected + PlaybackRing.frames)
})

it("returns the atomic wake promise and never parks with a refill batch already available", async () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    expect(writer.waitForSpace()).toBe("refill")
    for (let index = 0; index < PlaybackRing.capacity; index++) {writer.push(audio, audio)}
    const wake = writer.waitForSpace()
    expect(wake).not.toBe("refill")
    for (let index = 0; index < PlaybackRing.wakeInterval; index++) {
        reader.pull(audio, audio, index * PlaybackRing.frames)
    }
    expect(await wake).toBe("ok")
    expect(writer.depth).toBe(PlaybackRing.capacity - PlaybackRing.wakeInterval)
    expect(writer.waitForSpace()).toBe("refill")
})

it("retains a partial refill across a long underrun without counting extra gaps", () => {
    const ring = new PlaybackRing(new SharedArrayBuffer(PlaybackRing.bytes))
    const left = new Float32Array(PlaybackRing.frames)
    const right = new Float32Array(PlaybackRing.frames)
    const threshold = PlaybackRing.capacity / 2
    for (let block = 0; block < threshold; block++) {ring.push(left.fill(1), right.fill(-1))}
    for (let block = 0; block <= threshold; block++) {ring.pull(left, right, block * PlaybackRing.frames)}
    for (let block = 1; block < threshold; block++) {
        ring.push(left.fill(block), right.fill(-block))
        ring.pull(left, right, (threshold + block) * PlaybackRing.frames)
        expect(left[127]).toBe(0)
        expect(ring.depth).toBe(block)
    }
    ring.push(left.fill(threshold), right.fill(-threshold))
    ring.pull(left, right, threshold * 2 * PlaybackRing.frames)
    expect(left[0]).toBeCloseTo(1 / PlaybackRing.frames)
    expect(right[127]).toBe(-1)
    expect(ring.gaps).toBe(1)
})

it("discards only the old prefix, wakes the parked writer and preserves the new clock across wrap", async () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const state = new Int32Array(buffer, 0, 2)
    state.fill(-8)
    const left = new Float32Array(PlaybackRing.frames)
    const right = new Float32Array(PlaybackRing.frames)
    const threshold = PlaybackRing.capacity / 2
    for (let index = 0; index < threshold; index++) {writer.push(left.fill(1), right.fill(-1))}
    reader.pull(left, right, 0)
    writer.discardBuffered()
    expect(Atomics.load(state, 1)).toBe(-7)
    expect(writer.consumedFrame).toBe(PlaybackRing.frames)
    expect(writer.nextFrame).toBe(2 * PlaybackRing.frames)
    for (let index = 0; index <= threshold; index++) {writer.push(left.fill(2 + index), right.fill(-2 - index))}
    const wake = writer.waitForSpace()
    const next = writer.nextFrame
    reader.pull(left, right, PlaybackRing.frames)
    expect(await wake).toBe("ok")
    expect(left[0]).toBeCloseTo(1, 1)
    expect(right[127]).toBeCloseTo(0)
    expect(writer.depth).toBe(threshold + 1)
    expect(writer.nextFrame).toBe(next)
    reader.pull(left, right, 2 * PlaybackRing.frames)
    expect(left[0]).toBeCloseTo(2 / PlaybackRing.frames)
    expect(right[127]).toBe(-2)
    expect(writer.nextFrame).toBe(next)
    expect(reader.gaps).toBe(0)
})

it("coalesces repeated discontinuities before a suspended consumer resumes", async () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const left = new Float32Array(PlaybackRing.frames)
    const right = new Float32Array(PlaybackRing.frames)
    writer.push(left.fill(1), right.fill(-1))
    writer.discardBuffered()
    while (writer.depth < PlaybackRing.capacity) {writer.push(left.fill(2), right.fill(-2))}
    const wake = writer.waitForSpace()
    writer.discardBuffered()
    expect(writer.depth).toBe(PlaybackRing.capacity)
    reader.pull(left, right, 4096)
    expect(await wake).toBe("ok")
    expect(writer.depth).toBe(0)
    expect(writer.nextFrame).toBe(4096 + PlaybackRing.frames)
    expect(left[0]).toBe(0)
    expect(reader.gaps).toBe(0)
})

it("waits asynchronously for the first device clock on a running context", async () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const observed: Array<number> = []
    const ready = writer.waitForClock().then(() => observed.push(writer.nextFrame))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(observed).toEqual([])
    const frame = 2 ** 32 + 4096
    const audio = new Float32Array(PlaybackRing.frames)
    reader.pull(audio, audio, frame)
    await ready
    expect(observed).toEqual([frame + PlaybackRing.frames])
    expect(writer.gaps).toBe(0)
})

it("accepts an already published clock after a startup discard without requiring another pull", async () => {
    const buffer = new SharedArrayBuffer(PlaybackRing.bytes)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    writer.discardBuffered()
    reader.pull(audio, audio, 8192)
    await writer.waitForClock()
    expect(writer.nextFrame).toBe(8192 + PlaybackRing.frames)
    expect(writer.consumedFrame).toBe(writer.nextFrame)
})

it.each([29, 32])("wakes a writer parked at depth %i when Play raises the priming threshold", async depth => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const left = new Float32Array(PlaybackRing.frames)
    const right = new Float32Array(PlaybackRing.frames)
    reader.pull(left, right, 0)
    for (let index = 0; index < depth; index++) {writer.push(left.fill(index + 1), right.fill(-index - 1))}
    const wake = writer.waitForSpace()
    expect(wake).not.toBe("refill")
    health.primePlayback("play")
    reader.pull(left, right, PlaybackRing.frames)
    expect(await wake).toBe("ok")
    expect(left[0]).toBe(0)
    expect(writer.depth).toBe(depth)
    expect(writer.waitForSpace()).toBe("refill")
    for (let index = depth; index < 64; index++) {writer.push(left.fill(2), right.fill(-2))}
    reader.pull(left, right, 2 * PlaybackRing.frames)
    expect(left[0]).toBe(1)
    expect(right[127]).toBe(-1)
    expect(reader.gaps).toBe(0)
})
