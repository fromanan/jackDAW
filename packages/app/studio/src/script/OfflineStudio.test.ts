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
    it("checks the server even when a preferred snapshot exists", async () => {
        const {worker, fetch} = setup()
        expect(await (await worker.navigate(new Request(origin + "/create"))).text()).toBe("live")
        expect(fetch).toHaveBeenCalledWith(expect.any(Request), expect.objectContaining({cache: "no-store"}))
    })
    it("recovers from a failed navigation or unavailable release", async () => {
        const {worker, fetch} = setup()
        fetch.mockRejectedValueOnce(new TypeError("disconnected"))
        fetch.mockResolvedValueOnce(new Response("restarting", {status: 503}))
        for (const path of ["/", "/create"]) {
            expect(await (await worker.navigate(new Request(origin + path))).text()).toBe("second page")
        }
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
    it("keeps both snapshots when publication stops between pointer writes", async () => {
        const {worker, entries} = setup()
        entries.set("/__jackdaw/preferred", first)
        await worker.prune({id: "tab"}, second)
        expect(entries.get(first + "editor.js")).toBe("first editor")
    })
})

const updater = readFileSync(new URL("../../dev/offline.js", import.meta.url), "utf8")
const release = (digit: string) => {
    const base = "/__jackdaw/" + digit.repeat(36) + "/"
    return {base, paths: ["index.html", "editor.js", "wasm-engine/wasm/engine.wasm"].map(path => base + path)}
}

it("pins a late first load before publishing and retries a failed candidate without reloading", async () => {
    const running = release("1")
    const next = release("2")
    next.paths.push(...Array.from({length: 6}, (_, index) => next.base + index + ".js"))
    const entries = new Map<string, Response>()
    const attempts: Array<string> = []
    const addAll = vi.fn(async (paths: Array<string>) => {
        attempts.push(paths[0])
        if (attempts.length === 3) {throw new Error("interrupted")}
        for (const path of paths) {entries.set(path, new Response(path))}
    })
    const cache = {
        keys: async () => Array.from(entries.keys(), path => new Request(new URL(path, origin))),
        match: async (key: string) => entries.get(key)?.clone(),
        put: async (key: string, response: Response) => entries.set(key, response), addAll
    }
    const reload = vi.fn()
    const window = new EventTarget()
    const updates: Array<Promise<void>> = []
    runInNewContext(updater, {
        window, runningBase: running.base, location: {hostname: "localhost", origin, href: origin, pathname: "/", reload},
        URL, Response, AbortSignal, console: {...console, warn: vi.fn()}, setTimeout: queueMicrotask, setInterval: vi.fn(),
        navigator: {
            onLine: true, serviceWorker: {register: vi.fn(), getRegistration: vi.fn()},
            locks: {request: vi.fn((name, ...args) => {
                const result = args.at(-1)({})
                if (name === "jackdaw-update") {updates.push(result)}
                return result
            })}
        },
        caches: {open: async () => cache},
        fetch: async (path: string) => Response.json(path === running.base + "manifest" ? running : next)
    })
    window.dispatchEvent(new Event("studio-boot-ready"))
    await Promise.resolve()
    await expect(updates[0]).rejects.toThrow("interrupted")
    expect(entries.has(running.base + "editor.js")).toBe(true)
    expect(entries.has("/__jackdaw/preferred")).toBe(false)
    expect(entries.has("/__jackdaw/current")).toBe(false)
    expect(entries.has(next.base + "index.html")).toBe(false)
    expect(entries.has(next.base + "editor.js")).toBe(true)
    window.dispatchEvent(new Event("online"))
    await updates[1]
    expect(await entries.get("/__jackdaw/preferred")?.clone().text()).toBe(next.base)
    expect(entries.has(running.base + "editor.js")).toBe(true)
    expect(addAll.mock.calls.map(([paths]) => paths.length)).toEqual([3, 4, 4, 4, 1])
    expect(attempts[2]).toBe(attempts[3])
    expect(attempts[4]).toBe(next.base + "index.html")
    expect(next.paths.every(path => entries.has(path))).toBe(true)
    entries.set("/__jackdaw/current", new Response(running.base))
    window.dispatchEvent(new Event("focus"))
    await updates[2]
    expect(await entries.get("/__jackdaw/current")?.text()).toBe(next.base)
    expect(addAll).toHaveBeenCalledTimes(5)
    expect(reload).not.toHaveBeenCalled()
})
