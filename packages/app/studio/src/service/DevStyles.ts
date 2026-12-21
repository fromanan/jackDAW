import {Html} from "@opendaw/lib-dom"
import {isAbsent, isDefined, Provider} from "@opendaw/lib-std"

export namespace DevStyles {
    const sheets = new Map<string, {sheet: CSSStyleSheet, className: string}>()

    export const adopt = (path: string, css: string, prefix?: string): string => {
        const current = sheets.get(path)
        if (isDefined(current)) {return current.className}
        const className = Html.adoptStyleSheet(css, prefix)
        const sheet = document.adoptedStyleSheets[document.adoptedStyleSheets.length - 1]
        sheets.set(path, {sheet, className})
        return className
    }

    export const update = async (path: string, revision: number, valid: Provider<boolean>): Promise<void> => {
        const current = sheets.get(path)
        if (isAbsent(current)) {return}
        const url = path + "?inline&hot=" + revision + "&attempt=" + crypto.randomUUID()
        const {default: css} = await import(/* @vite-ignore */ url)
        if (typeof css !== "string" || !css.includes("component")) {throw new Error("Invalid stylesheet " + path)}
        const rules = css.replaceAll("component", "." + current.className)
        const candidate = new CSSStyleSheet()
        candidate.replaceSync(rules)
        if (candidate.cssRules.length === 0) {throw new Error("Empty stylesheet " + path)}
        if (valid()) {current.sheet.replaceSync(rules)}
    }
}
