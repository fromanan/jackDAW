import {isAbsent, Option, Terminator, tryCatch} from "@opendaw/lib-std"
import {PanelType} from "@/ui/workspace/PanelType"
import type {StudioService} from "./StudioService"

export namespace DevFrontend {
    type Elements = {header: HTMLElement, footer: HTMLElement}
    type Mount = {elements: Elements, header: Terminator, footer: Terminator}
    const current: {mount: Option<Mount>} = {mount: Option.None}
    const panels = new Map<string, PanelType>([
        ["Timeline", PanelType.Timeline], ["DevicePanel", PanelType.DevicePanel], ["Dashboard", PanelType.Dashboard],
        ["ContentEditor", PanelType.ContentEditor], ["BrowserPanel", PanelType.BrowserPanel], ["NotePadPanel", PanelType.Notepad],
        ["Mixer", PanelType.Mixer], ["ModulationPanel", PanelType.Modulation], ["Modular", PanelType.ModularSystem],
        ["ProjectProfileInfo", PanelType.ProjectInfo], ["PianoModePanel", PanelType.MidiFall],
        ["ShadertoyPreview", PanelType.ShadertoyPreview], ["ShadertoyEditor", PanelType.ShadertoyEditor],
        ["CodeEditorPanel", PanelType.CodeEditor], ["CompositeOverviewPanel", PanelType.CompositeOverview],
        ["TapTempo", PanelType.TapTempo], ["AnalysisPanel", PanelType.Analysis],
        ["MIDIMappingPanel", PanelType.MIDIMapping], ["FlexSpace", PanelType.EmptyFlexSpace]
    ])

    export const bind = (elements: Elements, header: Terminator, footer: Terminator): void => {
        current.mount = Option.wrap({elements, header, footer})
    }

    const load = (path: string, revision: string) => import(/* @vite-ignore */ path + "?hot=" + revision)

    export const refresh = async (service: StudioService, target: string): Promise<void> => {
        const revision = crypto.randomUUID()
        if (target === "frontend" || target.startsWith("panel")) {
            const module: typeof import("@/ui/workspace/PanelFactory") =
                await load("/src/ui/workspace/PanelFactory.tsx", revision)
            const panel = panels.get(target.slice(6))
            service.panelLayout.refresh(module.createPanelFactory(service), new Set(isAbsent(panel) ? [] : [panel]))
            if (target !== "frontend") {return}
        }
        const mount = current.mount.unwrap("App chrome")
        for (const key of ["header", "footer"] as const) {
            const path = key === "header" ? "/src/ui/header/Header.tsx" : "/src/ui/Footer.tsx"
            if (target !== "frontend" && target !== path) {continue}
            const module = await load(path, revision)
            const factory = key === "header" ? module.Header : module.Footer
            const lifecycle = new Terminator()
            const result = tryCatch(() => factory({lifecycle, service}))
            if (result.status === "failure" || !(result.value instanceof HTMLElement)) {
                lifecycle.terminate()
                throw result.status === "failure" ? result.error : new Error("Invalid " + key)
            }
            const previous = mount.elements[key]
            result.value.classList.toggle("hidden", previous.classList.contains("hidden"))
            previous.replaceWith(result.value)
            mount[key].terminate()
            mount[key].own(lifecycle)
            mount.elements[key] = result.value
        }
    }
}
