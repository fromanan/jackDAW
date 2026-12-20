import {Option, UUID} from "@opendaw/lib-std"
import {SampleLoader, SoundfontLoader} from "@opendaw/studio-adapters"
import {SoundfontStorage} from "@opendaw/studio-core"
import type {StudioService} from "@/service/StudioService"
import type {DeviceEntry} from "./DeviceCatalog"

export namespace PreviewAssets {
    const soundfontReady = (loader: SoundfontLoader): Promise<void> => {
        if (loader.state.type === "loaded") {return Promise.resolve()}
        if (loader.state.type === "error") {return Promise.reject(new Error(loader.state.reason))}
        return new Promise((resolve, reject) => {
            const subscription = loader.subscribe(state => {
                if (state.type === "progress" || state.type === "idle") {return}
                subscription.terminate()
                if (state.type === "loaded") {resolve()} else {reject(new Error(state.reason))}
            })
        })
    }

    export const files = (entry: DeviceEntry) => entry.kind === "soundfont"
        ? Option.wrap({samples: new Array<UUID.String>(), soundfonts: [entry.key.slice("soundfont:".length)]})
        : entry.preset.map(preset => preset.download)

    export const load = async (service: StudioService, entry: DeviceEntry): Promise<void> => {
        const assets = files(entry)
        if (assets.isEmpty()) {return}
        const {samples, soundfonts} = assets.unwrap("assets")
        await Promise.all([
            ...samples.map(uuid => SampleLoader.loaded(service.sampleManager.getOrCreate(UUID.parse(uuid)))),
            ...soundfonts.map(uuid => soundfontReady(service.soundfontManager.getOrCreate(UUID.parse(uuid))))
        ])
    }

    export const stored = async (entry: DeviceEntry): Promise<boolean> => {
        if (entry.kind === "soundfont") {
            return (await SoundfontStorage.get().list()).some(({uuid}) => entry.key === `soundfont:${uuid}`)
        }
        return entry.download.mapOr(download => download.stored(), Promise.resolve(false))
    }
}
