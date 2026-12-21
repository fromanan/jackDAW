import {afterEach, beforeEach, expect, it, vi} from "vitest"
import {IconSymbol} from "@opendaw/studio-enums"
import {PanelState} from "./PanelState"
import {PanelType} from "./PanelType"
import {WorkspacePreferences} from "./WorkspacePreferences"

beforeEach(() => {
    const values = new Map<string, string>()
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => values.get(key),
        setItem: (key: string, value: string) => values.set(key, value)
    })
})
afterEach(() => vi.unstubAllGlobals())

const panel = (panelType: PanelType, fixed = false) => PanelState.create({
    type: "panel", name: "Mixer", icon: IconSymbol.Mixing, panelType,
    constrains: {type: "flex", minSize: 0, flex: 1},
    ...(fixed ? {notMinimizable: true as const} : {minimized: true as const})
})

it("restores panel choices without collapsing required panels", () => {
    panel(PanelType.Mixer).isMinimized = false
    expect(panel(PanelType.Mixer).isMinimized).toBe(false)
    expect(panel(PanelType.BrowserPanel).isMinimized).toBe(true)
    panel(PanelType.Mixer).isMinimized = true
    expect(panel(PanelType.Mixer).isMinimized).toBe(true)
    expect(panel(PanelType.Mixer, true).isMinimized).toBe(false)
})

it("keeps the last project view when returning to the dashboard", async () => {
    const {DefaultWorkspace} = await import("./Default")
    WorkspacePreferences.saveScreen("mixer")
    WorkspacePreferences.saveScreen("dashboard")
    expect(WorkspacePreferences.screen(DefaultWorkspace)).toBe("mixer")
    localStorage.setItem("jackdaw.layout.screen", "toString")
    expect(WorkspacePreferences.screen(DefaultWorkspace)).toBe("default")
})
