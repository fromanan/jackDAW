import {afterEach, expect, it, vi} from "vitest"
import {UUID} from "@opendaw/lib-std"
import {ProjectPosition} from "./ProjectPosition"

afterEach(() => vi.unstubAllGlobals())

it("keeps project viewports and selections separate", () => {
    const host = UUID.toString(UUID.generate())
    const device = UUID.toString(UUID.generate())
    const first = {start: 320, end: 960, top: 143, host, tracks: [host], devices: [device]}
    const second = {...first, start: 0, top: 0, host: null, tracks: [], devices: []}
    const values = new Map([["a", JSON.stringify(first)], ["b", JSON.stringify(second)]])
    vi.stubGlobal("localStorage", {getItem: (key: string) => values.get(key)})
    expect(ProjectPosition.read("a").data).toEqual(first)
    expect(ProjectPosition.read("b").data).toEqual(second)
    expect(ProjectPosition.read("missing").success).toBe(false)
})

it("rejects inverted intervals and malformed box IDs", () => {
    const state = {start: 50, end: 25, top: 0, host: null, tracks: [], devices: []}
    vi.stubGlobal("localStorage", {getItem: () => JSON.stringify(state)})
    expect(ProjectPosition.read("a").success).toBe(false)
    vi.stubGlobal("localStorage", {getItem: () => JSON.stringify({...state, start: 0, tracks: ["invalid"]})})
    expect(ProjectPosition.read("a").success).toBe(false)
})
