import {AgentLibraryServer} from "./dev/AgentLibraryServer"
import {Branding} from "./src/Branding"
import {readdirSync, readFileSync, statSync, writeFileSync} from "fs"
import {extname, isAbsolute, resolve} from "path"
import {defineConfig} from "vite"
import crossOriginIsolation from "vite-plugin-cross-origin-isolation"
import viteCompression from "vite-plugin-compression"
import {BuildInfo} from "./src/BuildInfo"
import {existsSync} from "node:fs"
import {relative, sep} from "node:path"
import {DevServerDiagnostics} from "./dev/DevServerDiagnostics"
import {StudioProfile} from "./dev/StudioProfile"
import {PlaybackProtection} from "./dev/PlaybackProtection"
import {DevUpdateProtocol} from "./src/service/DevUpdateProtocol"
import type {Exec} from "../../lib/std/src/lang"
import {DevCheckpoint} from "./dev/DevCheckpoint"
import {DevEvents} from "./dev/DevEvents"
import {HotModules} from "./dev/HotModules"
import {DevChanges} from "./dev/DevChanges"
import {OfflineStudio} from "./dev/OfflineStudio"
import {WorkspaceModules} from "./dev/WorkspaceModules"

export default defineConfig(config => {
    const {command} = config
    const profile = StudioProfile.resolve(config)
    if (!/^[\p{L}\p{N}][\p{L}\p{N} .-]*$/u.test(Branding.ProjectName)) {
        throw new Error("ProjectName must start with a letter or number and use letters, numbers, spaces, dots or hyphens.")
    }
    const uuid = generateUUID()
    const session = {generation: uuid}
    const diagnostics = DevServerDiagnostics.create(profile)
    const state = {revision: 0, shared: 0}
    const hotModules = HotModules.create(__dirname)
    const changes = DevChanges.create()
    const local = command === "serve" && !config.isPreview && profile.name === "local"
    const workspace = WorkspaceModules.create(changes.observe)
    const events: {close?: Exec} = {}
    const refresh = new Map<string, DevUpdateProtocol.Refresh>()
    const scoped = new Map<DevUpdateProtocol.Scope, number>()
    const owners = new Map<string, DevUpdateProtocol.Scope>()
    for (const scope of DevUpdateProtocol.Scope.options) {
        for (const file of DevUpdateProtocol.Scopes[scope]) {owners.set(file, scope)}
    }

    const env = process.env.NODE_ENV as BuildInfo["env"]
    const date = Date.now()
    const certsExist = existsSync(resolve(__dirname, "../../../certs/localhost-key.pem"))
        && existsSync(resolve(__dirname, "../../../certs/localhost.pem"))

    // Determine base path for production CI builds
    const isCI = process.env.CI === "true"
    const branchName = process.env.BRANCH_NAME || "main"
    const envFolder = process.env.DEPLOY_ENV || (branchName === "main" ? "main" : "dev")
    const base = (command === "build" && isCI) ? `/${envFolder}/releases/${uuid}/` : "/"

    return {
        base,
        define: {
            "import.meta.env.BUILD_UUID": JSON.stringify(uuid),
            "import.meta.env.BUILD_DATE": JSON.stringify(date)
        },
        resolve: {
            alias: {
                "@": resolve(__dirname, "./src")
            }
        },
        optimizeDeps: {
            ...(local && {
                noDiscovery: true,
                include: ["@msgpack/msgpack", "@opendaw/nam-wasm", "d3-force", "dropbox", "force-graph",
                    "jszip", "mediabunny", "spessasynth_core", "y-protocols/awareness", "y-websocket", "yjs", "zod"]
            }),
            exclude: ["@ffmpeg/ffmpeg", "@ffmpeg/util", "monaco-editor", "onnxruntime-web",
                "@opendaw/studio-icons", "@opendaw/studio-markdown", "@opendaw/studio-scrollbars"]
        },
        build: {
            target: "esnext",
            minify: true,
            sourcemap: true,
            modulePreload: {polyfill: false},
            rollupOptions: {
                input: {
                    "auth-callback": resolve(__dirname, "auth-callback.html"),
                    "midi-test": resolve(__dirname, "midi-test.html"),
                    "popout": resolve(__dirname, "popout.html"),
                    main: resolve(__dirname, "index.html"),
                    "overlay-preview": resolve(__dirname, "overlay-preview.html")
                },
                output: {
                    format: "es",
                    entryFileNames: `[name].${uuid}.js`,
                    chunkFileNames: `[name].${uuid}.js`,
                    assetFileNames: `[name].${uuid}.[ext]`
                }
            }
        },
        esbuild: {
            target: "esnext"
        },
        clearScreen: false,
        customLogger: command === "serve" ? diagnostics.logger : undefined,
        server: {
            port: 8080,
            ...((process.env.JACKDAW_OFFLINE_VERSION ?? "") !== ""
                ? {preTransformRequests: false}
                : {warmup: {clientFiles: ["./src/main.ts", "./src/boot.ts"]}}),
            host: certsExist ? true : "localhost", // network-reachable only over HTTPS
            https: command === "serve" && certsExist ? {
                key: readFileSync(resolve(__dirname, "../../../certs/localhost-key.pem")),
                cert: readFileSync(resolve(__dirname, "../../../certs/localhost.pem"))
            } : undefined,
            headers: {
                "Cross-Origin-Opener-Policy": "same-origin",
                "Cross-Origin-Embedder-Policy": "require-corp",
                "Cross-Origin-Resource-Policy": "cross-origin"
            },
            fs: {
                // Allow serving files from the entire workspace
                allow: [resolve(__dirname, "../../../")]
            },
            proxy: {
                "/manuals": {target: `${certsExist ? "https" : "http"}://localhost:8081`, secure: false}
            },
            hmr: false,
            ws: false
        },
        preview: {
            port: 8080,
            host: "localhost",
            https: certsExist ? {
                key: readFileSync(resolve(__dirname, "../../../certs/localhost-key.pem")),
                cert: readFileSync(resolve(__dirname, "../../../certs/localhost.pem"))
            } : undefined,
            headers: {
                "Cross-Origin-Opener-Policy": "same-origin",
                "Cross-Origin-Embedder-Policy": "require-corp",
                "Cross-Origin-Resource-Policy": "cross-origin"
            }
        },
        plugins: [
            local && workspace.plugin,
            diagnostics.plugin,
            OfflineStudio.create(__dirname),
            AgentLibraryServer.plugin,
            {
                name: "studio-branding",
                transformIndexHtml: {order: "pre", handler: html => Branding.render(html)}
            },
            {
                name: "studio-hot-modules", enforce: "pre", apply: "serve",
                transform(code, id) {
                    const [file] = id.split("?")
                    if (isAbsolute(file) && !file.includes("/node_modules/") && /\.(?:[cm]?[jt]sx?|sass|scss|css|json|svg|wasm)$/.test(file)) {
                        changes.observe(file)
                    }
                    return hotModules.transform(code, id)
                },
                closeBundle() {events.close?.(); changes.close()}
            },
            {
                name: "opendaw-dev-revision",
                apply: "serve",
                transformIndexHtml: {
                    order: "post",
                    handler(html, context) {
                        if (!context.server) {return html}
                        return {
                            html: html.replace('<script type="module" src="/@vite/client"></script>', ""),
                            tags: [{
                                tag: "meta", attrs: {name: DevUpdateProtocol.BaselineMeta, content: `${session.generation}:${state.revision}`},
                                injectTo: "head"
                            }]
                        }
                    }
                },
                transform(code, id) {
                    const [filename, search] = id.split("?")
                    const revision = new URLSearchParams(search).get(DevUpdateProtocol.RevisionQuery)
                    if (typeof revision !== "string" || !/^\d+$/.test(revision)) {return}
                    const path = `/${relative(__dirname, filename).split(sep).join("/")}`
                    const scope = owners.get(path)
                    if (typeof scope !== "string") {return}
                    const files: ReadonlyArray<string> = DevUpdateProtocol.Scopes[scope]
                    if (files[0] !== path) {return}
                    const stylesheet = files.find(file => file.endsWith(".sass"))
                    if (typeof stylesheet !== "string") {return}
                    const source = `./${stylesheet.slice(stylesheet.lastIndexOf("/") + 1)}?inline`
                    return code.replace(`"${source}"`, `"${source}&${DevUpdateProtocol.RevisionQuery}=${revision}"`)
                },
                async configureServer(server) {
                    const checkpoint = DevCheckpoint.create(__dirname, server.config.cacheDir, changes, hotModules)
                    const [previous] = await checkpoint.restore().catch(error => {
                        console.warn("Starting a fresh reload session", error)
                        return []
                    })
                    if (previous) {
                        session.generation = previous.generation
                        state.revision = previous.revision
                        state.shared = previous.shared
                        previous.changed.forEach(([scope, revision]) => scoped.set(scope, revision))
                        previous.refresh.forEach(entry => refresh.set(entry.path, entry))
                        server.watcher.add(Array.from(changes.observed.keys()))
                    }
                    for (const file of ["index.html", "vite.config.ts", "public/agent-recovery.js", "public/manifesto.md"]) {
                        changes.observe(resolve(__dirname, file))
                    }
                    server.watcher.add([
                        resolve(__dirname, "../../studio/core/dist"),
                        resolve(__dirname, "../../studio/core-wasm/dist")
                    ])
                    const channel = DevEvents.install(server)
                    events.close = channel.close
                    const publish = (file: string): void => {
                        workspace.invalidate(server, file)
                        queueMicrotask(channel.publish)
                        const path = `/${relative(__dirname, file).split(sep).join("/")}`
                        const owner = owners.get(path)
                        const revision = ++state.revision
                        if (existsSync(file)) {
                            if (hotModules.update(server, file, path, revision)) {return}
                            if (owner) {scoped.set(owner, revision); return}
                        }
                        state.shared = revision
                        const reason = !existsSync(file) ? "removed"
                            : ["/index.html", "/src/main.ts", "/src/boot.ts", "/public/agent-recovery.js"].includes(path) ? "startup"
                            : path.startsWith("/src/service/") ? "service"
                            : path.startsWith("/src/ui/") ? "ui"
                            : path.startsWith("/../") ? "dependency" : "shared"
                        const source = relative(resolve(__dirname, "../../.."), file).split(sep).join("/")
                        refresh.set(source, {path: source, revision, reason})
                        console.debug("[Studio] Full refresh required", path)
                    }
                    checkpoint.changed.forEach(publish)
                    server.watcher.on("all", (event, file) => changes.watch(event, file, publish))
                    PlaybackProtection.install(server)
                    server.middlewares.use(DevUpdateProtocol.RevisionRoute, (_request, response) => {
                        response.setHeader("Content-Type", "application/json")
                        response.setHeader("Cache-Control", "no-store")
                        const snapshot: DevUpdateProtocol.Snapshot = {
                            generation: session.generation, ...state, changed: Array.from(scoped), hot: Array.from(hotModules.hot),
                            refresh: Array.from(refresh.values())
                        }
                        if (checkpoint.needsIndex(snapshot)) {
                            server.moduleGraph.fileToModulesMap.forEach((_, file) => {
                                if (/\.s[ac]ss$/.test(file) && !file.includes("/node_modules/")) {changes.observe(file)}
                            })
                            changes.observed.forEach((_, file) => hotModules.index(server, file))
                        }
                        checkpoint.save(snapshot)
                        response.end(JSON.stringify(snapshot))
                    })
                }
            },
            crossOriginIsolation(),
            viteCompression({
                algorithm: "brotliCompress",
                // the onnx runtime (Neural Demux) is left out, too large to brotli at every build
                filter: (file: string) => /\.(js|mjs|json|css|html|wasm)$/i.test(file) && !/ort-wasm.*\.wasm$/i.test(file)
            }),
            {
                name: "generate-date-json",
                buildStart() {
                    const outputPath = resolve(__dirname, "public", "build-info.json")
                    writeFileSync(outputPath, JSON.stringify({date, uuid, env} satisfies BuildInfo, null, 2))
                    console.debug(`Build info written to: ${outputPath}`)
                }
            },
            {
                // The WASM engine binaries (built by @opendaw/studio-core-wasm's build-wasm.sh into its
                // dist/wasm/) served under /wasm-engine/: live from the package dist in dev (so a Rust rebuild
                // is picked up without restarting), copied into the bundle at build. When they are absent
                // (e.g. a CI runner without the Rust toolchain) the studio still builds; the engine toggle
                // then reports the WASM engine as unavailable.
                name: "wasm-engine-assets",
                configureServer(server) {
                    const sourceDir = resolve(__dirname, "../../studio/core-wasm/dist")
                    server.middlewares.use("/wasm-engine", (req, res, next) => {
                        const name = (req.url ?? "").split("?")[0].replace(/^\//, "")
                        const file = resolve(sourceDir, name)
                        if (!isWasmEngineAsset(name) || !existsSync(file)) {return next()}
                        changes.observe(file)
                        res.setHeader("Content-Type", "application/wasm")
                        res.setHeader("Cache-Control", "no-store") // a Rust rebuild must never be shadowed by a cached wasm
                        res.end(readFileSync(file))
                    })
                },
                generateBundle() {
                    const sourceDir = resolve(__dirname, "../../studio/core-wasm/dist")
                    if (!existsSync(resolve(sourceDir, "wasm"))) {
                        console.warn("wasm-engine-assets: no artifacts found, skipping")
                        return
                    }
                    const walk = (relative: string): ReadonlyArray<string> =>
                        readdirSync(resolve(sourceDir, relative), {withFileTypes: true}).flatMap(entry =>
                            entry.isDirectory() ? walk(`${relative}/${entry.name}`) : [`${relative}/${entry.name}`])
                    walk("wasm").filter(isWasmEngineAsset).forEach(name => this.emitFile({
                        type: "asset",
                        fileName: `wasm-engine/${name}`,
                        source: readFileSync(resolve(sourceDir, name))
                    }))
                }
            },
            {
                // The generated scripting docs live in packages/studio/docs, deployed as their own folder
                name: "scripting-docs",
                configureServer(server) {
                    const docsDir = resolve(__dirname, "../../studio/docs")
                    const types: Record<string, string> = {
                        ".html": "text/html; charset=utf-8",
                        ".js": "text/javascript",
                        ".css": "text/css",
                        ".json": "application/json",
                        ".svg": "image/svg+xml",
                        ".png": "image/png",
                        ".woff2": "font/woff2"
                    }
                    server.middlewares.use((request, response, next) => {
                        const url = (request.url ?? "").split("?")[0]
                        if (!url.startsWith("/docs/")) {return next()}
                        const path = resolve(docsDir, decodeURIComponent(url.slice("/docs/".length)))
                        if (!path.startsWith(docsDir) || !existsSync(path)) {return next()}
                        const file = statSync(path).isDirectory() ? resolve(path, "index.html") : path
                        if (!existsSync(file)) {return next()}
                        response.setHeader("Content-Type", types[extname(file)] ?? "application/octet-stream")
                        response.end(readFileSync(file))
                    })
                }
            },
            {
                name: "overlay-preview-route",
                configureServer(server) {
                    server.middlewares.use((request, _response, next) => {
                        const url = request.url
                        if (url === "/overlay-preview" || url?.startsWith("/overlay-preview?")) {
                            request.url = url.replace("/overlay-preview", "/overlay-preview.html")
                        }
                        next()
                    })
                }
            }
        ]
    }
})

// The artifacts live under public/wasm/ (engine.wasm + sine.wasm) and public/wasm/plugins/ (device_*.wasm).
const isWasmEngineAsset = (name: string): boolean =>
    name.startsWith("wasm/") && name.endsWith(".wasm") && !name.includes("..")

const generateUUID = () => {
    const format = crypto.getRandomValues(new Uint8Array(16))
    format[6] = (format[6] & 0x0f) | 0x40 // Version 4 (random)
    format[8] = (format[8] & 0x3f) | 0x80 // Variant 10xx for UUID
    const hex: string[] = []
    for (let i = 0; i < 256; i++) {hex[i] = (i + 0x100).toString(16).substring(1)}
    return hex[format[0]] + hex[format[1]] +
        hex[format[2]] + hex[format[3]] + "-" +
        hex[format[4]] + hex[format[5]] + "-" +
        hex[format[6]] + hex[format[7]] + "-" +
        hex[format[8]] + hex[format[9]] + "-" +
        hex[format[10]] + hex[format[11]] +
        hex[format[12]] + hex[format[13]] +
        hex[format[14]] + hex[format[15]]
}
