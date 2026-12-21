import {expect, it, vi} from "vitest"
import {resolve} from "node:path"
import {DevChanges} from "../../dev/DevChanges"
import {DevCheckpoint} from "../../dev/DevCheckpoint"
import {HotModules} from "../../dev/HotModules"

const disk = vi.hoisted(() => new Map<string, string>())
vi.mock("node:fs/promises", () => ({
    mkdir: vi.fn(),
    readFile: async (file: string) => disk.get(file) ?? "",
    writeFile: async (file: string, data: string) => disk.set(file, data),
    rename: async (from: string, to: string) => disk.set(to, disk.get(from) ?? "")
}))

it("reconciles unchanged and updated assets across release directories", async () => {
    const root = resolve("blue/packages/app/studio")
    const changes = DevChanges.create()
    const hot = HotModules.create(root)
    const snapshot = {generation: crypto.randomUUID(), revision: 5, hot: [], changed: [], shared: 0, refresh: []}
    for (const file of ["index.html", "src/Header.tsx"]) {
        disk.set(resolve(root, file), "original")
        changes.observe(resolve(root, file))
    }
    hot.parents.set("/src/Header.tsx", ["/src/ui/header/Header.tsx"])
    const first = DevCheckpoint.create(root, "cache", changes, hot)
    first.save(snapshot)
    await first.flushed()
    const next = resolve("green/packages/app/studio")
    disk.set(resolve(next, "index.html"), "original")
    disk.set(resolve(next, "src/Header.tsx"), "edited")
    const modules = HotModules.create(next)
    const second = DevCheckpoint.create(next, "cache", DevChanges.create(), modules)
    expect(await second.restore()).toEqual([snapshot])
    expect(second.changed).toEqual([resolve(next, "src/Header.tsx")])
    expect(modules.parents).toEqual(hot.parents)
})
