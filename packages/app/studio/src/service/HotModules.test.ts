import {expect, it} from "vitest"
import {readFileSync} from "node:fs"
import {createRequire} from "node:module"
import {dirname, resolve} from "node:path"
import {HotModules} from "../../dev/HotModules"

it("keeps the installed Vite import helpers without opening its disabled HMR connection", () => {
    const path = resolve(dirname(createRequire(import.meta.url).resolve("vite/package.json")), "dist/client/client.mjs")
    const source = readFileSync(path, "utf8")
    const result = HotModules.create(process.cwd()).transform(source, path)
    expect(result).not.toEqual(source)
    expect(result).toContain("function injectQuery(")
    expect(result).not.toContain("transport.connect(createHMRHandler")
})

it("tracks multiline style bindings without editing comments or quoted source", () => {
    const modules = HotModules.create(process.cwd())
    const source = `import theme from './Panel.sass?inline'
        // Html.adoptStyleSheet(theme)
        const literal = "Html.adoptStyleSheet(theme)"
        const style = Html.adoptStyleSheet(
            theme, 'Panel'
        )`
    const result = modules.transform(source, resolve("src/ui/Panel.tsx"))
    expect(result?.split("\n")[1]).toContain("import theme")
    expect(result).toContain('__devStyles.adopt("/src/ui/Panel.sass", theme')
    expect(result).toContain('// Html.adoptStyleSheet(theme)')
    expect(result).toContain('"Html.adoptStyleSheet(theme)"')
})
