import {afterEach, expect, it, vi} from "vitest"
import {LibraryPins} from "./LibraryPins"

afterEach(() => vi.unstubAllGlobals())

it("keeps shared files pinned until the last library is removed", () => {
    const data = new Map<string, string>()
    vi.stubGlobal("localStorage", {
        get length() {return data.size},
        key: (index: number) => [...data.keys()][index],
        getItem: (key: string) => data.get(key),
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key)
    })
    LibraryPins.pin("piano", ["sample:a", "sample:b"])
    LibraryPins.pin("kit", ["sample:a"])
    LibraryPins.release("piano")
    expect([...LibraryPins.protectedAssets()]).toEqual(["sample:a"])
    LibraryPins.release("kit")
    expect(LibraryPins.protectedAssets().size).toBe(0)
})
