import {tryCatch} from "@opendaw/lib-std"
import {PanelType} from "./PanelType"
import type {Workspace} from "./Workspace"

export namespace WorkspacePreferences {
    const prefix = "jackdaw.layout."
    const read = (key: string): string => {
        const result = tryCatch(() => localStorage.getItem(prefix + key))
        if (result.status === "failure") {
            console.warn("Cannot read workspace preference", result.error)
            return ""
        }
        return result.value ?? ""
    }
    const write = (key: string, value: string): void => {
        const result = tryCatch(() => localStorage.setItem(prefix + key, value))
        if (result.status === "failure") {console.warn("Cannot save workspace preference", result.error)}
    }
    const key = (type: PanelType): string => "collapsed." + PanelType[type]

    export const collapsed = (type: PanelType, fallback: boolean): boolean => {
        const value = read(key(type))
        return value === "true" || (value !== "false" && fallback)
    }
    export const saveCollapsed = (type: PanelType, value: boolean): void => write(key(type), String(value))

    export const screen = (screens: typeof Workspace.Default): Workspace.ScreenKeys => {
        const value = read("screen")
        const valid = (name: string): name is Workspace.ScreenKeys => Object.prototype.hasOwnProperty.call(screens, name)
        return value !== "dashboard" && valid(value) ? value : "default"
    }
    export const saveScreen = (value: Workspace.ScreenKeys): void => {
        if (value !== "dashboard") {write("screen", value)}
    }
}
