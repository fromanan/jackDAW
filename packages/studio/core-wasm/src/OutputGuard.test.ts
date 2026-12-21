import {expect, it} from "vitest"
import {OutputGuard} from "./OutputGuard"

it("isolates non-finite output without limiting valid transients", () => {
    const guard = new OutputGuard()
    const output = [new Float32Array(4), new Float32Array(4)]
    const left = Float32Array.of(2, NaN, Infinity, -Infinity)
    const right = Float32Array.of(1, 0, -1, -1.5)
    guard.copy(left, right, output)
    expect([...output[0]]).toEqual([2, 0, 0, 0])
    expect(output[1]).toEqual(right)
    expect(guard.invalid).toBe(3)
    expect(guard.clipped).toBe(2)
    guard.copy(right, left, [output[0]])
    expect(guard.invalid).toBe(0)
    expect(guard.clipped).toBe(1)
})

it("bridges a discontinuous routing change without dulling ordinary attacks", () => {
    const guard = new OutputGuard()
    const output = [new Float32Array(128)]
    const positive = new Float32Array(128).fill(0.75)
    const negative = new Float32Array(128).fill(-0.75)
    guard.copy(positive, positive, output)
    expect(output[0][0]).toBe(0.75)
    guard.transition()
    guard.copy(negative, negative, output)
    expect(output[0][0]).toBe(0.75)
    expect(output[0][64]).toBe(-0.75)
    for (let frame = 1; frame < 128; frame++) {
        expect(Math.abs(output[0][frame] - output[0][frame - 1])).toBeLessThan(0.025)
    }
    guard.copy(positive, positive, output)
    expect(output[0][0]).toBe(0.75)
})
