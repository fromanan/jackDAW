import {describe, expect, it} from "vitest"
import {AudioHealth} from "./AudioHealth"

describe("audio output policy", () => {
    it("keeps single-tab builds responsive unless playback has starved", () => {
        expect(AudioHealth.buildReserve(true, true, false)).toBe(false)
        expect(AudioHealth.buildReserve(true, true, true)).toBe(true)
        expect(AudioHealth.buildReserve(true, false, false)).toBe(true)
        expect(AudioHealth.buildReserve(false, false, true)).toBe(true)
        expect(AudioHealth.buildReserve(false, true, true)).toBe(true)
        expect(AudioHealth.buildReserve(false, true, false)).toBe(false)
    })
    it("keeps pressure protection active through heap fluctuations until collection", () => {
        expect(AudioHealth.heapPressure(false, 69, 100)).toBe(false)
        expect(AudioHealth.heapPressure(false, 70, 100)).toBe(true)
        expect(AudioHealth.heapPressure(true, 60, 100)).toBe(true)
        expect(AudioHealth.heapPressure(true, 59, 100)).toBe(false)
        expect(AudioHealth.heapPressure(true, NaN, 100)).toBe(false)
        expect(AudioHealth.heapPressure(true, 1, 0)).toBe(false)
    })
    it("requests low latency by default and preserves saved profiles", () => {
        expect([null, "0", "bad", "8", "20", "40"].map(value => AudioHealth.profile(value).ms))
            .toEqual([8, 20, 20, 8, 20, 40])
    })
    it("detects buffered gaps independently of browser underruns without double counting", () => {
        expect(AudioHealth.pressureSpike(1000, null, null, 10, 13)).toBe(true)
        expect(AudioHealth.pressureSpike(1000, 4, 4, 1, 5)).toBe(true)
        expect(AudioHealth.pressureSpike(1000, 4, 7, null, null)).toBe(true)
        expect(AudioHealth.pressureSpike(1000, 4, 6, 7, 9)).toBe(false)
    })
    it("ignores stale samples, new counters and resets", () => {
        expect(AudioHealth.pressureSpike(3000, 0, 6, 0, 8)).toBe(false)
        expect(AudioHealth.pressureSpike(-1, 0, 6, 0, 8)).toBe(false)
        expect(AudioHealth.pressureSpike(1000, null, 6, null, 8)).toBe(false)
        expect(AudioHealth.pressureSpike(1000, 6, 0, 8, 0)).toBe(false)
    })
    it("requires three consecutive high readings from a running context", () => {
        const check = AudioHealth.latencyMonitor()
        const samples = [48, 25, 48, null, 48, NaN, 48, 48, 48, 48, 48, 48, 24]
        expect(samples.map((ms, index) => check(ms, 25, index * 1000 + (index >= 9 ? 4000 : 0), index !== 7)))
            .toEqual(samples.map((_, index) => index === 11))
    })
    it("discards dropout history across invalid readings", () => {
        const check = AudioHealth.monitor()
        for (const [index, count] of [0, 1, 2, NaN, 4, 5, 6].entries()) {
            expect(check(count, index * 1000, true)).toBe(false)
        }
    })
    it("warns once for repeated bad intervals, not a burst or stale idle counts", () => {
        const check = AudioHealth.monitor()
        expect(check(17, 0, false)).toBe(false)
        expect(check(20, 1000, true)).toBe(false)
        expect(check(30, 2000, true)).toBe(false)
        expect(check(31, 3000, true)).toBe(false)
        expect(check(32, 4000, true)).toBe(true)
        expect(check(33, 5000, true)).toBe(false)
    })
    it("resets on pause, counter rollback and background gaps", () => {
        const check = AudioHealth.monitor()
        const counts = [0, 1, 2, 0, 1, 2, 3, 4, 5, 6, 7, 8]
        counts.forEach((count, index) => {
            expect(check(count, index * 1000 + (index > 5 ? 5000 : 0), index !== 9)).toBe(false)
        })
    })
    it("expires isolated glitches during a sustained run", () => {
        const check = AudioHealth.monitor()
        for (let second = 0; second < 600; second++) {
            expect(check(Math.floor(second / 20), second * 1000, true)).toBe(false)
        }
    })
})

it("allows one recovery and keeps recording, editing and repeated failures safe", () => {
    const decide = AudioHealth.recovery()
    expect(decide(0, false, false)).toBe("manual")
    expect(decide(1, true, true)).toBe("manual")
    expect(decide(2, true, false)).toBe("restart")
    expect(decide(30000, true, false)).toBe("safe")
    expect(decide(60002, true, false)).toBe("restart")
})
