import {afterEach, describe, expect, it} from "vitest"
import {mkdtempSync, rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {randomUUID} from "node:crypto"
import {AgentLibraryServer} from "../../dev/AgentLibraryServer"
import {AgentLibraryProtocol as Protocol} from "./AgentLibraryProtocol"

describe("saved project handoff", () => {
    const folders = new Set<string>()
    afterEach(() => {
        folders.forEach(folder => rmSync(folder, {recursive: true, force: true}))
        folders.clear()
    })
    const fixture = () => {
        const folder = mkdtempSync(join(tmpdir(), "jackdaw-test-"))
        folders.add(folder)
        const run = (command: Protocol.Command) => AgentLibraryServer.execute(folder, command)
        const id = randomUUID()
        const library = randomUUID()
        const data = {graph: "original", meta: {name: "Test", created: "", modified: "", description: "", tags: [], artist: ""}}
        const source = {type: "sync", library, id, data} as const
        run(source)
        const open = () => Protocol.entry.parse(run({type: "open", name: "Test"}))
        return {run, source, open, id, data}
    }
    it("delivers an agent draft once to the registered source and preserves media", () => {
        const {run, source, data} = fixture()
        const library = source.library
        const id = randomUUID()
        const media = {files: {"test.wav": "a".repeat(64)}, missing: ["other.wav"]}
        const create = {type: "create", library, id, data: {...data, media}} as const
        expect(() => run(create)).toThrow("Unknown target")
        run({type: "report", library, origin: "localhost", total: 1, failed: []})
        expect(run({type: "libraries"})).toMatchObject([{library, total: 1}])
        expect(run(create)).toMatchObject({id, delivery: true})
        expect(() => run(create)).toThrow("already exists")
        expect(() => run({...source, id})).toThrow("conflicts")
        run({...source, id, data: create.data})
        expect(run({type: "list"})).toContainEqual(expect.objectContaining({
            id, pending: false, files: 1, missing: ["other.wav"]
        }))
    })
    it("round trips an agent save and rejects stale revisions", () => {
        const {run, source, open, id, data} = fixture()
        const changed = {...data, graph: "edited"}
        const save = {type: "save", id, revision: open().revision, data: changed} as const
        run(save)
        expect(() => run(save)).toThrow("Stale")
        expect(run(source)).toEqual({incoming: changed})
        expect(run({...source, data: changed})).toEqual({})
        expect(open().base).toBeUndefined()
        expect(open().current).toEqual(changed)
    })
    it("upgrades graph-only snapshots and rejects a changed media base", () => {
        const {run, source, open, id, data} = fixture()
        const media = {files: {"audio.wav": "b".repeat(64)}, missing: []}
        const enriched = {...data, media}
        run({...source, data: enriched})
        expect(open().current.media).toEqual(media)
        run({type: "save", id, revision: open().revision, data: {...enriched, graph: "agent"}})
        expect(() => run({...source, data: {...data, media: {files: {}, missing: ["audio.wav"]}}})).toThrow("Both copies")
        expect(open().current.graph).toBe("agent")
    })
    it("refuses ambiguous names and preserves concurrent browser saves", () => {
        const {run, source, open, id, data} = fixture()
        run({type: "save", id, revision: open().revision, data: {...data, graph: "agent"}})
        expect(() => run({...source, data: {...data, graph: "browser"}})).toThrow("Both copies changed")
        expect(open().current.graph).toBe("agent")
        run({...source, id: randomUUID()})
        expect(open).toThrow("Ambiguous")
        expect(Protocol.entry.parse(run({type: "open", name: "Test", id})).id).toBe(id)
    })
})
