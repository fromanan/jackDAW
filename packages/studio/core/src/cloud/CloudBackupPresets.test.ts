import {expect, it, vi} from "vitest"
import {EmptyProcedure, RuntimeNotifier, UUID} from "@opendaw/lib-std"
import {CloudBackupPresets} from "./CloudBackupPresets"

const added = {uuid: UUID.toString(UUID.generate()), name: "new"}
const removed = {uuid: UUID.toString(UUID.generate()), name: "removed"}
vi.mock("../FactoryCatalog", () => ({FactoryCatalog: {get: () => ({presets: async () => []})}}))
vi.mock("../presets", () => ({
    PresetStorage: {
        readIndex: async () => [added, removed],
        loadTrashedIds: async () => [removed.uuid],
        load: async () => new ArrayBuffer(0)
    }
}))

it("keeps new uploads indexed when deleting older presets in the same sync", async () => {
    const approve = vi.spyOn(RuntimeNotifier, "approve").mockResolvedValue(true)
    const catalogs: Array<ArrayBuffer> = []
    const deleted: Array<string> = []
    const uploaded: Array<string> = []
    try {
        await CloudBackupPresets.start({
            download: async () => new TextEncoder().encode(JSON.stringify([removed])).buffer,
            upload: async (path, data) => {
                if (path === CloudBackupPresets.RemoteCatalogPath) {catalogs.push(data)}
                else {uploaded.push(path)}
            },
            delete: async path => {deleted.push(path)},
            alive: async () => {},
            exists: async () => true,
            list: async () => []
        }, EmptyProcedure, EmptyProcedure)
    } finally {
        approve.mockRestore()
    }
    expect(uploaded).toEqual([CloudBackupPresets.pathFor(added.uuid)])
    expect(deleted).toEqual([CloudBackupPresets.pathFor(removed.uuid)])
    expect(catalogs.map(data => JSON.parse(new TextDecoder().decode(data)))).toEqual([[removed, added], [added]])
})
