import ts from "typescript"
import {dirname, relative, resolve, sep} from "node:path"
import type {ViteDevServer} from "vite"
import {isAbsent, isDefined} from "../../../lib/std/src/lang"

export namespace HotModules {
    export const create = (root: string) => {
        const revisions = new Map<string, number>()
        const styles = new Set<string>()
        const parents = new Map<string, Array<string>>()
        const index = (server: ViteDevServer, file: string): void => {
            const nodes = server.moduleGraph.getModulesByFile(file.split(sep).join("/"))
            if (isAbsent(nodes)) {return}
            const paths = new Set<string>()
            nodes.forEach(node => node.importers.forEach(parent => paths.add(isDefined(parent.file) ? local(parent.file) : "")))
            if (paths.size > 0) {parents.set(local(file), Array.from(paths))}
        }
        const hot = new Map<string, number>()
        const local = (file: string) => "/" + relative(root, file).split(sep).join("/")
        const pathOf = (file: string, specifier: string) =>
            local(specifier.startsWith("@/") ? resolve(root, "src", specifier.slice(2)) : resolve(dirname(file), specifier))
        const transform = (code: string, id: string) => {
            const [file] = id.split("?")
            if (file.replaceAll("\\", "/").endsWith("/vite/dist/client/client.mjs")) {
                // Dynamic imports need Vite's query helper even with its HMR transport disabled.
                return code.replace("transport.connect(createHMRHandler(handleMessage));", "")
            }
            if (!local(file).startsWith("/src/") || !/\.tsx?$/.test(file)) {return}
            if (!code.includes("adoptStyleSheet") && revisions.size === 0) {return}
            const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest)
            const bindings = new Map<string, string>()
            const edits: Array<{start: number, end: number, value: string}> = []
            const visit = (node: ts.Node): void => {
                const specifier = ts.isImportDeclaration(node) || ts.isExportDeclaration(node) ? node.moduleSpecifier
                    : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword ? node.arguments[0] : undefined
                if (isDefined(specifier) && ts.isStringLiteralLike(specifier)) {
                    const name = specifier.text
                    const binding = ts.isImportDeclaration(node) ? node.importClause?.name?.text : undefined
                    if (isDefined(binding) && name.endsWith(".sass?inline")) {
                        bindings.set(binding, pathOf(file, name.split("?")[0]))
                    }
                    if (name.startsWith("@/") || name.startsWith(".")) {
                        const path = pathOf(file, name.split("?")[0])
                        const revision = revisions.get(path) ?? revisions.get(path + ".tsx") ?? revisions.get(path + ".ts")
                            ?? revisions.get(path + "/index.ts")
                        if (isDefined(revision)) {
                            edits.push({start: specifier.getStart(source), end: specifier.end,
                                value: JSON.stringify(name + (name.includes("?") ? "&" : "?") + "hot=" + revision)})
                        }
                    }
                }
                if (ts.isCallExpression(node) && node.arguments.length > 0 && ts.isPropertyAccessExpression(node.expression)
                    && node.expression.name.text === "adoptStyleSheet" && node.expression.expression.getText(source) === "Html") {
                    const path = bindings.get(node.arguments[0].getText(source))
                    if (isDefined(path)) {
                        styles.add(path)
                        edits.push({start: node.getStart(source), end: node.arguments[0].getStart(source),
                            value: "__devStyles.adopt(" + JSON.stringify(path) + ", "})
                    }
                }
                ts.forEachChild(node, visit)
            }
            visit(source)
            if (edits.length === 0) {return}
            const result = edits.sort((left, right) => right.start - left.start)
                .reduce((text, edit) => text.slice(0, edit.start) + edit.value + text.slice(edit.end), code)
            return edits.some(edit => edit.value.startsWith("__devStyles"))
                ? 'import {DevStyles as __devStyles} from "/src/service/DevStyles.ts"\n' + result : result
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
                hot.set(path.endsWith("/stretch_wasm.wasm") ? "workers" : "engine/" + path.split("/").pop(), revision)
                return true
            }
            const eligible = (name: string) => name.startsWith("/src/") && /\.(tsx?|svg|json)$/.test(name)
                && !/^\/src\/(?:boot|main|service\/Dev|service\/StudioService|ui\/workspace\/PanelType)/.test(name)
            if (!eligible(path) && !/\.s[ac]ss$/.test(path)) {return false}
            const targets = new Set<string>()
            const visited = new Set<string>()
            const visit = (name: string): boolean => {
                if (visited.has(name)) {return true}
                visited.add(name)
                if (styles.has(name)) {targets.add(name); return true}
                if (!eligible(name) && !/\.s[ac]ss$/.test(name)) {return false}
                if (/^\/src\/opendaw-api\/(?:Community|Open(?:Preset|Sample|Soundfont|Wclap))API\.ts$/.test(name)
                    || name === "/src/ui/components/dialogs.tsx" || name === "/src/service/ArmedCaptures.ts") {
                    targets.add("provider" + name)
                    return true
                }
                if (name === "/src/service/StudioMenu.ts") {targets.add("menu"); return true}
                if (name === "/src/ui/header/Header.tsx" || name === "/src/ui/Footer.tsx") {
                    targets.add(name)
                    return true
                }
                if (name === "/src/ui/workspace/PanelFactory.tsx") {
                    targets.add("panels")
                    return true
                }
                index(server, resolve(root, name.slice(1)))
                const importers = parents.get(name)
                if (isAbsent(importers) || importers.length === 0) {return false}
                for (const parent of importers) {
                    if (parent === "/src/ui/workspace/PanelFactory.tsx" && name.endsWith(".tsx")) {
                        targets.add("panel/" + name.split("/").pop()?.replace(".tsx", ""))
                    } else if (!visit(parent)) {return false}
                }
                return true
            }
            index(server, file)
            if (!visit(path) || targets.size === 0) {return false}
            visited.forEach(name => revisions.set(name, revision))
            targets.forEach(target => hot.set(target, revision))
            return true
        }
        return {transform, update, hot, styles, revisions, parents, index}
    }
}
