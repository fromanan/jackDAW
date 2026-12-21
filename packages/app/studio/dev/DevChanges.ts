import {createHash} from "node:crypto"
import {existsSync, readFileSync} from "node:fs"
import {resolve} from "node:path"
import {isDefined, type Procedure, tryCatch} from "../../../lib/std/src/lang"

export namespace DevChanges {
    const fingerprint = (file: string): string => {
        const result = tryCatch(() => createHash("sha256").update(readFileSync(file)).digest("hex"))
        if (result.status === "success") {return result.value}
        if (existsSync(file)) {console.warn("Could not compare development module", file, result.error)}
        return ""
    }

    export const create = () => {
        const observed = new Map<string, string>()
        const pending = new Map<string, ReturnType<typeof setTimeout>>()
        const observe = (file: string): void => {
            const key = resolve(file)
            if (!observed.has(key)) {observed.set(key, fingerprint(key))}
        }
        const watch = (event: string, file: string, onChange: Procedure<string>): void => {
            if (event !== "add" && event !== "change" && event !== "unlink") {return}
            const key = resolve(file)
            if (!observed.has(key)) {return}
            const previous = pending.get(key)
            if (isDefined(previous)) {clearTimeout(previous)}
            pending.set(key, setTimeout(() => {
                pending.delete(key)
                const next = fingerprint(key)
                if (next === observed.get(key)) {return}
                observed.set(key, next)
                onChange(key)
            }, 350))
        }
        const close = (): void => {
            pending.forEach(timer => clearTimeout(timer))
            pending.clear()
        }
        return {observe, watch, close}
    }
}
