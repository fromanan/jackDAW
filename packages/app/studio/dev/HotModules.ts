import {dirname, relative, resolve, sep} from "node:path"
import type {ModuleNode, ViteDevServer} from "vite"
import {isAbsent, isDefined} from "../../../lib/std/src/lang"

export namespace HotModules {
    export const create = (root: string) => {
        const revisions = new Map<string, number>()
        const styles = new Set<string>()
        const hot = new Map<string, number>()
        const local = (file: string) => "/" + relative(root, file).split(sep).join("/")
        const pathOf = (file: string, specifier: string) =>
            local(specifier.startsWith("@/") ? resolve(root, "src", specifier.slice(2)) : resolve(dirname(file), specifier))
        const transform = (code: string, id: string) => {
            const [file] = id.split("?")
            if (!local(file).startsWith("/src/") || !/\.tsx?$/.test(file)) {return}
            const bindings = new Map<string, string>()
            for (const match of code.matchAll(/import\s+(\w+)\s+from\s+["']([^"']+\.sass)\?inline["']/g)) {
                bindings.set(match[1], pathOf(file, match[2]))
            }
            const source = code.replace(/Html\.adoptStyleSheet\((\w+)(?:,\s*("[^"]*"))?\)/g,
                (call, binding, prefix) => {
                    const path = bindings.get(binding)
                    if (isAbsent(path)) {return call}
                    styles.add(path)
                    return "__devStyles.adopt(" + JSON.stringify(path) + ", " + binding + ", " + (prefix ?? "undefined") + ")"
                })
            const imports = source.replace(/(\bfrom\s*|\bimport\(\s*)(["'])([.@][^"']+)\2/g,
                (original, start, quote, specifier) => {
                    if (!specifier.startsWith("@/") && !specifier.startsWith(".")) {return original}
                    const path = pathOf(file, specifier)
                    const revision = revisions.get(path) ?? revisions.get(path + ".tsx") ?? revisions.get(path + ".ts")
                    return isDefined(revision) ? start + quote + specifier + "?hot=" + revision + quote : original
                })
            return source === code ? imports : 'import {DevStyles as __devStyles} from "/src/service/DevStyles.ts"\n' + imports
        }
        const update = (server: ViteDevServer, file: string, path: string, revision: number): boolean => {
            if (styles.has(path)) {hot.set(path, revision); return true}
            if (path === "/../../studio/core-wasm/dist/wasm-offline-worker.js") {
                hot.set("offline", revision)
                return true
            }
            if (path === "/../../studio/core/dist/workers-main.js") {
                hot.set("workers", revision)
                return true
            }
            if (path.startsWith("/../../studio/core-wasm/dist/") && /(?:\.wasm|\/wasm-processor\.js)$/.test(path)) {
                hot.set(path.endsWith("/stretch_wasm.wasm") ? "workers" : "engine", revision)
                return true
            }
            if (!path.startsWith("/src/ui/") || !/\.tsx?$/.test(path)) {return false}
            const targets = new Set<string>()
            const visited = new Set<ModuleNode>()
            const visit = (node: ModuleNode): boolean => {
                if (visited.has(node)) {return true}
                visited.add(node)
                if (isAbsent(node.file)) {return false}
                const name = local(node.file)
                if (!name.startsWith("/src/ui/") || !/\.tsx?$/.test(name)) {return false}
                if (name === "/src/ui/header/Header.tsx" || name === "/src/ui/Footer.tsx") {
                    targets.add(name)
                    return true
                }
                if (name === "/src/ui/workspace/PanelFactory.tsx") {
                    targets.add("panels")
                    return true
                }
                for (const parent of node.importers) {
                    if (isDefined(parent.file) && local(parent.file) === "/src/ui/workspace/PanelFactory.tsx") {
                        targets.add("panel/" + name.split("/").pop()?.replace(".tsx", ""))
                    } else if (!visit(parent)) {return false}
                }
                return true
            }
            const nodes = server.moduleGraph.getModulesByFile(file.split(sep).join("/"))
            if (isAbsent(nodes) || !Array.from(nodes).every(visit) || targets.size === 0) {return false}
            visited.forEach(node => {if (isDefined(node.file)) {revisions.set(local(node.file), revision)}})
            targets.forEach(target => hot.set(target, revision))
            return true
        }
        return {transform, update, hot}
    }
}
