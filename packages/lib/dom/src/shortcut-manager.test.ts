// @vitest-environment jsdom
import {describe, expect, it, vi} from "vitest"
import {Key} from "./key"
import {ShortcutDefinitions} from "./shortcut-definitions"
import {Shortcut, ShortcutManager} from "./shortcut-manager"

describe("browser refresh shortcuts", () => {
    it("lets Ctrl+R reach the browser even when an old Studio binding was saved", () => {
        const nativeRefresh = Shortcut.of(Key.KeyR, {ctrl: true})
        const restartRecording = Shortcut.of(Key.KeyR, {ctrl: true, alt: true})
        const definitions = {restart: {shortcut: restartRecording, description: "Restart recording"}}
        ShortcutDefinitions.fromJSON(definitions, {restart: nativeRefresh.toJSON()})
        expect(definitions.restart.shortcut.equals(nativeRefresh)).toBe(false)
        const manager = ShortcutManager.get()
        const context = manager.createContext(() => true, "Refresh test")
        const run = vi.fn()
        context.register(definitions.restart.shortcut, run)
        const refresh = new KeyboardEvent("keydown", {code: Key.KeyR, key: "r", ctrlKey: true, cancelable: true})
        const restart = new KeyboardEvent("keydown", {code: Key.KeyR, key: "r", ctrlKey: true, altKey: true, cancelable: true})
        manager.handleEvent(refresh)
        expect(refresh.defaultPrevented).toBe(false)
        manager.handleEvent(restart)
        expect(restart.defaultPrevented).toBe(true)
        expect(run).toHaveBeenCalledOnce()
        context.terminate()
    })
})
