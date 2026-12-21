import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {expect, it, vi} from "vitest"
import type {Exec} from "@opendaw/lib-std"

const source = readFileSync(new URL("../../dev/offline.js", import.meta.url), "utf8")
const origin = "http://localhost:8082"

const launch = (status = 504, storage = new Map<string, string>(), cached = false) => {
    const window = new EventTarget()
    const reload = vi.fn()
    const replace = vi.fn()
    const request = vi.fn(async () => {})
    const timers: Array<Exec> = []
    const loader = {visible: true}
    class HTMLScriptElement {type = "module"}
    class PerformanceObserver {
        observe = vi.fn()
        disconnect = vi.fn()
        takeRecords = () => [{responseStatus: status, name: origin + "/deps/module.js?v=123"}]
    }
    runInNewContext(source, {
        window, runningBase: "", HTMLScriptElement, URL, PerformanceObserver, console,
        location: {origin, href: origin + "/", hostname: "localhost", pathname: "/", reload, replace},
        navigator: {onLine: true, locks: {request}, serviceWorker: {controller: cached}},
        caches: {match: async () => cached},
        sessionStorage: {getItem: storage.get.bind(storage), setItem: storage.set.bind(storage)},
        document: {getElementById: () => loader.visible},
        setTimeout: (action: Exec) => timers.push(action), setInterval: vi.fn()
    })
    const fail = async () => {
        const event = new Event("error")
        Object.defineProperty(event, "target", {value: new HTMLScriptElement()})
        window.dispatchEvent(event)
        await new Promise(resolve => setImmediate(resolve))
    }
    return {window, timers, request, reload, replace, fail, loader}
}

it("keeps offline downloads out of the initial module load", () => {
    const {window, timers, request} = launch()
    expect(request).not.toHaveBeenCalled()
    window.dispatchEvent(new Event("studio-boot-ready"))
    window.dispatchEvent(new Event("load"))
    for (const timer of timers) {timer()}
    expect(request).toHaveBeenCalledOnce()
})

it("retries a failed JS 504 just once across reloads", async () => {
    const storage = new Map<string, string>()
    const first = launch(504, storage)
    await first.fail()
    expect(first.reload).toHaveBeenCalledOnce()
    expect(first.request).not.toHaveBeenCalled()
    const retry = launch(504, storage)
    await retry.fail()
    expect(retry.reload).not.toHaveBeenCalled()
    expect(retry.request).toHaveBeenCalledOnce()
})

it("prefers a cached snapshot and leaves unrelated failures and open projects alone", async () => {
    const cached = launch(504, new Map(), true)
    await cached.fail()
    expect(cached.replace).toHaveBeenCalledOnce()
    expect(cached.reload).not.toHaveBeenCalled()
    const missing = launch(404)
    await missing.fail()
    expect(missing.reload).not.toHaveBeenCalled()
    const running = launch()
    running.loader.visible = false
    await running.fail()
    expect(running.reload).not.toHaveBeenCalled()
})
