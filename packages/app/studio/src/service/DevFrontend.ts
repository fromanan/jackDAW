import {isAbsent, Provider, Option, Terminator, tryCatch} from "@opendaw/lib-std"
import {DevProviders} from "./DevProviders"
import {DevView} from "./DevView"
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

    export const refresh = async (service: StudioService, target: string, valid: Provider<boolean>): Promise<void> => {
        const revision = crypto.randomUUID()
        if (target.startsWith("provider/")) {
            const path = target.slice("provider".length)
            const [original, replacement] = await Promise.all([import(/* @vite-ignore */ path), load(path, revision)])
            const name = path.endsWith("dialogs.tsx") ? "Dialogs" : path.split("/").pop()?.split(".")[0]
            if (isAbsent(name)) {throw new Error("Missing provider name")}
            if (valid()) {DevProviders.replace(original[name], replacement[name])}
            return
        }
        if (target === "frontend" || target.startsWith("panel")) {
            const module: typeof import("@/ui/workspace/PanelFactory") =
                await load("/src/ui/workspace/PanelFactory.tsx", revision)
            const panel = panels.get(target.slice(6))
            if (!valid()) {return}
            await service.panelLayout.refresh(module.createPanelFactory(service), new Set(isAbsent(panel) ? [] : [panel]), valid)
            if (target !== "frontend") {return}
        }
        const mount = current.mount.unwrap("App chrome")
        if (target === "menu") {
            const module: typeof import("./StudioMenu") = await load("/src/service/StudioMenu.ts", revision)
            if (!valid()) {return}
            service.menu = module.populateStudioMenu(service)
        }
        for (const key of ["header", "footer"] as const) {
            const path = key === "header" ? "/src/ui/header/Header.tsx" : "/src/ui/Footer.tsx"
            if (target !== "frontend" && target !== path && !(target === "menu" && key === "header")) {continue}
            const module = await load(path, revision)
            if (!valid()) {return}
            const factory = key === "header" ? module.Header : module.Footer
            const lifecycle = new Terminator()
            const result = tryCatch(() => factory({lifecycle, service}))
            if (result.status === "failure" || !(result.value instanceof HTMLElement)) {
                lifecycle.terminate()
                throw result.status === "failure" ? result.error : new Error("Invalid " + key)
            }
            const previous = mount.elements[key]
            result.value.classList.toggle("hidden", previous.classList.contains("hidden"))
            const restore = DevView.capture(previous)
            previous.replaceWith(result.value)
            restore(result.value)
            mount[key].terminate()
            mount[key].own(lifecycle)
            mount.elements[key] = result.value
        }
    }
}
