import {afterEach, expect, it, vi} from "vitest"
import {LibraryCache} from "./LibraryCache"

afterEach(() => vi.unstubAllGlobals())

it("reopens the saved catalog when the server goes offline", async () => {
    const store = new Map<string, Response>()
    vi.stubGlobal("caches", {open: async () => ({
        put: async (url: string, response: Response) => store.set(url, response),
        match: async (url: string) => store.get(url)?.clone()
    })})
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({name: "Piano"})).mockRejectedValue(new Error("offline"))
    vi.stubGlobal("fetch", fetch)
    expect(await LibraryCache.index("catalog", {})).toEqual({name: "Piano"})
    expect(await LibraryCache.index("catalog", {})).toEqual({name: "Piano"})
    await expect(LibraryCache.index("uncached", {})).rejects.toThrow("offline")
})

it("enforces the preset memory limit and isolates returned buffers", async () => {
    const match = vi.fn(async () => new Response(new Uint8Array([1, 2])))
    vi.stubGlobal("caches", {open: async () => ({match})})
    LibraryCache.configure(1)
    const bytes = await LibraryCache.preset("piano")
    if (bytes instanceof ArrayBuffer) {new Uint8Array(bytes)[0] = 9}
    expect(await LibraryCache.preset("piano")).toEqual(new Uint8Array([1, 2]).buffer)
    expect(match).toHaveBeenCalledTimes(1)
    LibraryCache.configure(0)
    expect(LibraryCache.stats.ramBytes).toBe(0)
    LibraryCache.configure(16)
})

it("drops RAM copies under heap pressure and repopulates after recovery", async () => {
    const memory = {usedJSHeapSize: 1, jsHeapSizeLimit: 100}
    vi.stubGlobal("performance", {memory, now: performance.now.bind(performance)})
    const match = vi.fn(async () => new Response("pcm"))
    vi.stubGlobal("caches", {open: async () => ({match})})
    await LibraryCache.preset("strings")
    expect(LibraryCache.stats.ramBytes).toBe(3)
    memory.usedJSHeapSize = 90
    await LibraryCache.preset("strings")
    expect(LibraryCache.stats.ramBytes).toBe(0)
    memory.usedJSHeapSize = 10
    await LibraryCache.preset("strings")
    expect(LibraryCache.stats.ramBytes).toBe(3)
    LibraryCache.configure(0)
    LibraryCache.configure(16)
})
