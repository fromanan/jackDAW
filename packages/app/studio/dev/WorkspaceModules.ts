import {build} from "esbuild"
import {resolve} from "node:path"
import type {Plugin, ViteDevServer} from "vite"
import type {Procedure} from "../../../lib/std/src/lang"
import {isDefined} from "../../../lib/std/src/lang"

export namespace WorkspaceModules {
    const entry = /\/packages\/(?:lib\/(?:std|box|dom|dsp|fusion|jsx|midi|runtime|wasm-worker|xml|dawproject)|studio\/(?:adapters|boxes|enums))\/dist\/index\.js$/

    export const create = (observe: Procedure<string>) => {
        const inputs = new Map<string, Set<string>>()
        const plugin: Plugin = {
            name: "studio-workspace-modules", enforce: "pre", apply: "serve",
            async load(id) {
                if (!entry.test(id)) {return}
                const result = await build({
                    entryPoints: [id], bundle: true, packages: "external", target: "esnext", format: "esm",
                    metafile: true, write: false, sourcemap: "inline", logLevel: "silent"
                })
                const files = new Set(Object.keys(result.metafile.inputs).map(file => resolve(file)))
                for (const file of files) {
                    this.addWatchFile(file)
                    observe(file)
                }
                inputs.set(id, files)
                return result.outputFiles[0].text
            }
        }
        const invalidate = (server: ViteDevServer, file: string): void => {
            inputs.forEach((files, id) => {
                if (!files.has(file)) {return}
                const module = server.moduleGraph.getModuleById(id)
                if (isDefined(module)) {server.moduleGraph.invalidateModule(module)}
            })
        }
        return {plugin, invalidate}
    }
}
