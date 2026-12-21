import {expect, it} from "vitest"
import {SampleStreamHost} from "./SampleStreamHost"

it("keeps both playback and seek pages when the reduced memory budget allows", () => {
    expect(SampleStreamHost.capacity(64, 8, 0.5)).toBe(16)
    expect(SampleStreamHost.capacity(64, 8, 0.72)).toBe(10)
    expect(SampleStreamHost.capacity(64, 8, 0.86)).toBe(10)
    expect(SampleStreamHost.capacity(32, 8, 0.86)).toBe(8)
    expect(SampleStreamHost.capacity(32, 9, 0.86)).toBe(7)
    expect(SampleStreamHost.capacity(16, 16, 0.86)).toBe(6)
})
