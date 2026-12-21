import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {describe, expect, it, vi} from "vitest"

const source = readFileSync(new URL("../../public/agent-recovery.js", import.meta.url), "utf8")
const origin = "http://localhost:8082"
const first = "/__jackdaw/first/"
const second = "/__jackdaw/second/"

const setup = () => {
    const entries = new Map([
        ["/__jackdaw/current", second], ["/__jackdaw/preferred", second],
        [first + "editor.js", "first editor"], [second + "index.html", "second page"]
    ])
    const cache = {
        match: async (key: string) => entries.has(key) ? new Response(entries.get(key)) : undefined,
        keys: async () => Array.from(entries.keys(), path => new Request(origin + path)),
        delete: async (request: Request) => entries.delete(new URL(request.url).pathname)
    }
    const fetch = vi.fn(async () => new Response("live"))
    const worker = runInNewContext(source + "\n;({navigate, prune})", {
        self: {addEventListener: vi.fn(), clients: {matchAll: async () => [{id: "tab"}]}},
        navigator: {locks: {request: vi.fn((_name, action) => action())}},
        caches: {open: async () => cache}, URL, Response, AbortSignal, fetch, console
    })
    return {worker, entries, fetch}
}

describe("offline Studio", () => {
    it("opens the preferred snapshot without waiting for Docker", async () => {
        const {worker, fetch} = setup()
        expect(await (await worker.navigate(new Request(origin + "/create"))).text()).toBe("second page")
        expect(fetch).not.toHaveBeenCalled()
    })
    it("keeps the explicit development and automation routes live", async () => {
        const {worker, fetch} = setup()
        await worker.navigate(new Request(origin + "/?dev=1"))
        await worker.navigate(new Request("http://127.0.0.1:8082/"))
        expect(fetch).toHaveBeenCalledTimes(2)
    })
    it("retains lazy chunks until the last tab has moved to the new build", async () => {
        const {worker, entries} = setup()
        await worker.prune({id: "tab"}, first)
        await worker.prune({id: "other"}, second)
        expect(entries.has(first + "editor.js")).toBe(true)
        await worker.prune({id: "tab"}, second)
        expect(entries.has(first + "editor.js")).toBe(false)
        expect(entries.get("/__jackdaw/preferred")).toBe(second)
        expect(entries.has(second + "index.html")).toBe(true)
    })
})
