import {DefaultObservableValue, Option, Procedure, RuntimeNotifier, UUID} from "@opendaw/lib-std"
import {SampleLoader, SoundfontLoader} from "@opendaw/studio-adapters"
import {AssetCache, SampleStorage, SoundfontStorage} from "@opendaw/studio-core"
import type {StudioService} from "@/service/StudioService"
import type {DeviceEntry} from "./DeviceCatalog"
import {Promises} from "@opendaw/lib-runtime"
import {LibraryPins} from "@/storage/LibraryPins"
import {AssetQueue} from "./AssetQueue"

export namespace PreviewAssets {
    export const queue = new AssetQueue(Math.min(6, Math.max(2, Math.floor((globalThis.navigator?.hardwareConcurrency ?? 4) / 2))))

    export const files = (entry: DeviceEntry) => entry.kind === "soundfont"
        ? Option.wrap({samples: new Array<UUID.String>(), soundfonts: [entry.key.slice("soundfont:".length)]})
        : entry.preset.map(preset => preset.download)

    export const refs = (entry: DeviceEntry): ReadonlyArray<AssetCache.Ref> => files(entry).mapOr(({samples, soundfonts}) => [
        ...samples.map(id => ({kind: "sample" as const, id})),
        ...soundfonts.map(id => ({kind: "soundfont" as const, id: UUID.toString(UUID.parse(id))}))
    ], [])

    export const ready = async (loader: SampleLoader | SoundfontLoader): Promise<void> => {
        if (loader.state.type === "error") {loader.invalidate()}
        if (loader.state.type === "loaded") {return}
        const timeout = AbortSignal.timeout(120000)
        await new Promise<void>((resolve, reject) => {
            const finish = (): void => {
                subscription.terminate()
                timeout.removeEventListener("abort", expired)
            }
            const expired = (): void => {
                finish()
                reject(new Error("Sample load timed out"))
            }
            const subscription = loader.subscribe(state => {
                if (state.type === "loaded") {
                    queueMicrotask(finish)
                    resolve()
                } else if (state.type === "error") {
                    queueMicrotask(finish)
                    reject(new Error(state.reason))
                }
            })
            timeout.addEventListener("abort", expired, {once: true})
        })
    }

    export const load = async (service: StudioService, entry: DeviceEntry, signal: AbortSignal,
                               priority: number, progress: Procedure<number>): Promise<void> => {
        await loadRefs(service, refs(entry), signal, priority, progress)
    }

    const loadRefs = async (service: StudioService, assets: ReadonlyArray<AssetCache.Ref>, signal: AbortSignal,
                            priority: number, progress: Procedure<number>): Promise<void> => {
        const status = {done: 0}
        const pending = assets.values()
        const group = new AbortController()
        const consumer = AbortSignal.any([signal, group.signal])
        const worker = async (): Promise<void> => {
            while (!consumer.aborted) {
                const next = pending.next()
                if (next.done) {return}
                const ref = next.value
                await queue.enqueue(AssetCache.keyOf(ref), priority, consumer, async () => {
                    const uuid = UUID.parse(ref.id)
                    const loader = ref.kind === "sample"
                        ? service.sampleManager.getOrCreate(uuid) : service.soundfontManager.getOrCreate(uuid)
                    await ready(loader)
                })
                consumer.throwIfAborted()
                progress(++status.done)
            }
            consumer.throwIfAborted()
        }
        signal.throwIfAborted()
        await Promise.all(Array.from({length: Math.min(6, assets.length)}, worker)).finally(() => group.abort())
    }

    export const unpin = (kind: AssetCache.Kind, ids: ReadonlyArray<string>): void => {
        ids.forEach(id => LibraryPins.release(AssetCache.keyOf({kind, id: UUID.toString(UUID.parse(id))})))
        RuntimeNotifier.notify({message: "Selection unpinned. Local files kept.", icon: "Info"})
    }

    export const saveSelection = async (service: StudioService, kind: AssetCache.Kind, ids: ReadonlyArray<string>): Promise<void> => {
        const controller = new AbortController()
        const progress = new DefaultObservableValue(0)
        const dialog = RuntimeNotifier.progress({headline: `Saving ${ids.length} offline`, progress, cancel: () => controller.abort()})
        const assets = ids.map(id => ({kind, id: UUID.toString(UUID.parse(id))}))
        const {signal} = controller
        await loadRefs(service, assets, signal, 1, count => progress.setValue(0.8 * count / ids.length)).then(async () => {
            for (const [index, ref] of assets.entries()) {
                signal.throwIfAborted()
                await verify(service, ref, signal)
                signal.throwIfAborted()
                const key = AssetCache.keyOf(ref)
                LibraryPins.pin(key, [key])
                progress.setValue(0.8 + 0.2 * (index + 1) / ids.length)
            }
            RuntimeNotifier.notify({message: "Selection saved offline.", icon: "Info"})
        }).catch(reason => {
            if (signal.aborted) {return}
            console.warn(reason)
            RuntimeNotifier.notify({message: "Unable to save all files offline.", icon: "Warning"})
        }).finally(() => dialog.terminate())
    }

    export const verify = async (service: StudioService, ref: AssetCache.Ref, signal: AbortSignal): Promise<void> => {
        const result = await Promises.tryCatch(check(ref))
        if (result.status === "resolved") {return}
        signal.throwIfAborted()
        console.warn("Rechecking unavailable library file", ref.id, result.error)
        const uuid = UUID.parse(ref.id)
        const manager = ref.kind === "sample" ? service.sampleManager : service.soundfontManager
        if (manager.isInUse(uuid)) {throw result.error}
        manager.invalidate(uuid)
        await ready(manager.getOrCreate(uuid))
        signal.throwIfAborted()
        await check(ref)
    }

    const check = async (ref: AssetCache.Ref): Promise<void> => {
        const uuid = UUID.parse(ref.id)
        if (ref.kind === "sample") {
            const [pcm] = await SampleStorage.get().loadStored(uuid)
            if (pcm.numberOfFrames <= 0 || pcm.numberOfChannels <= 0) {throw new Error("Invalid audio")}
        } else {
            const [bytes] = await SoundfontStorage.get().load(uuid)
            const header = new DataView(bytes)
            if (bytes.byteLength < 12 || header.getUint32(0) !== 0x52494646
                || header.getUint32(4, true) + 8 > bytes.byteLength) {throw new Error("Invalid SoundFont")}
            const kind = String.fromCharCode(...new Uint8Array(bytes, 8, 4))
            if (kind !== "sfbk" && kind !== "DLS ") {throw new Error("Unknown sound bank")}
        }
    }

    export const stored = async (entry: DeviceEntry): Promise<boolean> => {
        if (entry.kind === "soundfont") {
            return (await SoundfontStorage.get().list()).some(({uuid}) => entry.key === `soundfont:${uuid}`)
        }
        return entry.download.mapOr(download => download.stored(), Promise.resolve(false))
    }
}
