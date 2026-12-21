import {Option, RuntimeNotifier} from "@opendaw/lib-std"
import {WasmEngine} from "@opendaw/studio-core-wasm"
import type {StudioService} from "./StudioService"
import type {DevUpdateProtocol} from "./DevUpdateProtocol"
import {DevFrontend} from "./DevFrontend"
import {DevStyles} from "./DevStyles"
import {DevWorker} from "./DevWorker"

export namespace DevHot {
    export const controls = [
        ["frontend", "Reload Studio UI"], ["engine", "Reload Audio Engine"], ["workers", "Reload Workers"]
    ] as const
    const state: {service: Option<StudioService>} = {service: Option.None}
    const seen = new Map<string, number>()
    const pending = new Map<string, number>()
    const running = new Set<string>()

    const safe = (service: StudioService, target: string): boolean => {
        if (target.endsWith(".sass") || target === "offline") {return true}
        if (service.engine.isRecording.getValue() || service.screenRecorder.recording.getValue()) {return false}
        if (service.projectProfileService.getValue().mapOr(profile =>
            profile.project.isRecording() || profile.project.boxGraph.inTransaction(), false)) {return false}
        if (target !== "engine") {return target === "workers" || !service.sampleEditor.hasUnsavedChanges}
        return WasmEngine.isReady() && (!service.hasProfile || service.playbackReady.getValue())
            && !service.engine.isPlaying.getValue() && !service.engine.isCountingIn.getValue()
            && !service.engine.transportLocked.getValue()
    }

    const perform = async (service: StudioService, target: string, revision: number): Promise<void> => {
        if (target.endsWith(".sass")) {return DevStyles.update(target, revision)}
        if (target === "offline") {return WasmEngine.refreshOfflineWorker()}
        if (target === "workers") {
            await DevWorker.reload()
            WasmEngine.refreshOfflineWorker()
        } else if (target === "engine") {
            const activate = await WasmEngine.prepareReload(service.audioContext)
            if (!safe(service, target)) {
                if (!pending.has(target)) {pending.set(target, revision)}
                return
            }
            activate()
            service.restartEngine()
        } else {
            await DevFrontend.refresh(service, target)
        }
    }

    const drain = (): void => state.service.ifSome(service => {
        for (const [target, revision] of pending) {
            const group = target === "engine" || target === "workers" ? target : "frontend"
            if (running.has(group) || !safe(service, target)) {continue}
            pending.delete(target)
            running.add(group)
            perform(service, target, revision).catch(error => {
                console.error("Hot reload failed", target, error)
                RuntimeNotifier.notify({message: "Could not reload " + target + ". Check the console.", icon: "Warning"})
            }).finally(() => {
                running.delete(group)
                drain()
            })
        }
    })

    export const install = (service: StudioService): void => {
        state.service = Option.wrap(service)
        window.setInterval(() => {if (pending.size > 0) {drain()}}, 500)
    }

    export const request = (target: string): void => {
        pending.set(target, Date.now())
        drain()
        if (pending.has(target)) {
            RuntimeNotifier.notify({message: "Reload queued until Studio is idle.", icon: "Info"})
        }
    }

    export const apply = (entries: DevUpdateProtocol.Snapshot["hot"], baseline: number): void => {
        for (const [target, revision] of entries) {
            if (revision <= Math.max(baseline, seen.get(target) ?? 0)) {continue}
            seen.set(target, revision)
            pending.set(target, revision)
        }
        drain()
    }
}
