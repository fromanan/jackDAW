import {expect, it} from "vitest"
import {HRClock} from "./HRClock"

it("uses the native receiver even when the shared clock is idle", () => {
    const native = {time: 0, now() {return this.time}}
    const clock = new HRClock(new SharedArrayBuffer(8), native)
    expect(clock.end()).toBe(0)
    clock.start()
    native.time = 0.625
    expect(clock.end()).toBe(0.625)
    clock.start()
    native.time = 0.25
    expect(clock.end()).toBe(0)
})

it("ignores stopped, stalled and invalid shared readings and recovers", () => {
    const buffer = new SharedArrayBuffer(8)
    const value = new Float64Array(buffer)
    const clock = new HRClock(buffer)
    for (const [start, end] of [[0, 300], [2, 0], [4, 4], [5, 1], [-1, 5], [6, Infinity], [NaN, 7]]) {
        value[0] = start
        clock.start()
        value[0] = end
        expect(clock.end()).toBe(0)
    }
    value[0] = 10
    clock.start()
    value[0] = 10.125
    expect(clock.end()).toBe(0.125)
})
