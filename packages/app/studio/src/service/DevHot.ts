import {Option, RuntimeNotifier, Provider} from "@opendaw/lib-std"
import {WasmEngine} from "@opendaw/studio-core-wasm"
import type {StudioService} from "./StudioService"
import type {DevUpdateProtocol} from "./DevUpdateProtocol"
import {DevFrontend} from "./DevFrontend"
import {DevStyles} from "./DevStyles"
import {DevWorker} from "./DevWorker"
import {DevDiagnostics} from "./DevDiagnostics"
import {DevView} from "./DevView"

export namespace DevHot {
    export const controls = [
        ["frontend", "Reload Studio UI"], ["engine", "Reload Audio Engine"], ["workers", "Reload Workers"]
    ] as const
    const state: {service: Option<StudioService>} = {service: Option.None}
    const seen = new Map<string, number>()
    type Job = {revision: number, attempts: number, next: number, files: Set<string>}
    const pending = new Map<string, Job>()
    const enqueue = (key: string, revision: number): void => {
        const target = key.startsWith("engine/") ? "engine" : key
        const files = pending.get(target)?.files ?? new Set<string>()
        if (target === "engine") {files.add(key.slice(7))}
        pending.set(target, {revision, attempts: 0, next: 0, files})
    }
    const running = new Set<string>()

    const safe = (service: StudioService, target: string): boolean => {
        if (target.endsWith(".sass") || target === "offline") {return true}
        if (service.engine.isRecording.getValue() || service.screenRecorder.recording.getValue()) {return false}
        if (service.projectProfileService.getValue().mapOr(profile =>
            profile.project.isRecording() || profile.project.boxGraph.inTransaction(), false)) {return false}
        if (target !== "engine") {return target === "workers" || (!service.sampleEditor.hasUnsavedChanges && DevView.idle())}
        return WasmEngine.isReady() && (!service.hasProfile || service.playbackReady.getValue())
            && !service.engine.isPlaying.getValue() && !service.engine.isCountingIn.getValue()
            && !service.engine.transportLocked.getValue()
    }

    const perform = async (service: StudioService, target: string, job: Job, valid: Provider<boolean>): Promise<void> => {
        const {revision} = job
        if (target.endsWith(".sass")) {return DevStyles.update(target, revision, valid)}
        if (target === "offline") {return WasmEngine.refreshOfflineWorker()}
        if (target === "workers") {
            await DevWorker.reload(valid)
            WasmEngine.refreshOfflineWorker()
        } else if (target === "engine") {
            const activate = await WasmEngine.prepareReload(service.audioContext, job.files.has("") ? new Set() : job.files)
            if (!valid()) {return}
            const rollback = activate()
            if (service.hasProfile) {await service.trialEngine(rollback)}
            else {service.restartEngine()}
        } else {
            await DevFrontend.refresh(service, target, valid)
        }
    }

    const drain = (): void => state.service.ifSome(service => {
        for (const [target, job] of pending) {
            const group = target === "engine" || target === "workers" ? target : "frontend"
            if (job.next > Date.now() || running.has(group) || !safe(service, target)) {continue}
            const valid = () => pending.get(target) === job && safe(service, target)
            const start = performance.now()
            const detail = job.files.size > 0 ? " " + Array.from(job.files).join(", ") : ""
            const label = target + detail + " r" + job.revision + (service.engine.isPlaying.getValue() ? " playing" : " idle")
            running.add(group)
            perform(service, target, job, valid).then(() => {
                if (pending.get(target) !== job) {return}
                if (!valid()) {return}
                pending.delete(target)
                DevDiagnostics.record(label + " applied in " + Math.round(performance.now() - start) + " ms")
            }).catch(error => {
                if (pending.get(target) !== job) {return}
                job.next = ++job.attempts >= 4 ? Infinity : Date.now() + 1000 * 2 ** (job.attempts - 1)
                DevDiagnostics.record(label + " failed · " + String(error))
                console.error("Hot reload failed", target, error)
                if (job.next === Infinity) {
                    RuntimeNotifier.notify({message: "Reload paused for " + target + ". See Reload diagnostics.", icon: "Warning"})
                }
            }).finally(() => {
                running.delete(group)
                drain()
            })
        }
    })

    export const install = (service: StudioService): void => {
        if (state.service.nonEmpty()) {return}
        state.service = Option.wrap(service)
        DevView.install(window)
        window.setInterval(() => {if (pending.size > 0) {drain()}}, 500)
    }

    export const diagnostics = async (): Promise<void> => {
        const {Dialogs} = await import("@/ui/components/dialogs")
        const queue = Array.from(pending, ([target, job]) => target + " r" + job.revision + " · failures " + job.attempts)
        const {DevScopedUpdates} = await import("./DevScopedUpdates")
        queue.push(...DevScopedUpdates.pending())
        const retry = await Dialogs.approve({
            headline: "Reload diagnostics", message: queue.length > 0 ? "Pending · " + queue.join(", ") : "No pending updates",
            details: DevDiagnostics.report(), approveText: "Retry failed", cancelText: "Close"
        })
        if (!retry) {return}
        DevScopedUpdates.retry()
        pending.forEach(job => {job.next = job.attempts = 0})
        drain()
    }

    export const request = (target: string): void => {
        enqueue(target, Date.now())
        drain()
        if (pending.has(target) && running.size === 0) {
            RuntimeNotifier.notify({message: "Reload queued until Studio is idle.", icon: "Info"})
        }
    }

    export const apply = (entries: DevUpdateProtocol.Snapshot["hot"], baseline: number): void => {
        for (const [target, revision] of entries) {
            if (revision <= Math.max(baseline, seen.get(target) ?? 0)) {continue}
            seen.set(target, revision)
            enqueue(target, revision)
        }
        drain()
    }
}
