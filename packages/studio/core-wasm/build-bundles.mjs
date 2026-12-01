import {readFile} from "node:fs/promises"
import {build} from "esbuild"

await build({
    entryPoints: {
        "wasm-processor": "src/processor.ts",
        "wasm-offline-worker": "src/offline-worker.ts"
    },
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
})
