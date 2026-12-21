import {expect, it} from "vitest"
import {RackResize} from "./RackResize"

it("scales the editor without magnifying the rack margins", () => {
    expect(RackResize.scale(280)).toBe(1)
    expect(RackResize.scale(336)).toBe(1.25)
    expect(RackResize.scale(504)).toBe(2)
    expect(RackResize.scale(0)).toBe(0.8)
})
