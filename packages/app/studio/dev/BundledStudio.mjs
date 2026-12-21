import {mkdir, mkdtemp} from "node:fs/promises"
import {readFileSync} from "node:fs"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"
import {parseArgs} from "node:util"
import {build, preview} from "vite"

const {values} = parseArgs({options: {port: {type: "string"}, offline: {type: "string"}}})
if (typeof values.offline === "string" && !/^[a-f0-9-]{36}$/.test(values.offline)) {
    throw new Error("Invalid offline build identifier")
}
const port = values.port === undefined ? undefined : Number(values.port)
if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error("Expected a port between 1 and 65535.")
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const cache = resolve(root, "../../../node_modules/.vite/opendaw-studio-bundled")
await mkdir(cache, {recursive: true})
const outDir = values.offline ? join(cache, values.offline) : await mkdtemp(join(cache, "snapshot-"))
process.env.NODE_ENV = "production"
if (values.offline && !process.env.JACKDAW_PROFILE && !process.env.VITE_JACKDAW_PROFILE) {
    process.env.JACKDAW_PROFILE = "local"
}
const config = {root, mode: "production", base: values.offline ? `/__jackdaw/${values.offline}/` : "/"}
await build({
    ...config,
    build: {outDir, emptyOutDir: false, sourcemap: false, reportCompressedSize: false},
    plugins: [{
        name: "studio-bundled-snapshot",
        transformIndexHtml(html, context) {
            if (context.path !== "/index.html") {return html}
            const workspace = Object.values(context.bundle ?? {}).find(chunk =>
                chunk.type === "chunk" && chunk.isDynamicEntry && chunk.facadeModuleId?.endsWith("/src/ui/App.tsx"))
            const links = workspace ? [{
                tag: "link", injectTo: "head", attrs: {
                    rel: "modulepreload", crossorigin: true, href: config.base + workspace.fileName
                }
            }] : []
            if (!values.offline) {return links}
            return [...links, {tag: "script", injectTo: "head-prepend", children: `{
                const url = new URL(location.href)
                url.searchParams.delete("jackdaw-offline")
                history.replaceState(history.state, "", url)
                const runningBase = ${JSON.stringify(config.base)}
                ${readFileSync(join(root, "dev/offline.js"), "utf8")}
            }`}]
        },
        configResolved({plugins}) {
            for (const plugin of plugins) {
                if (plugin.name === "generate-date-json") {plugin.buildStart = undefined}
                if (plugin.name === "vite:compression") {plugin.closeBundle = undefined}
            }
        }
    }]
})
if (!values.offline) {
    const server = await preview({...config, build: {outDir}, preview: {host: "localhost", port, strictPort: true}})
    server.printUrls()
}
