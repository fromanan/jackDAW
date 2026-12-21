import {expect, it, vi} from "vitest"
import {createServer} from "vite"
import {runInNewContext} from "node:vm"
import {mkdtemp, readFile, readdir, rm, writeFile} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {RotatingLog} from "../../dev/RotatingLog"
import {DevServerDiagnostics} from "../../dev/DevServerDiagnostics"
import {StudioProfile} from "../../dev/StudioProfile"

it("correlates an early module failure with the HTML request and rejects arbitrary reports", async () => {
    const directory = await mkdtemp(join(tmpdir(), "jackdaw-boot-"))
    vi.stubEnv("JACKDAW_LOG_DIR", directory)
    vi.stubEnv("JACKDAW_PLAYBACK_LEASE", join(directory, "playback"))
    const diagnostics = DevServerDiagnostics.create(StudioProfile.resolve({command: "serve", mode: "development"}, {}))
    vi.unstubAllEnvs()
    const server = await createServer({
        configFile: false, optimizeDeps: {noDiscovery: true},
        plugins: [diagnostics.plugin, {
            name: "startup-fixtures",
            configureServer(server) {
                server.middlewares.use("/src/healthy.js", (_request, response) => response.end("export {}"))
                server.middlewares.use("/src/stale.js", (_request, response) =>
                    response.writeHead(504, "Outdated Optimize Dep").end())
            }
        }],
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
        expect((await fetch(origin + "src/healthy.js")).status).toBe(200)
        expect((await fetch(origin + "src/stale.js?v=secret")).status).toBe(504)
        const output = log.mock.calls.flat().join(" ")
        expect(output).toContain("client page #1 script")
        expect(output).toContain("socket #1 connected")
        expect(output).toContain("Outdated Optimize Dep")
        expect(output).not.toContain("healthy.js")
        expect(output).not.toContain("secret")
        await diagnostics.drain()
        const serverLog = await readFile(join(directory, "server.log"), "utf8")
        const clientLog = await readFile(join(directory, "client.log"), "utf8")
        expect(serverLog).toContain("socket #1 connected")
        expect(serverLog).toContain("request #1")
        expect(serverLog).toContain("GET /src/healthy.js")
        expect(serverLog).toContain("Outdated Optimize Dep")
        expect(clientLog).toContain("client page #1 script")
        expect(clientLog).toContain(serverLog.split("] [")[1].split("]")[0])
        expect(serverLog + clientLog).not.toContain("secret")
    }).finally(async () => {
        log.mockRestore()
        await server.close()
        await diagnostics.drain()
        await rm(directory, {recursive: true})
    })
})

it("resumes each log after restart and keeps the four newest backups", async () => {
    const directory = await mkdtemp(join(tmpdir(), "jackdaw-rotate-"))
    const channels = ["server", "client"] as const
    await Promise.all(channels.map(async channel => {
        const path = join(directory, channel + ".log")
        for (let index = 0; index < 7; index++) {
            const log = new RotatingLog(directory, channel, 5)
            log.write("é" + index)
            await log.drain()
        }
        expect(await readFile(path, "utf8")).toBe("é6\n")
        expect(await readFile(path + ".1", "utf8")).toBe("é5\n")
        expect(await readFile(path + ".4", "utf8")).toBe("é2\n")
    })).then(async () => expect(await readdir(directory)).toHaveLength(10))
        .finally(() => rm(directory, {recursive: true}))
})

it("reports an unavailable log directory and retries on the next write", async () => {
    const directory = await mkdtemp(join(tmpdir(), "jackdaw-unavailable-"))
    const path = join(directory, "blocked")
    const log = new RotatingLog(path, "server")
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {})
    await writeFile(path, "").then(async () => {
        log.write("unavailable")
        await log.drain()
        expect(warning).toHaveBeenCalledOnce()
        await rm(path)
        log.write("recovered")
        await log.drain()
        expect(await readFile(join(path, "server.log"), "utf8")).toBe("recovered\n")
    }).finally(async () => {
        warning.mockRestore()
        await rm(directory, {recursive: true})
    })
})
