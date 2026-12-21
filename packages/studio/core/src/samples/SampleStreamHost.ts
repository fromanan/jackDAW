import {PcmData} from "@opendaw/lib-dsp"
import {isDefined, Terminable, UUID} from "@opendaw/lib-std"
import {SampleLoader, SampleStream} from "@opendaw/studio-adapters"
import {SamplePageFile} from "./SamplePageFile"
import {SampleStorage} from "./SampleStorage"

export class SampleStreamHost implements Terminable {
    readonly #ports = new Set<MessagePort>()
    readonly #enabled: boolean
    readonly #timer: number
    #closed = false
    #slots = 8

    constructor(attachment: Record<string, unknown>) {
        const module = attachment.engineModule
        this.#enabled = module instanceof WebAssembly.Module
            && WebAssembly.Module.exports(module).some(entry => entry.name === "sample_stream_open")
        this.#timer = this.#enabled ? window.setInterval(() => this.#balance(), 3000) : 0
    }

    static transfers(result: unknown): Array<Transferable> {
        if (typeof result !== "object" || !isDefined(result)) {return []}
        const port = Reflect.get(result, "port")
        return port instanceof MessagePort ? [port] : []
    }

    async fetch(uuid: UUID.Bytes, loader: SampleLoader): Promise<PcmData | SampleStream> {
        if (!this.#enabled) {return SampleLoader.stored(loader)}
        await SampleLoader.loaded(loader)
        const info = SampleLoader.infoOf(loader)
        if (info.isEmpty() || info.unwrap("sample info").numberOfFrames < SamplePageFile.Threshold / 8) {
            return SampleLoader.stored(loader)
        }
        const source = await SamplePageFile.open(SampleStorage.Folder, uuid)
        if (source.isEmpty()) {return SampleLoader.stored(loader)}
        const file = source.unwrap("page source")
        const last = Math.ceil(file.info.numberOfFrames / SamplePageFile.Frames) - 1
        const pages = await Promise.all([0, 1, 2, 3, last].map(index => file.page(index)))
        if (this.#closed) {throw new DOMException("Engine closed", "AbortError")}
        const {port1, port2} = new MessageChannel()
        this.#ports.add(port1)
        this.#balance()
        port1.onmessage = ({data}: MessageEvent<number>) => {
            if (data === -1) {
                this.#ports.delete(port1)
                port1.close()
                return
            }
            file.page(data).then(page => {
                if (this.#ports.has(port1)) {port1.postMessage({type: "page", ...page}, [page.samples.buffer])}
            }, reason => {
                if (this.#ports.has(port1)) {port1.postMessage({type: "error", index: data, error: String(reason)})}
            })
        }
        return {...file.info, format: "stream", slots: this.#slots, port: port2, pages}
    }

    #balance(): void {
        const device = Reflect.get(navigator, "deviceMemory")
        const memory = Reflect.get(performance, "memory")
        const ratio = isDefined(memory) ? memory.usedJSHeapSize / memory.jsHeapSizeLimit : 0
        const budget = typeof device === "number" ? Math.min(128, Math.max(16, device * 16)) : 64
        const slots = SampleStreamHost.capacity(budget, this.#ports.size, ratio)
        if (slots === this.#slots) {return}
        this.#slots = slots
        this.#ports.forEach(port => port.postMessage({type: "resize", slots}))
    }

    static capacity(megabytes: number, streams: number, pressure: number): number {
        const scale = pressure >= 0.85 ? 0.25 : pressure >= 0.7 ? 0.5 : 1
        return Math.max(6, Math.min(pressure >= 0.7 ? 10 : 16, Math.floor(megabytes * 8 * scale / Math.max(1, streams))))
    }

    terminate(): void {
        this.#closed = true
        if (this.#timer > 0) {window.clearInterval(this.#timer)}
        this.#ports.forEach(port => port.close())
        this.#ports.clear()
    }
}
