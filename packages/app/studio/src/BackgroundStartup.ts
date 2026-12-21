import {Branding} from "@/Branding"
import {BuildInfo} from "@/BuildInfo"
import {showStoragePersistDialog} from "@/AppDialogs"
import type {StudioService} from "@/service/StudioService"
import {Dialogs} from "@/ui/components/dialogs"
import {UpdateMessage} from "@/ui/UpdateMessage"
import {Tour} from "@/ui/tour/Tour"
import {reportVisitor} from "@/VisitorReporter"
import {Browser} from "@opendaw/lib-dom"
import {Promises} from "@opendaw/lib-runtime"
import {ProjectStorage, SampleGarbage, Workers} from "@opendaw/studio-core"

export namespace BackgroundStartup {
    const loadBuildInfo = async () => fetch("/build-info.json", {cache: "no-store"})
        .then(response => response.json())
        .then(json => BuildInfo.parse(json))

    const maintainStorage = async (): Promise<void> => {
        const opfsProbe = await Promises.tryCatch(Workers.Opfs.isAvailable())
        if (opfsProbe.status === "rejected" || !opfsProbe.value) {
            await Dialogs.info({
                headline: "Storage Unavailable",
                message: `The browser is blocking access to private storage, so samples, presets and projects cannot be persisted. This typically happens in Private Browsing mode. Please reopen ${Branding.ProjectName} in a regular browser window.`
            })
            return
        }
        SampleGarbage.purge().catch(console.warn)
        const purgeExpiredProjects = () => ProjectStorage.purgeExpiredProjects().catch(console.warn)
        void purgeExpiredProjects()
        setInterval(purgeExpiredProjects, 60 * 60 * 1000)
        if (Browser.isFirefox()) {
            const {status, value: persisted, error} = await Promises.tryCatch(navigator.storage.persisted())
            if (status === "rejected") {
                console.warn("Could not check storage persistence", error)
            } else if (!persisted) {
                await showStoragePersistDialog()
            }
        }
    }

    const monitorBuild = async (service: StudioService): Promise<void> => {
        if (location.origin === "http://localhost:8082" && !new URL(location.href).searchParams.has("dev")) {return}
        const {buildInfo} = service
        if (buildInfo.env === "production" && !Browser.isLocalHost()) {
            const {status, value: published, error} = await Promises.tryCatch(loadBuildInfo())
            if (status === "rejected") {
                console.warn("Could not check published build info", error)
            }
            if (status === "resolved" && published.uuid !== buildInfo.uuid) {
                console.warn("Cache issue:")
                console.warn("published uuid", published.uuid)
                console.warn("embedded uuid", buildInfo.uuid)
                Dialogs.cache()
                return
            }
            const checkExtensions = setInterval(() => {
                if (document.scripts.length > 1) {
                    Dialogs.info({
                        headline: "Warning",
                        message: "Please disable extensions to avoid undefined behavior.",
                        okText: "Ignore"
                    }).finally()
                    clearInterval(checkExtensions)
                }
            }, 5_000)
            const checkUpdates = setInterval(async () => {
                if (!navigator.onLine) {return}
                const {status, value: newBuildInfo} = await Promises.tryCatch(loadBuildInfo())
                if (status === "resolved" && newBuildInfo.uuid !== buildInfo.uuid) {
                    document.body.prepend(UpdateMessage({service}))
                    console.warn("A new version is online.")
                    clearInterval(checkUpdates)
                }
            }, 5_000)
        } else if (import.meta.env.DEV) {
            const {DevReload} = await import("@/service/DevReload")
            DevReload.install(service)
        }
    }

    export const start = (service: StudioService): void => {
        service.loadAgentConnection().catch(error => console.warn("Could not load Agent Connection", error))
        maintainStorage().catch(error => console.warn("Storage startup failed", error))
        monitorBuild(service).catch(error => console.warn("Build monitoring failed", error))
        Tour.install(service)
        reportVisitor()
    }
}
