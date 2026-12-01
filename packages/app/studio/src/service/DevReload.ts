import {EmptyExec, isNull, Option, RuntimeNotifier, UUID} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"
import {Project, ProjectMeta, ProjectProfile, Workers} from "@opendaw/studio-core"
import JSZip from "jszip"
import {Dialogs} from "@/ui/components/dialogs"
import type {StudioService} from "@/service/StudioService"
import {DevScopedUpdates} from "./DevScopedUpdates"
import {DevUpdateProtocol} from "./DevUpdateProtocol"

export namespace DevReload {
    const DraftKey = "opendaw.dev-reload.draft"

    let approved = false
    const actions = {request: EmptyExec}

    export const isApproved = (): boolean => approved
    export const canRequest = (): boolean => actions.request !== EmptyExec
    export const request = (): void => actions.request()

    const readRevision = async (): Promise<DevUpdateProtocol.Snapshot> => {
        const response = await fetch(DevUpdateProtocol.RevisionRoute, {
            cache: "no-store", signal: AbortSignal.timeout(2_000)
        })
        if (!response.ok) {throw new Error("Development server is unavailable")}
        return DevUpdateProtocol.Snapshot.parse(await response.json())
    }

    const writeDraft = async (profile: ProjectProfile): Promise<void> => {
        const previous = sessionStorage.getItem(DraftKey)
        const path = `.dev-reload-${crypto.randomUUID()}.zip`
        const zip = new JSZip()
        zip.file("project.od", profile.project.toArrayBuffer() as ArrayBuffer)
        zip.file("meta.json", JSON.stringify(profile.meta))
        if (profile.saved()) {
            zip.file("uuid", UUID.toString(profile.uuid))
            zip.file("saved-modified", profile.lastSavedModified)
        }
        profile.cover.ifSome(bytes => zip.file("cover", bytes))
        await Workers.Opfs.write(path, await zip.generateAsync({type: "uint8array"}))
        sessionStorage.setItem(DraftKey, path)
        if (!isNull(previous)) {await Workers.Opfs.delete(previous).catch(console.warn)}
    }

    const clearDraft = async (): Promise<void> => {
        const path = sessionStorage.getItem(DraftKey)
        if (isNull(path)) {return}
        await Workers.Opfs.delete(path)
        sessionStorage.removeItem(DraftKey)
    }

    export const restore = async (service: StudioService): Promise<Option<ProjectProfile>> => {
        const path = sessionStorage.getItem(DraftKey)
        if (isNull(path)) {return Option.None}
        const bytes = await Workers.Opfs.read(path)
        const zip = await JSZip.loadAsync(bytes)
        const data = zip.file("project.od")
        const metadata = zip.file("meta.json")
        if (isNull(data) || isNull(metadata)) {throw new Error("Development draft is incomplete")}
        const project = await data.async("arraybuffer").then(buffer => Project.loadAnyVersion(service, buffer))
        const meta = ProjectMeta.fromJSON(JSON.parse(await metadata.async("string")))
        const cover = zip.file("cover")
        const coverBytes = isNull(cover) ? Option.None : Option.wrap(await cover.async("arraybuffer"))
        const savedUuid = zip.file("uuid")
        const savedModified = zip.file("saved-modified")
        if (!isNull(savedUuid) && !isNull(savedModified)) {
            const uuid = UUID.parse(UUID.asString(await savedUuid.async("string")))
            const modified = await savedModified.async("string")
            return Option.wrap(new ProjectProfile(uuid, project, meta, coverBytes, true, Option.wrap(modified)))
        }
        const profile = new ProjectProfile(UUID.generate(), project, meta, coverBytes)
        if (!profile.meta.name.endsWith(" (recovered)")) {
            profile.updateMetaData("name", `${profile.meta.name} (recovered)`)
        } else {
            profile.updateMetaData("modified", new Date().toISOString())
        }
        return Option.wrap(profile)
    }

    export const install = (service: StudioService): void => {
        const baseline = document.querySelector<HTMLMetaElement>(`meta[name="${DevUpdateProtocol.BaselineMeta}"]`)?.content
        const [generation, revision] = baseline?.split(":") ?? []
        let seenRevision = ""
        let cacheOffline = !isNull(sessionStorage.getItem(DraftKey)) && service.hasProfile
        let cacheFailed = false
        let busy = false
        let confirming = false
        let refreshRequested = false
        const cache = async (): Promise<boolean> => {
            if (service.hasProfile && service.profile.hasUnsavedChanges()) {
                const profile = service.profile
                if (profile.project.isRecording() || profile.project.boxGraph.inTransaction()) {return false}
                await writeDraft(profile)
            } else {
                await clearDraft()
            }
            return true
        }
        const refresh = async (): Promise<void> => {
            refreshRequested = false
            cacheOffline = true
            const profile = service.projectProfileService.getValue().unwrapOrNull()
            if (profile?.project.isRecording() || profile?.project.boxGraph.inTransaction()) {
                RuntimeNotifier.notify({message: "Finish the current edit or recording before refreshing.", icon: "Info"})
                seenRevision = ""
                return
            }
            let changed = false
            const markChanged = () => {changed = true}
            const updates = profile?.project.boxGraph.subscribeToAllUpdates({onUpdate: markChanged})
            const metaUpdates = profile?.subscribeMetaData(markChanged)
            const coverUpdates = profile?.subscribeCover(markChanged)
            const ready = await Promises.tryCatch(cache().then(async cached => cached && Boolean(await readRevision())))
            updates?.terminate()
            metaUpdates?.terminate()
            coverUpdates?.terminate()
            if (ready.status === "rejected") {throw ready.error}
            if (!ready.value || changed || profile !== service.projectProfileService.getValue().unwrapOrNull()
                || profile?.project.isRecording() || profile?.project.boxGraph.inTransaction()) {
                RuntimeNotifier.notify({message: "Project changed while preparing to refresh. Please confirm again.", icon: "Info"})
                seenRevision = ""
                return
            }
            approved = true
            location.reload()
        }
        const confirmRefresh = (headline: string): void => {
            if (approved || confirming || refreshRequested) {return}
            confirming = true
            Dialogs.approve({
                headline,
                message: "Refreshing stops playback and can lose unsaved changes. Project edits will be cached locally before reloading. Unsaved Sample Editor changes will be lost.",
                approveText: "Cache and refresh",
                cancelText: "Keep editing"
            }).then(confirm => {
                confirming = false
                refreshRequested = confirm
                if (confirm) {check()}
            })
        }
        const poll = async (): Promise<void> => {
            if (refreshRequested) {return refresh()}
            const result = await Promises.tryCatch(readRevision())
            if (result.status === "rejected") {cacheOffline = true}
            if (cacheOffline && service.hasProfile) {
                const snapshot = await Promises.tryCatch(cache())
                if (snapshot.status === "rejected" && !cacheFailed) {
                    console.warn("Could not cache the openDAW draft", snapshot.error)
                    RuntimeNotifier.notify({message: "Could not cache edits locally. Keep this tab open.", icon: "Warning"})
                }
                cacheFailed = snapshot.status === "rejected"
            }
            if (result.status === "rejected") {return}
            const update = result.value
            if (update.generation === generation && update.shared <= Number(revision)) {
                await DevScopedUpdates.apply(update.changed, Number(revision))
                return
            }
            const shared = `${update.generation}:${update.shared}`
            if (shared === seenRevision || confirming) {return}
            seenRevision = shared
            confirmRefresh("Development update available")
        }
        const check = (): void => {
            if (busy || approved) {return}
            busy = true
            poll().catch(error => {
                console.warn("Could not refresh openDAW", error)
                RuntimeNotifier.notify({message: "Refresh paused. Your project is still open.", icon: "Warning"})
                seenRevision = ""
            }).finally(() => busy = false)
        }
        actions.request = () => confirmRefresh("Refresh Studio?")
        check()
        window.setInterval(check, 5_000)
    }
}
