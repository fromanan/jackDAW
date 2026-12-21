import {isDefined, Provider, Terminator, VitalSigns} from "@opendaw/lib-std"
import {createElement, Frag, PageFactory, RouteLocation, Router} from "@opendaw/lib-jsx"
import {WorkspacePage} from "@/ui/workspace/WorkspacePage.tsx"
import type {StudioService} from "@/service/StudioService.ts"
import {Footer} from "@/ui/Footer"
import {RoomStatus} from "@/ui/RoomStatus"
import {ChatOverlay} from "@/ui/ChatOverlay"
import {Header} from "@/ui/header/Header"
import {DemoModeRoute, DevicePreviewRoute} from "@/service/StudioNavigation"
import {SampleEditorRoute} from "@/service/SampleEditorService"
import {DevScopedUpdates} from "@/service/DevScopedUpdates"
import {DevFrontend} from "@/service/DevFrontend"
import {dynamicImportWithRetry} from "@/ui/components/dynamicImportWithRetry"
import {Promises} from "@opendaw/lib-runtime"

const lazyPage = (load: Provider<Promise<PageFactory<StudioService>>>): PageFactory<StudioService> => {
    const ready = dynamicImportWithRetry(load)
    return async context => {
        const lifetime = context.lifecycle.own(new VitalSigns())
        const result = await Promises.tryCatch(ready())
        if (lifetime.isTerminated) {return}
        if (result.status === "rejected") {throw result.error}
        return result.value(context)
    }
}

const DashboardPage = lazyPage(() => import("@/ui/pages/stats/DashboardPage").then(module => module.DashboardPage))
const ImprintPage = lazyPage(() => import("@/ui/pages/ImprintPage").then(module => module.ImprintPage))
const PrivacyPage = lazyPage(() => import("@/ui/pages/PrivacyPage").then(module => module.PrivacyPage))
const ManifestoPage = lazyPage(() => import("@/ui/pages/ManifestoPage").then(module => module.ManifestoPage))

const OpenBundlePage = lazyPage(() => import("@/ui/pages/OpenBundlePage").then(module => module.OpenBundlePage))
const CodeEditorPage = lazyPage(() => import("@/ui/pages/CodeEditorPage").then(module => module.CodeEditorPage))

const StandaloneRoutes: ReadonlySet<string> = new Set([SampleEditorRoute])

export const App = (service: StudioService) => {
    const terminator = new Terminator()
    const favicon = document.querySelector<HTMLLinkElement>("link[rel='icon']")
    if (isDefined(favicon)) {
        terminator.own(service.roomAwareness.catchupAndSubscribe(owner =>
            favicon.href = isDefined(owner.getValue()) ? "/favicon-live.svg" : "/favicon.svg"))
    }
    const headerLife = terminator.own(new Terminator())
    const footerLife = terminator.own(new Terminator())
    const header: HTMLElement = <Header lifecycle={headerLife} service={service}/>
    const footer: HTMLElement = <Footer lifecycle={footerLife} service={service}/>
    const elements = {header, footer}
    if (import.meta.env.DEV) {DevFrontend.bind(elements, headerLife, footerLife)}
    terminator.own(RouteLocation.get().catchupAndSubscribe(({path}) => {
        const standalone = StandaloneRoutes.has(path)
        elements.header.classList.toggle("hidden", standalone || path === DemoModeRoute)
        elements.footer.classList.toggle("hidden", standalone || path === DemoModeRoute)
    }))
    return (
        <Frag>
            <RoomStatus lifecycle={terminator} service={service}/>
            {header}
            <Router
                runtime={terminator}
                service={service}
                fallback={() => (
                    <div style={{flex: "1 0 0", display: "flex", justifyContent: "center", alignItems: "center"}}>
                        <span style={{fontSize: "50vmin"}}>404</span>
                    </div>
                )}
                routes={[
                    {path: "/", factory: WorkspacePage, reuse: true},
                    {path: "/create", factory: WorkspacePage, reuse: true},
                    {path: "/preferences", factory: lazyPage(() => import("@/ui/pages/PreferencesPage").then(module => module.PreferencesPage))},
                    {path: "/storage", factory: lazyPage(() => import("@/ui/pages/StoragePage").then(module => module.StoragePage))},
                    {path: "/storage/samples", factory: lazyPage(() => import("@/ui/pages/SampleFormatsPage").then(module => module.SampleFormatsPage))},
                    {path: "/imprint", factory: DevScopedUpdates.page("ImprintPage", ImprintPage)},
                    {path: "/privacy", factory: DevScopedUpdates.page("PrivacyPage", PrivacyPage)},
                    {path: "/manifesto", factory: DevScopedUpdates.page("ManifestoPage", ManifestoPage)},
                    {path: "/changelog", factory: lazyPage(() => import("@/ui/pages/ChangelogPage").then(module => module.ChangelogPage))},
                    {path: "/icons", factory: lazyPage(() => import("@/ui/pages/IconsPage.tsx").then(module => module.IconsPage))},
                    {path: "/code", factory: CodeEditorPage},
                    {path: "/scripting", factory: CodeEditorPage},
                    {path: SampleEditorRoute, factory: lazyPage(() => import("@/ui/pages/SampleEditorPage").then(module => module.SampleEditorPage))},
                    {path: "/components", factory: lazyPage(() => import("@/ui/pages/ComponentsPage.tsx").then(module => module.ComponentsPage))},
                    {path: "/automation", factory: lazyPage(() => import("@/ui/pages/AutomationPage.tsx").then(module => module.AutomationPage))},
                    {path: "/errors", factory: lazyPage(() => import("@/ui/pages/ErrorsPage.tsx").then(module => module.ErrorsPage))},
                    {path: "/upload", factory: lazyPage(() => import("@/ui/pages/SampleUploadPage.tsx").then(module => module.SampleUploadPage))},
                    {path: "/colors", factory: lazyPage(() => import("@/ui/pages/ColorsPage").then(module => module.ColorsPage))},
                    {path: "/graph", factory: lazyPage(() => import("@/ui/pages/GraphPage").then(module => module.GraphPage))},
                    {path: "/signal-graph", factory: lazyPage(() => import("@/ui/pages/SignalGraphPage").then(module => module.SignalGraphPage))},
                    {path: "/stats", factory: DashboardPage},
                    {
                        path: "/users", factory: (context) => {
                            history.replaceState(null, "", "/stats")
                            return DashboardPage(context)
                        }
                    },
                    {path: "/open-bundle/*", factory: OpenBundlePage},
                    {path: "/open-stage", factory: OpenBundlePage},
                    {path: "/open-project", factory: lazyPage(() => import("@/ui/pages/OpenProjectPage").then(module => module.OpenProjectPage))},
                    {path: "/test", factory: lazyPage(() => import("@/ui/pages/TestPage").then(module => module.TestPage))},
                    {path: "/testing", factory: lazyPage(() => import("@/ui/pages/TestingPage").then(module => module.TestingPage))},
                    {path: "/performance", factory: lazyPage(() => import("@/ui/pages/PerformancePage").then(module => module.PerformancePage))},
                    {path: "/performance/sample-read", factory: lazyPage(() => import("@/ui/pages/SampleReadPage").then(module => module.SampleReadPage))},
                    {path: "/join/*", factory: lazyPage(() => import("@/ui/pages/JoinRoomPage").then(module => module.JoinRoomPage))},
                    {path: "/contests/*", factory: lazyPage(() => import("@/ui/pages/contest/ContestPage").then(module => module.ContestPage))},
                    {path: DevicePreviewRoute, factory: lazyPage(() => import("@/ui/pages/DevicePreviewPage").then(module => module.DevicePreviewPage))},
                    {path: DemoModeRoute, factory: lazyPage(() => import("@/ui/pages/DemoModePage").then(module => module.DemoModePage))}
                ]}
            />
            <ChatOverlay lifecycle={terminator} service={service}/>
            {footer}
        </Frag>
    )
}
