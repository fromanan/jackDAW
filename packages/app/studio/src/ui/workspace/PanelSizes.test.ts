import {afterEach, expect, it, vi} from "vitest"
import {PanelSizes} from "./PanelSizes"

afterEach(() => vi.unstubAllGlobals())

it("restores independent sizes and forgets reset heights", () => {
    const entries = new Map<string, string>()
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => entries.get(key),
        setItem: (key: string, value: string) => entries.set(key, value),
        removeItem: (key: string) => entries.delete(key)
    })
    PanelSizes.save("devices", 572)
    PanelSizes.save("editor", 0.4)
    PanelSizes.save("mixer", 0.2)
    expect(PanelSizes.read("devices", 0)).toBe(572)
    expect(PanelSizes.read("editor", 0)).toBe(0.4)
    expect(PanelSizes.read("mixer", 0)).toBe(0.2)
    PanelSizes.save("devices", 0)
    expect(PanelSizes.read("devices", 312)).toBe(312)
})

it("ignores corrupt sizes", () => {
    vi.stubGlobal("localStorage", {getItem: () => "Infinity"})
    expect(PanelSizes.read("devices", 0)).toBe(0)
    expect(PanelSizes.read("editor", 0.3)).toBe(0.3)
})
