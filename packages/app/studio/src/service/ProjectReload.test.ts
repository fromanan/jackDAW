import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"
import {UUID} from "@opendaw/lib-std"
import {ProjectReload} from "./ProjectReload"

beforeEach(() => {
    const entries = new Map<string, string>()
    vi.stubGlobal("sessionStorage", {
        getItem: (key: string) => entries.get(key) ?? null,
        setItem: (key: string, value: string) => entries.set(key, value),
        removeItem: (key: string) => entries.delete(key)
    })
})

afterEach(() => vi.unstubAllGlobals())

describe("ProjectReload", () => {
    it("remembers the exact project identity across reloads", () => {
        const first = UUID.generate()
        const latest = UUID.generate()
        ProjectReload.remember(first)
        ProjectReload.remember(latest)
        expect(ProjectReload.read().unwrap("open project")).toEqual(latest)
        expect(ProjectReload.read().unwrap("open project")).toEqual(latest)
    })

    it("drops the remembered project on close", () => {
        ProjectReload.remember(UUID.generate())
        ProjectReload.remember(null)
        expect(ProjectReload.read().isEmpty()).toBe(true)
    })
})
