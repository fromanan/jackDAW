import {Func, isNull, Procedure, UUID} from "@opendaw/lib-std"
import type {AudioData} from "@opendaw/lib-dsp"
import type {BoxGraph} from "@opendaw/lib-box"
import {ApparatDeviceBox, AudioFileBox, BoxIO, SpielwerkDeviceBox, WclapDeviceBox,
    WclapInstrumentBox, WclapMidiEffectBox, WerkstattDeviceBox} from "@opendaw/studio-boxes"
import {ScriptCompiler, WclapBundle} from "@opendaw/studio-adapters"

export namespace NativeAssets {
    const encoder = new TextEncoder()
    const packet = (header: object, parts: Array<BlobPart>): Blob => {
        const json = encoder.encode(JSON.stringify(header))
        const prefix = new DataView(new ArrayBuffer(4))
        prefix.setUint32(0, json.length, true)
        return new Blob([prefix, json, ...parts])
    }
    export const writer = (graph: BoxGraph<BoxIO.TypeMap>, sample: Func<UUID.Bytes, Promise<AudioData>>,
                           bundle: Func<string, Promise<WclapBundle>>, send: Procedure<Blob | string>) => {
        const samples = new Set<string>()
        const bundles = new Set<string>()
        const scripts = new Map<string, string>()
        const state = {initial: true, pending: Promise.resolve(), count: 0}
        return (bytes: ArrayBuffer): Promise<void> => {
            if (++state.count > 256) {return Promise.reject(new Error("Native edit backlog exceeded"))}
            const jobs: Array<Func<void, Promise<void>>> = []
            for (const box of graph.boxes()) {
                if (box instanceof AudioFileBox) {
                    const id = box.address.uuid
                    const uuid = UUID.toString(id)
                    if (samples.has(uuid)) {continue}
                    samples.add(uuid)
                    jobs.push(async () => {
                        const audio = await sample(id)
                        send(packet({type: "sample", uuid, frames: audio.numberOfFrames,
                            channels: audio.numberOfChannels, rate: audio.sampleRate},
                            audio.frames.map(channel => Float32Array.from(channel))))
                    })
                } else if (box instanceof WclapDeviceBox || box instanceof WclapInstrumentBox || box instanceof WclapMidiEffectBox) {
                    const url = box.url.getValue()
                    if (bundles.has(url)) {continue}
                    bundles.add(url)
                    jobs.push(async () => {
                        const {files} = await bundle(url)
                        send(packet({type: "bundle", url, files: files.map(({path, bytes}) => ({path, length: bytes.length}))},
                            files.map(file => Uint8Array.from(file.bytes))))
                    })
                } else if (box instanceof ApparatDeviceBox || box instanceof SpielwerkDeviceBox || box instanceof WerkstattDeviceBox) {
                    const tag = box instanceof ApparatDeviceBox ? "apparat" : box instanceof SpielwerkDeviceBox ? "spielwerk" : "werkstatt"
                    const uuid = UUID.toString(box.address.uuid)
                    const code = box.code.getValue()
                    if (scripts.get(uuid) === code) {continue}
                    const match = code.match(/^\/\/ @\w+ js \d+ (\d+)\n/)
                    if (isNull(match)) {continue}
                    scripts.set(uuid, code)
                    const source = ScriptCompiler.wrap({headerTag: tag, registryName: tag + "Processors", functionName: tag},
                        uuid, Number(match[1]), code.slice(match[0].length))
                    jobs.push(async () => send(packet({type: "script"}, [source])))
                }
            }
            state.pending = state.pending.then(async () => {
                for (const job of jobs) {await job()}
                send(packet({type: state.initial ? "snapshot" : "edit"}, [bytes]))
                if (state.initial) {send("start")}
                state.initial = false
                state.count--
            })
            return state.pending
        }
    }
}
