import {tryCatch} from "@opendaw/lib-std"

export namespace PanelSizes {
    type Key = "devices" | "editor" | "mixer" | "shader"
    const prefix = "jackdaw.layout."

    export const read = (key: Key, fallback: number): number => {
        const result = tryCatch(() => Number(localStorage.getItem(prefix + key)))
        if (result.status === "failure") {
            console.warn("Cannot read panel size", result.error)
            return fallback
        }
        const value = result.value
        const valid = key === "devices" ? value >= 280 && value <= 32768 : value > 0 && value < 1
        return valid ? value : fallback
    }

    export const save = (key: Key, value: number): void => {
        const result = tryCatch(() => {
            if (value === 0) {localStorage.removeItem(prefix + key)}
            else {localStorage.setItem(prefix + key, String(value))}
        })
        if (result.status === "failure") {console.warn("Cannot save panel size", result.error)}
    }
}
