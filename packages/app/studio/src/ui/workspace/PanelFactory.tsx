import {Lifecycle, panic, Provider} from "@opendaw/lib-std"
import type {LazyPanel, PanelContentFactory} from "@/ui/workspace/PanelContents.tsx"
import {createElement, JsxValue} from "@opendaw/lib-jsx"
import type {StudioService} from "@/service/StudioService.ts"
import {Timeline} from "@/ui/timeline/Timeline.tsx"
import {DevicePanel} from "@/ui/devices/panel/DevicePanel.tsx"
import {dynamicImportWithRetry} from "@/ui/components/dynamicImportWithRetry"
import {PanelType} from "@/ui/workspace/PanelType.ts"
import {FlexSpace} from "./FlexSpace"

type StudioPanel = (props: {lifecycle: Lifecycle, service: StudioService}) => JsxValue

const lazyPanel = <NAME extends string>(
    load: Provider<Promise<Record<NAME, StudioPanel>>>, name: NAME, service: StudioService
): LazyPanel => {
    const ready = dynamicImportWithRetry(load)
    return () => ready().then(module => lifecycle => module[name]({lifecycle, service}))
}

export const createPanelFactory = (service: StudioService): PanelContentFactory => ({
    create: (lifecycle: Lifecycle, type: PanelType): JsxValue | LazyPanel => {
        switch (type) {
            case PanelType.Dashboard:
                return lazyPanel(() => import("@/ui/dashboard/Dashboard.tsx"), "Dashboard", service)
            case PanelType.Timeline:
                return (<Timeline lifecycle={lifecycle} service={service}/>)
            case PanelType.ContentEditor:
                return lazyPanel(() => import("@/ui/timeline/editors/ContentEditor.tsx"), "ContentEditor", service)
            case PanelType.BrowserPanel:
                return lazyPanel(() => import("@/ui/browse/BrowserPanel.tsx"), "BrowserPanel", service)
            case PanelType.Notepad:
                return lazyPanel(() => import("@/ui/NotePadPanel"), "NotePadPanel", service)
            case PanelType.DevicePanel:
                return (<DevicePanel lifecycle={lifecycle} service={service}/>)
            case PanelType.Mixer:
                return lazyPanel(() => import("@/ui/mixer/Mixer.tsx"), "Mixer", service)
            case PanelType.Modulation:
                return lazyPanel(() => import("@/ui/modulation/ModulationPanel.tsx"), "ModulationPanel", service)
            case PanelType.ModularSystem:
                return lazyPanel(() => import("@/ui/modular/Modular.tsx"), "Modular", service)
            case PanelType.ProjectInfo:
                return lazyPanel(() => import("@/ui/info-panel/ProjectProfileInfo.tsx"), "ProjectProfileInfo", service)
            case PanelType.MidiFall:
                return lazyPanel(() => import("@/ui/piano-panel/PianoModePanel.tsx"), "PianoModePanel", service)
            case PanelType.ShadertoyPreview:
                return lazyPanel(() => import("@/ui/shadertoy/ShadertoyPreview"), "ShadertoyPreview", service)
            case PanelType.ShadertoyEditor:
                return lazyPanel(() => import("@/ui/shadertoy/ShadertoyEditor"), "ShadertoyEditor", service)
            case PanelType.CodeEditor:
                return lazyPanel(() => import("@/ui/code-editor/CodeEditorPanel"), "CodeEditorPanel", service)
            case PanelType.CompositeOverview:
                return () => import("@/ui/composite-overview/CompositeOverviewPanel")
                    .then(({CompositeOverviewPanel}) => panelLifecycle => service.activeCodeEditor.match({
                        none: () => (<FlexSpace/>),
                        some: state => state.type === "composite"
                            ? (<CompositeOverviewPanel lifecycle={panelLifecycle} service={service} state={state}/>)
                            : (<FlexSpace/>)
                    }))
            case PanelType.TapTempo:
                return lazyPanel(() => import("@/ui/pages/TapTempo"), "TapTempo", service)
            case PanelType.Analysis:
                return lazyPanel(() => import("@/ui/analysis/AnalysisPanel"), "AnalysisPanel", service)
            case PanelType.MIDIMapping:
                return lazyPanel(() => import("@/ui/midi-mapping/MIDIMappingPanel"), "MIDIMappingPanel", service)
            case PanelType.EmptyFlexSpace:
                return (<FlexSpace/>)
            default:
                return panic(`Unknown type (${type})`)
        }
    }
})