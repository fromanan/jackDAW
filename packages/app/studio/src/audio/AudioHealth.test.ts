import {describe, expect, it} from "vitest"
import {AudioHealth} from "./AudioHealth"

describe("audio output policy", () => {
    it("accepts only supported profiles and defaults to balanced", () => {
        expect([null, "0", "bad", "8", "20", "40"].map(value => AudioHealth.profile(value).ms))
            .toEqual([20, 20, 20, 8, 20, 40])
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
