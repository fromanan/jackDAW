import {expect, it} from "vitest"
import {resolve} from "node:path"
import {HotModules} from "../../dev/HotModules"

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
