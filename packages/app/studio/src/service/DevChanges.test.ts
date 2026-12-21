import {afterEach, expect, it, vi} from "vitest"
import {resolve} from "node:path"
import {DevChanges} from "../../dev/DevChanges"

const disk = vi.hoisted(() => new Map<string, string>())
vi.mock("node:fs/promises", () => ({
    readFile: async (file: string) => {
        if (!disk.has(file)) {throw Object.assign(new Error("File removed"), {code: "ENOENT"})}
        return disk.get(file)
    }
}))

afterEach(() => {
    vi.useRealTimers()
    disk.clear()
})

it("ignores unserved output and identical rebuilds including atomic saves", async () => {
    vi.useFakeTimers()
    const changes = DevChanges.create()
    const publish = vi.fn()
    const file = resolve("dist/worker.js")
    disk.set(file, "original")
    await changes.observe(file)
    changes.watch("change", "dist/test.js", publish)
    changes.watch("change", file, publish)
    changes.watch("unlink", file, publish)
    changes.watch("add", file, publish)
    await vi.runAllTimersAsync()
    expect(publish).not.toHaveBeenCalled()
    disk.set(file, "updated")
    changes.watch("change", file, publish)
    await changes.observe(file)
    changes.watch("change", file, publish)
    await vi.runAllTimersAsync()
    expect(publish).toHaveBeenCalledExactlyOnceWith(file)
    changes.watch("change", file, publish)
    await vi.runAllTimersAsync()
    expect(publish).toHaveBeenCalledOnce()
})

it("reports genuine removal and cancels queued changes on shutdown", async () => {
    vi.useFakeTimers()
    const changes = DevChanges.create()
    const publish = vi.fn()
    const file = resolve("src/boot.ts")
    disk.set(file, "original")
    await changes.observe(file)
    disk.delete(file)
    changes.watch("unlink", file, publish)
    await vi.runAllTimersAsync()
    expect(publish).toHaveBeenCalledExactlyOnceWith(file)
    disk.set(file, "restored")
    changes.watch("add", file, publish)
    changes.close()
    await vi.runAllTimersAsync()
    expect(publish).toHaveBeenCalledOnce()
})
