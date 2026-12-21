import {expect, it, vi} from "vitest"
import {createServer} from "vite"
import {runInNewContext} from "node:vm"
import {DevServerDiagnostics} from "../../dev/DevServerDiagnostics"

it("correlates an early module failure with the HTML request and rejects arbitrary reports", async () => {
    vi.stubEnv("JACKDAW_VERBOSE", "1")
    const diagnostics = DevServerDiagnostics.create()
    vi.unstubAllEnvs()
    const server = await createServer({
        configFile: false, plugins: [diagnostics.plugin], optimizeDeps: {noDiscovery: true},
        server: {host: "127.0.0.1", port: 0, hmr: false, watch: null}
    })
    const log = vi.spyOn(console, "log").mockImplementation(() => {})
    await server.listen().then(async () => {
        const origin = server.resolvedUrls?.local[0] ?? ""
        const html = await fetch(origin, {headers: {"Sec-Fetch-Dest": "document"}}).then(response => response.text())
        const code = html.match(/<script[^>]*>([^<]*?const page = \d+[^<]*)<\/script>/)?.[1] ?? ""
        const window = Object.assign(new EventTarget(), {crossOriginIsolated: true})
        const reports: Array<string> = []
        class HTMLScriptElement extends EventTarget {type = "module"}
        runInNewContext(code, {
            window, HTMLScriptElement, console, performance, setTimeout, clearTimeout, AbortController,
            navigator: {sendBeacon: (url: string) => reports.push(url)}
        })
        const failure = new Event("error")
        Object.defineProperty(failure, "target", {value: new HTMLScriptElement()})
        window.dispatchEvent(failure)
        window.dispatchEvent(new Event("studio-boot-ready"))
        expect(reports).toEqual([expect.stringMatching(/\?1&start&/), expect.stringMatching(/\?1&script&/)])
        const post = (path: string, site = "same-origin") => fetch(new URL(path, origin),
            {method: "POST", headers: {"Sec-Fetch-Site": site}})
        expect((await post(reports[1])).status).toBe(204)
        expect((await post(reports[1], "cross-site")).status).toBe(400)
        expect((await post(reports[1] + "secret")).status).toBe(400)
        const output = log.mock.calls.flat().join(" ")
        expect(output).toContain("client page #1 script")
        expect(output).toContain("socket #1 connected")
        expect(output).toContain("HTTP 200")
        expect(output).not.toContain("secret")
    }).finally(async () => {
        log.mockRestore()
        await server.close()
    })
})
