import {mkdir, mkdtemp} from "node:fs/promises"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"
import {parseArgs} from "node:util"
import {build, preview} from "vite"

const {values} = parseArgs({options: {port: {type: "string"}}})
const port = values.port === undefined ? undefined : Number(values.port)
if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error("Expected a port between 1 and 65535.")
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const cache = resolve(root, "../../../node_modules/.vite/opendaw-studio-bundled")
await mkdir(cache, {recursive: true})
const outDir = await mkdtemp(join(cache, "snapshot-"))
process.env.NODE_ENV = "production"
const config = {root, mode: "production", base: "/"}
await build({
    ...config,
    build: {outDir, emptyOutDir: false, sourcemap: false, reportCompressedSize: false},
    plugins: [{
        name: "studio-bundled-snapshot",
        configResolved({plugins}) {
            for (const plugin of plugins) {
                if (plugin.name === "generate-date-json") {plugin.buildStart = undefined}
                if (plugin.name === "vite:compression") {plugin.closeBundle = undefined}
            }
        }
    }]
})
const server = await preview({...config, build: {outDir}, preview: {host: "localhost", port, strictPort: true}})
server.printUrls()
