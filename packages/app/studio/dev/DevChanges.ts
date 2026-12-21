import {createHash} from "node:crypto"
import {readFile} from "node:fs/promises"
import {resolve} from "node:path"
import {isDefined, type Procedure} from "../../../lib/std/src/lang"

export namespace DevChanges {
    const fingerprint = async (file: string): Promise<string> => readFile(file).then(bytes =>
        createHash("sha256").update(bytes).digest("hex"), error => {
        if (error.code === "ENOENT") {return ""}
        throw error
    })

    export const create = () => {
        const observed = new Map<string, Promise<string>>()
        const pending = new Map<string, Procedure<string>>()
        const state = {version: 0, closed: false}
        const observe = (file: string): void => {
            const key = resolve(file)
            if (!observed.has(key)) {
                observed.set(key, fingerprint(key).catch(error => {
                    console.warn("Initial module read failed", key, error)
                    return ""
                }))
            }
        }
        const timers = new Set<ReturnType<typeof setTimeout>>()
        const schedule = (delay: number, stable = new Map<string, string>()): void => {
            timers.forEach(timer => clearTimeout(timer))
            timers.clear()
            const version = ++state.version
            const timer = setTimeout(async () => {
                timers.delete(timer)
                const batch = Array.from(pending.keys())
                const results = await Promise.allSettled(batch.map(fingerprint))
                if (state.closed || version !== state.version) {return}
                const current = new Map<string, string>()
                results.forEach((result, index) => {
                    if (result.status === "fulfilled") {current.set(batch[index], result.value)}
                    else {console.warn("Waiting for readable development module", batch[index], result.reason)}
                })
                if (current.size !== batch.length) {schedule(1500); return}
                if (batch.some(file => stable.get(file) !== current.get(file))) {schedule(120, current); return}
                const previous = await Promise.all(batch.map(file => observed.get(file)))
                if (state.closed || version !== state.version) {return}
                batch.forEach((file, index) => {
                    const notify = pending.get(file)
                    pending.delete(file)
                    const next = current.get(file)
                    if (isDefined(next) && next !== previous[index]) {
                        observed.set(file, Promise.resolve(next))
                        notify?.(file)
                    }
                })
            }, delay)
            timers.add(timer)
        }
        const watch = (event: string, file: string, onChange: Procedure<string>): void => {
            if (state.closed || !["add", "change", "unlink"].includes(event)) {return}
            const key = resolve(file)
            if (!observed.has(key)) {return}
            pending.set(key, onChange)
            schedule(350)
        }
        const close = (): void => {
            state.closed = true
            timers.forEach(timer => clearTimeout(timer))
            timers.clear()
            pending.clear()
        }
        return {observe, watch, close, observed}
    }
}
