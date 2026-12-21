export class RenderHealth {
    static readonly playbackBytes = 64 + 256 * 128 * 8 + 4
    static readonly #capacity = 2048
    static readonly #header = 16
    static readonly #reportOffset = (RenderHealth.#header + RenderHealth.#capacity) * 4
    static readonly bytes = RenderHealth.#reportOffset + 16384
    readonly #data: Int32Array<SharedArrayBuffer>
    readonly report: Uint8Array<SharedArrayBuffer>
    #playback: Int32Array = new Int32Array(0)
    #startupUntil = 0
    #startupDepth = 0
    #read = 0
    #written = 0

    constructor(buffer: SharedArrayBuffer = new SharedArrayBuffer(RenderHealth.bytes)) {
        this.#data = new Int32Array(buffer, 0, RenderHealth.#header + RenderHealth.#capacity)
        this.report = new Uint8Array(buffer, RenderHealth.#reportOffset)
    }

    attachPlayback(buffer: SharedArrayBuffer): void {this.#playback = new Int32Array(buffer, 0, 16)}
    get buffered(): boolean {return this.#playback.length > 0}
    primePlayback(phase: "loading" | "play"): void {
        if (!this.buffered) {return}
        this.#startupDepth = phase === "loading" ? 120 : 64
        this.#startupUntil = performance.now() + (phase === "loading" ? 10000 : 3000)
        this.buildReserve = true
    }
    set buildReserve(active: boolean) {this.setPlaybackReserve(active ? 1 : this.buildPressure ? 2 : 0)}
    set playbackProtection(active: boolean) {this.setPlaybackReserve(active ? 3 : this.buildPressure ? 2 : 0)}
    private setPlaybackReserve(reserve: number): void {
        const buffer = this.#playback.buffer
        if (buffer.byteLength !== RenderHealth.playbackBytes) {return}
        const startup = performance.now() < this.#startupUntil
        Atomics.store(new Int32Array(buffer, buffer.byteLength - 4), 0, startup ? this.#startupDepth : reserve)
    }
    get buffer(): SharedArrayBuffer {return this.#data.buffer}
    get adaptive(): boolean {return Atomics.load(this.#data, 1) === 1}
    set adaptive(value: boolean) {Atomics.store(this.#data, 1, Number(value))}
    get profiling(): number {return Atomics.load(this.#data, 2)}
    set profiling(value: number) {Atomics.store(this.#data, 2, value)}
    get pressure(): boolean {return Atomics.load(this.#data, 10) === 1}
    set pressure(value: boolean) {Atomics.store(this.#data, 10, Number(value))}
    get buildPressure(): boolean {return Atomics.load(this.#data, 12) === 1}
    set buildPressure(value: boolean) {Atomics.store(this.#data, 12, Number(value))}
    get heapPressure(): boolean {return Atomics.load(this.#data, 11) === 1}
    set heapPressure(value: boolean) {Atomics.store(this.#data, 11, Number(value))}
    get constrained(): boolean {return Atomics.load(this.#data, 3) === 1}
    set constrained(value: boolean) {Atomics.store(this.#data, 3, Number(value))}
    requestProfile(): void {this.profiling = -1}

    publish(elapsed: number, memory: number, voices: number, clipped: number, invalid: number): void {
        const data = this.#data
        if (clipped > 0) {Atomics.add(data, 4, clipped)}
        if (invalid > 0) {Atomics.add(data, 5, invalid)}
        if ((this.#written & 31) === 0) {
            const previous = Atomics.exchange(data, 6, memory)
            if (previous > 0 && previous < memory) {Atomics.add(data, 7, 1)}
            Atomics.store(data, 8, voices)
        }
        const slot = RenderHealth.#header + (this.#written & (RenderHealth.#capacity - 1))
        Atomics.store(data, slot, Math.round(elapsed * 1000))
        this.#written = (this.#written + 1) >>> 0
        Atomics.store(data, 9, this.#written)
    }

    read(budgetMs: number) {
        const data = this.#data
        const end = Atomics.load(data, 9) >>> 0
        const pending = (end - this.#read) >>> 0
        const count = Math.min(pending, RenderHealth.#capacity)
        const timing = {total: 0, measured: 0, peak: 0, missed: 0}
        for (let index = count; index > 0; index--) {
            const slot = RenderHealth.#header + ((end - index) & (RenderHealth.#capacity - 1))
            const ms = Atomics.load(data, slot) / 1000
            if (ms <= 0) {continue}
            timing.measured++
            timing.total += ms
            timing.peak = Math.max(timing.peak, ms)
            if (ms > budgetMs) {timing.missed++}
        }
        this.#read = end
        return {
            pcmGaps: this.buffered ? Atomics.load(this.#playback, 2) : null,
            blocks: count, overwritten: pending - count, measured: timing.measured,
            meanMs: timing.measured > 0 ? timing.total / timing.measured : null,
            peakMs: timing.measured > 0 ? timing.peak : null, missed: timing.measured > 0 ? timing.missed : null,
            clipped: Atomics.load(data, 4) >>> 0, invalid: Atomics.load(data, 5) >>> 0,
            memoryMiB: Atomics.load(data, 6) / 16, growths: Atomics.load(data, 7), voices: Atomics.load(data, 8)
        }
    }
}
