import {isDefined, tryCatch} from "@opendaw/lib-std"

export namespace LibraryPins {
    const prefix = "studio.offline.v1."

    export const saved = (key: string): ReadonlyArray<string> => {
        const result = tryCatch(() => JSON.parse(localStorage.getItem(prefix + key) ?? "[]"))
        if (result.status === "failure") {throw result.error}
        if (!Array.isArray(result.value) || !result.value.every(value => typeof value === "string")) {
            throw new Error("Unreadable offline library")
        }
        return result.value
    }

    export const pin = (key: string, assets: ReadonlyArray<string>): void =>
        localStorage.setItem(prefix + key, JSON.stringify(assets))

    export const release = (key: string): void => localStorage.removeItem(prefix + key)

    export const protectedAssets = (): ReadonlySet<string> => {
        const result = new Set<string>()
        for (let index = 0; index < localStorage.length; index++) {
            const key = localStorage.key(index)
            if (isDefined(key) && key.startsWith(prefix)) {
                saved(key.slice(prefix.length)).forEach(asset => result.add(asset))
            }
        }
        return result
    }
}
