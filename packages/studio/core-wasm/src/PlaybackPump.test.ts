import {afterEach, expect, it, vi} from "vitest"
import {PlaybackPump} from "./PlaybackPump"
import {PlaybackRing} from "./PlaybackRing"
import {RenderHealth} from "@opendaw/studio-adapters"

it("primes a new playback in bounded turns before returning to eight-block turns", async () => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    health.primePlayback("play")
    const ring = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    const {channel} = observeChannel()
    const turns: Array<number> = []
    channel.port1.addEventListener("message", () => turns.push(ring.depth))
    ring.pull(audio, audio, 0)
    await PlaybackPump.run(ring, () => ring.depth < 72 && ring.push(audio, audio))
    expect(turns).toEqual([32, 64, 72])
})

it("keeps command turns bounded while filling the larger build reserve", async () => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    health.buildReserve = true
    const ring = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    const {channel} = observeChannel()
    const turns: Array<number> = []
    channel.port1.addEventListener("message", () => turns.push(ring.depth))
    ring.pull(audio, audio, 0)
    await PlaybackPump.run(ring, () => ring.depth < 72 && ring.push(audio, audio))
    expect(turns).toEqual([16, 24, 32, 40, 48, 56, 64, 72])
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

const observeChannel = () => {
    const channel = new MessageChannel()
    const open = vi.fn(function () {return channel})
    vi.stubGlobal("MessageChannel", open)
    const closeReader = vi.spyOn(channel.port1, "close")
    const closeWriter = vi.spyOn(channel.port2, "close")
    return {channel, open, closeReader, closeWriter}
}

it("primes sixteen blocks then yields every eight blocks to pending commands", async () => {
    const ring = new PlaybackRing(new SharedArrayBuffer(PlaybackRing.bytes))
    const audio = new Float32Array(PlaybackRing.frames)
    const {channel, open, closeReader, closeWriter} = observeChannel()
    const turns: Array<number> = []
    const commands: Array<number> = []
    const applied: Array<number> = []
    channel.port1.addEventListener("message", () => {
        turns.push(ring.depth)
        applied.push(...commands.splice(0))
    })
    const pump = PlaybackPump.run(ring, () => {
        if (ring.depth === 24) {return false}
        if (ring.depth % 8 === 0) {commands.push(ring.depth)}
        if (ring.depth === 16) {expect(applied).toEqual([0, 8])}
        return ring.push(audio, audio)
    })
    expect(open).not.toHaveBeenCalled()
    ring.pull(audio, audio, 8192)
    await pump
    expect(turns).toEqual([16, 24])
    expect(applied).toEqual([0, 8, 16])
    expect(open).toHaveBeenCalledTimes(1)
    expect(closeReader).toHaveBeenCalledTimes(1)
    expect(closeWriter).toHaveBeenCalledTimes(1)
})

it("closes both ports and surfaces a render failure", async () => {
    const ring = new PlaybackRing(new SharedArrayBuffer(PlaybackRing.bytes))
    const audio = new Float32Array(PlaybackRing.frames)
    ring.pull(audio, audio, 0)
    const {closeReader, closeWriter} = observeChannel()
    await expect(PlaybackPump.run(ring, () => {throw new Error("DSP failure")})).rejects.toThrow("DSP failure")
    expect(closeReader).toHaveBeenCalledTimes(1)
    expect(closeWriter).toHaveBeenCalledTimes(1)
})

it.each([false, true])("bounds depleted catch-up at 32 blocks with build reserve %s", async reserve => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    health.buildReserve = reserve
    const writer = new PlaybackRing(buffer)
    const reader = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    const {channel} = observeChannel()
    const turns: Array<number> = []
    let rendered = 0
    channel.port1.addEventListener("message", () => turns.push(rendered))
    reader.pull(audio, audio, 0)
    await PlaybackPump.run(writer, () => {
        if (rendered >= 33) {return false}
        writer.push(audio, audio)
        writer.discardBuffered()
        reader.pull(audio, audio, ++rendered * PlaybackRing.frames)
        return true
    })
    expect(turns).toEqual([32])
})

it("stops filling at normal capacity when the build ends during a turn", async () => {
    const buffer = new SharedArrayBuffer(RenderHealth.playbackBytes)
    const health = new RenderHealth()
    health.attachPlayback(buffer)
    health.buildReserve = true
    const ring = new PlaybackRing(buffer)
    const audio = new Float32Array(PlaybackRing.frames)
    ring.pull(audio, audio, 0)
    while (ring.depth < 30) {ring.push(audio, audio)}
    const depthAtYield: Array<number> = []
    await PlaybackPump.run(ring, () => {
        if (depthAtYield.length > 0) {return false}
        expect(ring.depth).toBeLessThan(32)
        ring.push(audio, audio)
        if (ring.depth === 32) {
            health.buildReserve = false
            queueMicrotask(() => {
                depthAtYield.push(ring.depth)
                for (let block = 1; block <= 4; block++) {ring.pull(audio, audio, block * PlaybackRing.frames)}
            })
        }
        return true
    })
    expect(depthAtYield).toEqual([32])
})
