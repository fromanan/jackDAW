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
