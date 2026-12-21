import {expect, it} from "vitest"
import {RenderHealth} from "./RenderHealth"

it("shares counters and bounds unread timings without blocking the producer", () => {
    const reader = new RenderHealth()
    const writer = new RenderHealth(reader.buffer)
    reader.adaptive = true
    expect(writer.adaptive).toBe(true)
    writer.publish(1, 256, 5, 2, 1)
    writer.publish(4, 256, 5, 0, 0)
    expect(reader.read(2)).toMatchObject({meanMs: 2.5, peakMs: 4, missed: 1, voices: 5, invalid: 1, clipped: 2})
    for (let index = 0; index < 4096; index++) {writer.publish(0, 320, 0, 0, 0)}
    expect(reader.read(2)).toMatchObject({meanMs: null, peakMs: null, missed: null, overwritten: 2048, growths: 1})
    expect(reader.read(2).blocks).toBe(0)
})

it("accounts for thirty minutes of simulated playback with periodic deadline misses", () => {
    const reader = new RenderHealth()
    const writer = new RenderHealth(reader.buffer)
    for (let second = 0; second < 1800; second++) {
        for (let block = 0; block < 375; block++) {writer.publish(block === 0 ? 3 : 0.5, 256, 128, 0, 0)}
        const report = reader.read(128 / 48)
        expect(report.blocks).toBe(375)
        expect(report.missed).toBe(1)
        expect(report.voices).toBe(128)
        expect(report.overwritten).toBe(0)
    }
})
