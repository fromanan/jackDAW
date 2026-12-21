import {EmptyExec, isNull, Option, RuntimeNotifier, Terminator, UUID} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"
import {
    Project, ProjectEditHistory, ProjectEditorState, ProjectMeta, ProjectMigration, ProjectPaths, ProjectProfile, Workers
} from "@opendaw/studio-core"
import {Dialogs} from "@/ui/components/dialogs"
import type {StudioService} from "@/service/StudioService"
import {DevScopedUpdates} from "./DevScopedUpdates"
import {DevDiagnostics} from "./DevDiagnostics"
import {DevHot} from "./DevHot"
import {DevUpdateProtocol} from "./DevUpdateProtocol"

export namespace DevReload {
    const DraftKey = "opendaw.dev-reload.draft"
    const CheckInterval = 1_000
    const MaxRetryInterval = 60_000
    const DraftIdentityFile = "draft.json"
    const DraftBaselineFile = "baseline-v1.bin"

    let approved = false
    let draftGeneration = 0
    const actions = {request: EmptyExec, agent: (): boolean => false}

    export const requestAgentRefresh = (): boolean => actions.agent()

    export const isApproved = (): boolean => approved
    export const canRequest = (): boolean => actions.request !== EmptyExec
    export const request = (): void => actions.request()

    const readRevision = async (): Promise<Option<DevUpdateProtocol.Snapshot>> => {
        const result = await Promises.tryCatch(fetch(DevUpdateProtocol.RevisionRoute, {
            cache: "no-store", signal: AbortSignal.timeout(2_000)
        }))
        if (result.status === "rejected") {
            if (result.error instanceof TypeError || result.error instanceof DOMException
                && result.error.name === "TimeoutError") {return Option.None}
            throw result.error
        }
        if ([502, 503, 504].includes(result.value.status)) {return Option.None}
        if (!result.value.ok) {throw new Error(`Could not read the development revision (HTTP ${result.value.status})`)}
        return Option.wrap(DevUpdateProtocol.Snapshot.parse(await result.value.json()))
    }

    const writeDraft = async (profile: ProjectProfile): Promise<boolean> => {
        const generation = draftGeneration
        const previous = sessionStorage.getItem(DraftKey)
        const path = `.dev-reload-${crypto.randomUUID()}`
        const encoder = new TextEncoder()
        const {boxGraph} = profile.project
        const entries = [
            {name: ProjectPaths.ProjectFile, bytes: ProjectEditorState.encodeProject(boxGraph)},
            {name: ProjectPaths.ProjectEditorFile, bytes: ProjectEditorState.encode(boxGraph, "")},
            {name: ProjectPaths.ProjectMetaFile, bytes: encoder.encode(JSON.stringify(profile.meta))}
        ]
        entries.push({name: DraftIdentityFile, bytes: encoder.encode(JSON.stringify({
            uuid: UUID.toString(profile.uuid), modified: profile.lastSavedModified,
            saved: profile.saved(), dirty: profile.hasUnsavedChanges()
        }))})
        if (profile.hasUnsavedChanges()) {
            profile.draftBaseline().ifSome(bytes => entries.push({name: DraftBaselineFile, bytes: bytes.slice()}))
        }
        profile.cover.ifSome(bytes => entries.push({name: ProjectPaths.ProjectCoverFile, bytes: new Uint8Array(bytes)}))
        const history = ProjectEditHistory.capture(profile.project.editing)
        await Workers.Opfs.writeBatch(path, entries)
        await ProjectEditHistory.write(path, entries[0].bytes, history).catch(ProjectEditHistory.warn)
        if (generation !== draftGeneration) {
            await Workers.Opfs.delete(path).catch(console.warn)
            return false
        }
        sessionStorage.setItem(DraftKey, path)
        if (!isNull(previous)) {await Workers.Opfs.delete(previous).catch(console.warn)}
        return true
    }

    export const discardDraft = async (): Promise<void> => {
        draftGeneration++
        const path = sessionStorage.getItem(DraftKey)
        if (isNull(path)) {return}
        sessionStorage.removeItem(DraftKey)
        await Workers.Opfs.delete(path).catch(console.warn)
    }

    const writeDraftEditor = async (profile: ProjectProfile, path: string, generation: number): Promise<boolean> => {
        const bytes = ProjectEditorState.encode(profile.project.boxGraph, "")
        await Workers.Opfs.write(`${path}/${ProjectPaths.ProjectEditorFile}`, bytes)
        if (generation === draftGeneration) {return true}
        await Workers.Opfs.delete(path).catch(console.warn)
        return false
    }

    export const restore = async (service: StudioService): Promise<Option<ProjectProfile>> => {
        const path = sessionStorage.getItem(DraftKey)
        if (isNull(path)) {return Option.None}
        if (path.endsWith(".zip")) {return restoreLegacyDraft(service, path)}
        const read = (name: string) => Workers.Opfs.read(`${path}/${name}`)
        const readOptional = async (name: string) => await Workers.Opfs.exists(`${path}/${name}`)
            ? Option.wrap(await read(name)) : Option.None
        const [data, metadata, editor, cover, identity] = await Promise.all([
            read(ProjectPaths.ProjectFile), read(ProjectPaths.ProjectMetaFile),
            Promises.tryCatch(readOptional(ProjectPaths.ProjectEditorFile)),
            readOptional(ProjectPaths.ProjectCoverFile), read(DraftIdentityFile)
        ])
        if (editor.status === "rejected") {console.warn("Could not read draft editor state", editor.error)}
        const skeleton = ProjectEditorState.decodeProject(data.buffer,
            editor.status === "resolved" ? editor.value : Option.None, "")
        await ProjectMigration.migrate(service, skeleton)
        const project = Project.fromSkeleton(service, skeleton)
        const decoder = new TextDecoder()
        const meta = ProjectMeta.fromJSON(JSON.parse(decoder.decode(metadata)))
        const coverBytes = cover.map(bytes => bytes.slice().buffer)
        const {uuid, modified, saved, dirty} = JSON.parse(decoder.decode(identity))
        if (typeof uuid !== "string" || typeof modified !== "string" || typeof saved !== "boolean"
            || typeof dirty !== "boolean") {throw new Error("Invalid draft identity")}
        const profile = new ProjectProfile(UUID.parse(uuid), project, meta, coverBytes, saved,
            saved ? Option.wrap(modified) : Option.None, dirty)
        if (dirty) {
            await readOptional(DraftBaselineFile).then(baseline => baseline.ifSome(bytes => profile.restoreDraftBaseline(bytes)))
                .catch(error => console.warn("Could not compare recovered edits with saved content", error))
        }
        await profile.restoreEditHistory(data, path)
        return Option.wrap(profile)
    }

    const restoreLegacyDraft = async (service: StudioService, path: string): Promise<Option<ProjectProfile>> => {
        const {default: JSZip} = await import("jszip")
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
        return recoveredProfile(project, meta, coverBytes)
    }

    const recoveredProfile = (project: Project, meta: ProjectMeta, coverBytes: Option<ArrayBuffer>): Option<ProjectProfile> => {
        const profile = new ProjectProfile(UUID.generate(), project, meta, coverBytes, false, Option.None, true)
        if (!profile.meta.name.endsWith(" (recovered)")) {
            profile.updateMetaData("name", `${profile.meta.name} (recovered)`)
        } else {
            profile.updateMetaData("modified", new Date().toISOString())
        }
        return Option.wrap(profile)
    }

    export const install = (service: StudioService): void => {
        DevHot.install(service)
        const baseline = document.querySelector<HTMLMetaElement>(`meta[name="${DevUpdateProtocol.BaselineMeta}"]`)?.content
        const [generation, revision] = baseline?.split(":") ?? []
        let seenRevision = ""
        const subscriptions = new Terminator()
        const cache = {
            active: !isNull(sessionStorage.getItem(DraftKey)) && service.hasProfile,
            failed: false, writing: false, queued: false, prepared: -1, editor: -1,
            generation: -1, savedModified: ""
        }
        let busy = false
        let confirming = false
        let refreshRequested = false
        let refreshVerified = false
        const automated = {pending: false}
        const stream = {connected: false, next: 0}
        const active = (): boolean => service.engine.isPlaying.getValue() || service.engine.isRecording.getValue()
            || service.screenRecorder.recording.getValue() || service.sampleEditor.hasUnsavedChanges
            || service.engine.isCountingIn?.getValue() || service.engine.transportLocked?.getValue()
        const prompt = {dismissed: false, candidate: "", since: 0}
        const enabled = (): boolean => service.agentConnection.mapOr(connection => connection.automation, false)
        const safe = (): boolean => service.agentConnection.mapOr(connection => connection.automation && connection.idle, false)
            && !service.engine.isPlaying.getValue() && !service.sampleEditor.hasUnsavedChanges
            && service.projectProfileService.getValue().mapOr(profile =>
                !profile.project.isRecording() && !profile.project.boxGraph.inTransaction(), true)
        const retry = {next: 0, delay: CheckInterval}
        const prepare = async (): Promise<void> => {
            if (!cache.active || cache.writing || approved) {return}
            const profile = service.projectProfileService.getValue().unwrapOrNull()
            if (profile?.project.isRecording() || profile?.project.boxGraph.inTransaction()) {return}
            const dirty = profile?.hasUnsavedChanges() ?? false
            const savedModified = profile?.lastSavedModified ?? ""
            const needsDraft = !isNull(profile) && (dirty || !profile.saved())
            if (needsDraft) {
                const version = profile.contentRevision
                const editor = profile.editorRevision
                const path = sessionStorage.getItem(DraftKey)
                const contentChanged = version !== cache.prepared || draftGeneration !== cache.generation
                    || savedModified !== cache.savedModified || isNull(path)
                if (contentChanged || editor !== cache.editor) {
                    const generation = draftGeneration
                    cache.writing = true
                    const result = await Promises.tryCatch(contentChanged || isNull(path) ? writeDraft(profile)
                        : writeDraftEditor(profile, path, generation))
                    cache.writing = false
                    if (result.status === "rejected") {
                        if (!cache.failed) {
                            console.warn("Could not cache the openDAW draft", result.error)
                            RuntimeNotifier.notify({message: "Could not cache edits locally. Keep this tab open.", icon: "Warning"})
                        }
                        cache.failed = true
                        if (refreshRequested) {seenRevision = ""}
                        refreshRequested = false
                        refreshVerified = false
                        return
                    }
                    cache.failed = false
                    if (result.value) {
                        cache.prepared = version
                        cache.editor = editor
                        cache.generation = generation
                        cache.savedModified = savedModified
                    }
                    queuePreparation()
                    return
                }
            }
            if (!needsDraft && !isNull(sessionStorage.getItem(DraftKey))) {void discardDraft().catch(console.warn)}
            if (refreshRequested && refreshVerified) {
                if (!dirty && profile?.hasUncachedEditorState()) {
                    cache.writing = true
                    const result = await Promises.tryCatch(profile.cacheEditorState())
                    cache.writing = false
                    if (result.status === "rejected") {throw result.error}
                    queuePreparation()
                    return
                }
                if (active() || (automated.pending && !safe())) {
                    if (!automated.pending) {
                        RuntimeNotifier.notify({message: "Refresh cancelled because Studio became busy.", icon: "Info"})
                    }
                    refreshRequested = false
                    refreshVerified = false
                    automated.pending = false
                    seenRevision = ""
                    return
                }
                approved = true
                location.reload()
            }
        }
        const queuePreparation = (): void => {
            if (!cache.active || cache.queued || approved) {return}
            cache.queued = true
            queueMicrotask(() => {
                cache.queued = false
                void prepare().catch(reportFailure)
            })
        }
        const confirmRefresh = async (headline: string, details = ""): Promise<void> => {
            if (approved || confirming || refreshRequested) {return}
            cache.active = true
            queuePreparation()
            automated.pending = false
            const messages = ["Refreshing stops playback."]
            if (service.projectProfileService.getValue().mapOr(profile => profile.hasUnsavedChanges(), false)) {
                messages.push("Studio will resume with your unsaved project edits.")
            }
            if (active()) {
                RuntimeNotifier.notify({message: "Stop playback or recording and save sample edits before refreshing.", icon: "Info"})
                seenRevision = ""
                return
            }
            const confirmation = Dialogs.approve({
                headline, details,
                message: messages.join(" "),
                approveText: "Refresh",
                cancelText: "Keep editing"
            })
            confirming = true
            const result = await Promises.tryCatch(confirmation)
            confirming = false
            if (result.status === "rejected") {throw result.error}
            if (!result.value) {
                if (details.length > 0) {prompt.dismissed = true}
                return
            }
            const profile = service.projectProfileService.getValue().unwrapOrNull()
            if (profile?.project.isRecording() || profile?.project.boxGraph.inTransaction()) {
                RuntimeNotifier.notify({message: "Finish the current edit or recording before refreshing.", icon: "Info"})
                seenRevision = ""
                return
            }
            await verifyRefresh()
        }
        const verifyRefresh = async (): Promise<void> => {
            refreshRequested = true
            confirming = true
            const online = await Promises.tryCatch(readRevision())
            confirming = false
            if (online.status === "rejected") {throw online.error}
            if (!refreshRequested) {return}
            if (online.value.isEmpty()) {
                refreshRequested = false
                RuntimeNotifier.notify({message: "Development server is unavailable. Keep this tab open.", icon: "Warning"})
                seenRevision = ""
                return
            }
            refreshVerified = refreshRequested
            queuePreparation()
        }
        const poll = async (): Promise<void> => {
            const due = performance.now() >= Math.max(retry.next, stream.next)
            if (due) {stream.next = stream.connected ? performance.now() + 15000 : 0}
            const result = due ? await readRevision() : Option.None
            if (due && result.isEmpty()) {
                DevDiagnostics.state.connection = "Disconnected · retrying"
                cache.active = true
                retry.delay = Math.min(retry.delay * 2, MaxRetryInterval)
                retry.next = performance.now() + retry.delay
            } else if (result.nonEmpty()) {
                retry.delay = CheckInterval
                retry.next = 0
            }
            queuePreparation()
            if (result.isEmpty()) {return}
            const update = result.unwrap("development revision")
            DevDiagnostics.state.connection = stream.connected ? "Connected · events" : "Connected · polling"
            DevDiagnostics.state.revision = update.revision
            if (update.generation === generation) {
                DevHot.apply(update.hot, Number(revision))
                await DevScopedUpdates.apply(update.changed, Number(revision))
                if (update.shared <= Number(revision)) {return}
            }
            DevDiagnostics.state.refresh = DevUpdateProtocol.describe(update, generation, Number(revision))
            const shared = `${update.generation}:${update.shared}`
            if (shared === seenRevision || confirming || refreshRequested || prompt.dismissed) {return}
            stream.next = 0
            if (prompt.candidate !== shared) {
                prompt.candidate = shared
                prompt.since = performance.now()
                return
            }
            if (performance.now() - prompt.since < 2_000 || active()
                || service.projectProfileService.getValue().mapOr(profile =>
                    profile.project.isRecording() || profile.project.boxGraph.inTransaction(), false)) {return}
            if (enabled()) {
                if (actions.agent()) {seenRevision = shared}
                return
            }
            seenRevision = shared
            const details = DevUpdateProtocol.describe(update, generation, Number(revision))
            void confirmRefresh("Development update available", details).catch(reportFailure)
        }
        const reportFailure = (error: unknown): void => {
            refreshRequested = false
            refreshVerified = false
            console.warn("Could not refresh openDAW", error)
            RuntimeNotifier.notify({message: "Refresh paused. Your project is still open.", icon: "Warning"})
            seenRevision = ""
        }
        const check = (): void => {
            queuePreparation()
            if (busy || approved) {return}
            busy = true
            poll().catch(reportFailure).finally(() => busy = false)
        }
        const watchProfile = (value: Option<ProjectProfile>): void => {
            subscriptions.terminate()
            value.ifSome(profile => {
                subscriptions.ownAll(
                    profile.project.boxGraph.subscribeToAllUpdates({onUpdate: queuePreparation}),
                    profile.subscribeMetaData(queuePreparation),
                    profile.subscribeCover(queuePreparation)
                )
            })
            queuePreparation()
        }
        watchProfile(service.projectProfileService.getValue())
        service.projectProfileService.subscribe(value => {
            void discardDraft().catch(console.warn)
            watchProfile(value)
        })
        actions.agent = () => {
            if (approved || confirming || refreshRequested || !safe()) {return false}
            cache.active = true
            automated.pending = true
            void verifyRefresh().catch(reportFailure)
            return true
        }
        actions.request = () => {void confirmRefresh("Refresh Studio?").catch(reportFailure)}
        if (typeof window.EventSource === "function") {
            const source = new EventSource(DevUpdateProtocol.EventsRoute)
            const wake = () => {
                stream.connected = true
                stream.next = retry.next = 0
                check()
            }
            source.onopen = source.onmessage = wake
            source.onerror = () => {
                stream.connected = false
                stream.next = 0
            }
            window.addEventListener("pagehide", event => {if (!event.persisted) {source.close()}}, {once: true})
        }
        check()
        window.setInterval(check, CheckInterval)
    }
}
