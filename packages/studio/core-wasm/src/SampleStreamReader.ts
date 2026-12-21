import {isDefined, Procedure, tryCatch} from "@opendaw/lib-std"
import type {SamplePage, SamplePageReply, SampleStream} from "@opendaw/studio-adapters"
import type {EngineExports} from "./engine-exports"

type PageApi = {
    sample_stream_open(handle: number, frames: number, channels: number, rate: number, slots: number): number
    sample_stream_pointer(handle: number): number
    sample_stream_resize(handle: number, slots: number): number
    sample_stream_stage?(handle: number, page: number): number
    sample_stream_promote(handle: number): number
}

const Header = 22
const Frames = 16384

type StreamEngine = Pick<EngineExports, "render"> & Partial<PageApi>

export class SampleStreamReader {
    static readonly #active = new WeakMap<StreamEngine, Set<SampleStreamReader>>()

    static hasStreams(engine: StreamEngine): boolean {
        return (this.#active.get(engine)?.size ?? 0) > 0
    }

    static attach(engine: StreamEngine, memory: WebAssembly.Memory, handle: number,
                  source: SampleStream, report: Procedure<string>): void {
        const {sample_stream_open, sample_stream_pointer, sample_stream_resize, sample_stream_promote} = engine
        if (!isDefined(sample_stream_open) || !isDefined(sample_stream_pointer)
            || !isDefined(sample_stream_resize) || !isDefined(sample_stream_promote)) {
            source.port.postMessage(-1)
            source.port.close()
            throw new Error("Engine does not support sample pages")
        }
        const address = sample_stream_open(handle, source.numberOfFrames, source.numberOfChannels, source.sampleRate, source.slots)
        if (address === 0) {
            source.port.postMessage(-1)
            source.port.close()
            report("Sample stream removed or unable to allocate its page cache")
            return
        }
        const active = this.#active.get(engine) ?? new Set<SampleStreamReader>()
        if (!this.#active.has(engine)) {
            this.#active.set(engine, active)
            const render = engine.render
            const tick = {value: 0}
            engine.render = () => {
                render()
                if (active.size > 0 && (++tick.value & 3) === 0) {active.forEach(SampleStreamReader.#tick)}
            }
        }
        const reader = new SampleStreamReader(
            {sample_stream_open, sample_stream_pointer, sample_stream_resize, sample_stream_promote,
                sample_stream_stage: engine.sample_stream_stage},
            memory, handle, source, report, active)
        active.add(reader)
    }

    static #tick(reader: SampleStreamReader): void {reader.#pump()}

    readonly #port: MessagePort
    readonly #numberOfFrames: number
    readonly #numberOfChannels: number
    readonly #owners: Int32Array
    readonly #pages: number
    readonly #stride: number
    readonly #recent: Set<number> = new Set()
    #words = new Uint32Array(0)
    #address = 0
    #slots: number
    #promotion = new Float32Array(0)
    #promotionState: "idle" | "loading" | "failed" = "idle"
    readonly #failures = new Map<number, number>()
    #next = 0
    #closed = false

    private constructor(
        readonly api: PageApi,
        readonly memory: WebAssembly.Memory,
        readonly handle: number,
        source: SampleStream,
        readonly report: Procedure<string>,
        readonly active: Set<SampleStreamReader>
    ) {
        this.#port = source.port
        this.#numberOfFrames = source.numberOfFrames
        this.#numberOfChannels = source.numberOfChannels
        this.#slots = source.slots
        this.#pages = Math.ceil(source.numberOfFrames / Frames)
        this.#stride = source.numberOfChannels * Frames
        this.#owners = new Int32Array(source.slots).fill(-1)
        this.#refresh()
        source.pages.forEach(page => this.#install(page))
        source.port.onmessage = ({data}: MessageEvent<SamplePageReply>) => {
            if (!this.#refresh()) {return}
            if (data.type === "resize") {
                const count = data.slots
                if (count < this.#slots && count >= 4) {
                    this.#retainRecent(count)
                    this.api.sample_stream_resize(handle, count)
                    this.#refresh()
                }
                return
            }
            this.#receive(data)
        }
    }

    #refresh(): boolean {
        if (this.#closed) {return false}
        const address = this.api.sample_stream_pointer(this.handle) >>> 0
        if (address === 0) {
            this.#close()
            return false
        }
        if (address !== this.#address || this.#words.buffer !== this.memory.buffer || this.#words[1] !== this.#slots) {
            this.#address = address
            this.#slots = new Uint32Array(this.memory.buffer, address, 2)[1]
            this.#words = new Uint32Array(this.memory.buffer, address, Header + this.#slots + this.#pages)
        }
        return true
    }

    #pump(): void {
        if (!this.#refresh()) {return}
        const words = this.#words
        words[2]++
        const count = words[3]
        for (let index = 0; index < count; index++) {
            const page = words[6 + index]
            this.#recent.add(page)
            if (this.#promotionState !== "loading" || page !== this.#next) {this.#port.postMessage(page)}
        }
        words[3] = 0
        if (words[4] === 1 && this.#promotionState === "idle") {
            this.#promotionState = "loading"
            this.#requestPromotionPage()
        }
    }

    #requestPromotionPage(): void {
        if (!this.#recent.has(this.#next)) {this.#port.postMessage(this.#next)}
    }

    #failPromotion(reason: string): void {
        this.api.sample_stream_stage?.(this.handle, -1)
        this.#promotionState = "failed"
        this.#promotion = new Float32Array(0)
        this.report(reason)
    }

    #receive(data: SamplePageReply): void {
        if (data.type === "resize") {return}
        const requested = this.#recent.delete(data.index)
        const promoting = this.#promotionState === "loading" && data.index === this.#next
        if (data.type === "error") {
            if (requested) {
                const attempts = (this.#failures.get(data.index) ?? 0) + 1
                this.#failures.set(data.index, attempts)
                if (attempts < 3) {this.#words[Header + this.#slots + data.index] = 0}
            }
            const message = `Sample page ${data.index} failed: ${data.error}`
            if (promoting) {return this.#failPromotion(message)}
            return this.report(message)
        }
        this.#failures.delete(data.index)
        if (requested) {this.#install(data)}
        if (!promoting) {return}
        const numberOfFrames = this.#numberOfFrames
        const numberOfChannels = this.#numberOfChannels
        const stage = this.api.sample_stream_stage
        if (isDefined(stage)) {
            const address = stage(this.handle, this.#next) >>> 0
            if (address === 0) {return this.#failPromotion("Sample does not fit in resident memory")}
            const bytes = numberOfFrames * numberOfChannels * Float32Array.BYTES_PER_ELEMENT
            if (address % Float32Array.BYTES_PER_ELEMENT !== 0 || address + bytes > this.memory.buffer.byteLength) {
                return this.#failPromotion("Invalid resident sample allocation")
            }
            if (this.#promotion.buffer !== this.memory.buffer || this.#promotion.byteOffset !== address) {
                this.#promotion = new Float32Array(this.memory.buffer, address, numberOfChannels * numberOfFrames)
            }
        } else if (this.#next === 0) {
            const storage = tryCatch(() => new Float32Array(numberOfChannels * numberOfFrames))
            if (storage.status === "failure") {return this.#failPromotion(String(storage.error))}
            this.#promotion = storage.value
        }
        const first = data.index * Frames
        const count = Math.min(Frames, numberOfFrames - first)
        for (let channel = 0; channel < numberOfChannels; channel++) {
            this.#promotion.set(data.samples.subarray(channel * Frames, channel * Frames + count), channel * numberOfFrames + first)
        }
        if (++this.#next < this.#pages) {
            this.#requestPromotionPage()
            return
        }
        const address = this.api.sample_stream_promote(this.handle) >>> 0
        if (address === 0) {return this.#failPromotion("Sample does not fit in resident memory")}
        if (!isDefined(stage)) {new Float32Array(this.memory.buffer, address, this.#promotion.length).set(this.#promotion)}
        this.#close()
    }

    #evictionSlot(limit: number): number {
        const words = this.#words
        let slot = -1
        for (let candidate = 0; candidate < limit; candidate++) {
            const owner = this.#owners[candidate]
            if (owner < 0) {return candidate}
            if (owner === 0 || owner === this.#pages - 1) {continue}
            if (slot < 0 || words[Header + candidate] < words[Header + slot]) {slot = candidate}
        }
        return slot
    }

    #retainRecent(count: number): void {
        const table = Header + this.#slots
        const words = this.#words
        const data = new Uint32Array(this.memory.buffer, this.#address + 4 * (table + this.#pages), this.#slots * this.#stride)
        for (;;) {
            const target = this.#evictionSlot(count)
            if (target < 0) {return}
            let source = -1
            for (let slot = count; slot < this.#slots; slot++) {
                const owner = this.#owners[slot]
                if (owner < 0) {continue}
                if (owner === 0 || owner === this.#pages - 1) {
                    source = slot
                    break
                }
                if (source < 0 || words[Header + slot] > words[Header + source]) {source = slot}
            }
            if (source < 0) {return}
            const index = this.#owners[source]
            const previous = this.#owners[target]
            if (previous >= 0 && index !== 0 && index !== this.#pages - 1
                && words[Header + source] <= words[Header + target]) {return}
            data.copyWithin(target * this.#stride, source * this.#stride, (source + 1) * this.#stride)
            if (previous >= 0) {words[table + previous] = 0}
            this.#owners[source] = -1
            this.#owners[target] = index
            words[Header + target] = words[Header + source]
            words[table + index] = target + 1
        }
    }

    #install({index, samples}: SamplePage): void {
        const table = Header + this.#slots
        const words = this.#words
        const slot = this.#evictionSlot(this.#slots)
        const previous = this.#owners[slot]
        if (previous >= 0) {words[table + previous] = 0}
        const pointer = this.#address + 4 * (table + this.#pages + slot * this.#stride)
        new Float32Array(this.memory.buffer, pointer, this.#stride).set(samples)
        this.#owners[slot] = index
        words[Header + slot] = words[2]
        words[table + index] = slot + 1
    }

    #close(): void {
        this.#closed = true
        this.active.delete(this)
        this.#port.postMessage(-1)
        this.#port.onmessage = null
        this.#port.close()
    }
}
