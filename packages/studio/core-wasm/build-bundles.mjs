import {readFile} from "node:fs/promises"
import {build} from "esbuild"

const options = {
    bundle: true,
    format: "esm",
    platform: "browser",
    minify: true,
    sourcemap: true,
    outdir: "dist",
    plugins: [{
        name: "nam-wasm-sourcemaps",
        setup(build) {
            build.onLoad({filter: /[/\\]@opendaw[/\\]nam-wasm[/\\]dist[/\\][^/\\]+\.js$/}, async ({path}) => {
                const contents = await readFile(path, "utf8")
                // nam-wasm ships maps that reference unpublished TypeScript sources.
                return {contents: contents.replace(/^\/\/# sourceMappingURL=[^\r\n]+$/m, "")}
            })
        }
    }]
}

await build({
    ...options,
    entryPoints: {"wasm-processor": "src/processor.ts"},
    alias: {"@msgpack/msgpack": "../core-processors/worklet-msgpack.mjs"}
})
await build({...options, entryPoints: {"wasm-offline-worker": "src/offline-worker.ts"}})
