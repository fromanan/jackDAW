import {execFile} from "node:child_process"
import {randomUUID} from "node:crypto"
import {createReadStream, existsSync, readFileSync} from "node:fs"
import {readdir, readFile, rm} from "node:fs/promises"
import {extname, resolve} from "node:path"
import {promisify} from "node:util"
import type {Plugin} from "vite"

export namespace OfflineStudio {
    const types = new Map(Object.entries({
        ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".wasm": "application/wasm",
        ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".ttf": "font/ttf",
        ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg"
    }))
    export const create = (root: string): Plugin => ({
        name: "jackdaw-offline",
        apply: "serve",
        transformIndexHtml(html, context) {
            if (resolve(context.filename) !== resolve(root, "index.html")) {return html}
            const source = readFileSync(resolve(root, "dev/offline.js"), "utf8")
            return [{tag: "script", injectTo: "head-prepend", children: `{const runningBase = ""; ${source}}`}]
        },
        async configureServer(server) {
            const prepared = process.env.JACKDAW_OFFLINE_VERSION || ""
            if (prepared !== "" && !/^[a-f0-9-]{36}$/.test(prepared)) {throw new Error("Invalid offline version")}
            const version = prepared || randomUUID()
            const base = `/__jackdaw/${version}/`
            const directory = resolve(root, "../../../node_modules/.vite/opendaw-studio-bundled", version)
            const releases = new Map<string, Map<string, string>>()
            const index = async (folder: string, prefix: string) => {
                const files = new Map<string, string>()
                const entries = await readdir(folder, {recursive: true, withFileTypes: true})
                for (const entry of entries.filter(entry => entry.isFile())) {
                    const file = resolve(entry.parentPath, entry.name)
                    const path = file.slice(folder.length + 1).split(/[\\/]/).map(encodeURIComponent).join("/")
                    files.set(prefix + path, file)
                }
                if (!files.has(prefix + "index.html") || !files.has(prefix + "wasm-engine/wasm/engine.wasm")) {
                    throw new Error("Incomplete offline Studio build")
                }
                releases.set(prefix, files)
                return JSON.stringify({base: prefix, paths: Array.from(files.keys())})
            }
            const previous = async () => {
                const slot = resolve(root, "../../..")
                if (prepared === "" || !/^\/work\/(blue|green)$/.test(slot)) {return}
                const alternate = slot === "/work/blue" ? "/work/green" : "/work/blue"
                const other = existsSync(resolve(alternate, ".offline-version")) ? alternate : "/opt/seed/studio"
                const prior = (await readFile(resolve(other, ".offline-version"), "utf8")).trim()
                if (!/^[a-f0-9-]{36}$/.test(prior) || prior === version) {return}
                await index(resolve(other, "node_modules/.vite/opendaw-studio-bundled", prior), `/__jackdaw/${prior}/`)
            }
            const build = async () => {
                if (prepared === "") {
                    await promisify(execFile)(process.execPath, ["dev/BundledStudio.mjs", "--offline", version],
                        {cwd: root, windowsHide: true, maxBuffer: 8 << 20})
                }
                await previous().catch(error => console.warn("Previous Studio snapshot unavailable", error.message))
                return index(directory, base)
            }
            const state: {pending?: Promise<string>, ready?: string} = {}
            const prepare = () => state.pending ??= build().then(body => {
                state.ready = body
                return body
            }).catch(error => {
                delete state.pending
                releases.clear()
                console.error("Offline build failed", error.message)
                throw error
            })
            const deployed = /^\/work\/(blue|green|src)\//.test(root)
            if (prepared !== "") {
                await prepare()
            } else if (deployed) {
                server.httpServer?.once("listening", () => void prepare().catch(() => console.warn("Keeping previous snapshot")))
            }
            server.httpServer?.once("close", () => {
                if (prepared !== "") {return}
                const clean = () => rm(directory, {recursive: true, force: true}).catch(console.error)
                state.pending?.then(clean, clean)
            })
            server.middlewares.use((request, response, next) => {
                const [path, query] = (request.url ?? "").split("?")
                const workspace = (path === "/" || path === "/create" || path === "/index.html")
                    && (request.method === "GET" || request.method === "HEAD")
                    && (prepared !== "" ? /^localhost(?::\d+)?$/.test(request.headers.host ?? "")
                        : request.headers.host === "localhost:8082" && request.headers["sec-fetch-mode"] === "navigate")
                    && typeof state.ready === "string"
                    && !new URLSearchParams(query).has("dev")
                if (!workspace && !path.startsWith("/__jackdaw/")) {return next()}
                response.setHeader("Cache-Control", "no-store")
                response.setHeader("Cross-Origin-Opener-Policy", "same-origin")
                response.setHeader("Cross-Origin-Embedder-Policy", "require-corp")
                if (path === "/__jackdaw/manifest" && request.headers["x-jackdaw"] === "offline") {
                    prepare().then(body => response.writeHead(200, {"Content-Type": "application/json"}).end(body),
                        () => response.writeHead(503).end())
                    return
                }
                const prefix = workspace ? base : path.slice(0, path.indexOf("/", "/__jackdaw/".length) + 1)
                const files = releases.get(prefix)
                if (files && path === prefix + "manifest" && request.headers["x-jackdaw"] === "offline") {
                    response.writeHead(200, {"Content-Type": "application/json"})
                        .end(JSON.stringify({base: prefix, paths: Array.from(files.keys())}))
                    return
                }
                const file = files?.get(workspace ? base + "index.html" : path)
                if (typeof file !== "string") {return response.writeHead(404).end()}
                if (!workspace && extname(file) !== ".html") {
                    response.setHeader("Cache-Control", "private, max-age=31536000, immutable")
                }
                response.setHeader("Content-Type", types.get(extname(file)) ?? "application/octet-stream")
                createReadStream(file).on("error", error => response.destroy(error)).pipe(response)
            })
        }
    })
}
