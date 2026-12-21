import {randomUUID} from "node:crypto"
import {mkdir, mkdtemp, rm, writeFile} from "node:fs/promises"
import {get} from "node:http"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {createServer} from "vite"
import {expect, it, vi} from "vitest"
import {OfflineStudio} from "./OfflineStudio"

it("serves the prepared release on the first navigation and only caches versioned assets", async context => {
    const directory = await mkdtemp(join(tmpdir(), "studio-release-"))
    context.onTestFinished(() => rm(directory, {recursive: true, force: true}))
    const root = join(directory, "packages/app/studio")
    const version = randomUUID()
    const bundle = join(directory, "node_modules/.vite/opendaw-studio-bundled", version)
    await mkdir(join(root, "dev"), {recursive: true})
    await writeFile(join(root, "dev/offline.js"), "")
    await mkdir(join(bundle, "wasm-engine/wasm"), {recursive: true})
    await writeFile(join(bundle, "index.html"), "prepared")
    await writeFile(join(bundle, "wasm-engine/wasm/engine.wasm"), "engine")
    await writeFile(join(root, "index.html"), "development")
    vi.stubEnv("JACKDAW_OFFLINE_VERSION", version)
    context.onTestFinished(() => {vi.unstubAllEnvs()})
    const server = await createServer({configFile: false, root, plugins: [OfflineStudio.create(root)],
        server: {host: "127.0.0.1", port: 0, hmr: false, watch: null}, optimizeDeps: {noDiscovery: true}})
    context.onTestFinished(() => server.close())
    await server.listen()
    const request = (path: string, mode = "navigate", host = "localhost:18084") => new Promise<Response>((resolve, reject) => {
        get(new URL(path, server.resolvedUrls?.local[0]), {
            headers: {host, "sec-fetch-mode": mode, "x-jackdaw": "offline"}
        }, response => {
            const chunks: Array<Buffer> = []
            response.on("data", chunk => chunks.push(chunk))
            response.on("error", reject)
            response.on("end", () => resolve(new Response(Buffer.concat(chunks), {
                status: response.statusCode, headers: {"cache-control": response.headers["cache-control"] ?? ""}
            })))
        }).on("error", reject)
    })
    for (const path of ["/", "/create", "/index.html"]) {
        const page = await request(path)
        expect(page.headers.get("cache-control")).toBe("no-store")
        expect(await page.text()).toBe("prepared")
        expect(await (await request(path, "same-origin")).text()).toBe("prepared")
    }
    expect(await (await request("/", "navigate", "127.0.0.1:8082")).text()).toContain("development")
    expect(await (await request("/?dev=1")).text()).toContain("development")
    expect((await request("/__jackdaw/manifest")).headers.get("cache-control")).toBe("no-store")
    const engine = await request(`/__jackdaw/${version}/wasm-engine/wasm/engine.wasm`)
    expect(engine.headers.get("cache-control")).toContain("immutable")
    expect(await engine.text()).toBe("engine")
})
