export class PlaybackRing {
    static readonly frames = 128
    static readonly capacity = 32
    static readonly wakeInterval = 4
    static readonly bytes = 64 + PlaybackRing.capacity * PlaybackRing.frames * 8
    readonly #state: Int32Array<SharedArrayBuffer>
    readonly #reserve: Int32Array<SharedArrayBuffer>
    readonly limit: number
    readonly #slots: Array<Float32Array>
    #discarded = 0
    #primed = false
    #lastLeft = 0
    #lastRight = 0
    #recover = false

    constructor(buffer: SharedArrayBuffer) {
        this.#state = new Int32Array(buffer, 0, 16)
        const extended = buffer.byteLength > PlaybackRing.bytes
        this.limit = extended ? (buffer.byteLength - 68) / (PlaybackRing.frames * 8) : PlaybackRing.capacity
        if (!Number.isInteger(this.limit) || this.limit < PlaybackRing.capacity || (this.limit & (this.limit - 1)) !== 0) {
            throw new Error("Invalid playback ring size")
        }
        this.#reserve = new Int32Array(buffer, buffer.byteLength - 4, extended ? 1 : 0)
        this.#slots = Array.from({length: this.limit * 2}, (entry, index) =>
            new Float32Array(buffer, 64 + index * PlaybackRing.frames * 4, PlaybackRing.frames))
    }

    get depth(): number {return (Atomics.load(this.#state, 0) - Atomics.load(this.#state, 1)) >>> 0}
    get target(): number {
        const requested = this.#reserve.length > 0 ? Atomics.load(this.#reserve, 0) : 0
        if (requested === 0) {return PlaybackRing.capacity}
        if (requested === 2) {return Math.min(this.limit, 64)}
        if (requested === 3) {return Math.min(this.limit, 80)}
        return requested === 1 ? this.limit : Math.min(this.limit, 128)
    }
    get primeDepth(): number {
        const requested = this.#reserve.length > 0 ? Atomics.load(this.#reserve, 0) : 0
        return Math.max(PlaybackRing.capacity / 2, Math.min(requested, this.limit - PlaybackRing.wakeInterval))
    }
    get gaps(): number {return Atomics.load(this.#state, 2)}
    async waitForClock(): Promise<void> {
        while (Atomics.load(this.#state, 15) === 0) {
            await Atomics.waitAsync(this.#state, 15, 0).value
        }
    }

    get consumedFrame(): number {
        const state = this.#state
        for (;;) {
            const version = Atomics.load(state, 3)
            const slot = 4 + (version & 1) * 3
            const low = Atomics.load(state, slot) >>> 0
            const high = Atomics.load(state, slot + 1)
            if (version === Atomics.load(state, 3)) {return high * 0x100000000 + low}
        }
    }

    // Publish the write boundary without reclaiming slots the reader may still be copying.
    discardBuffered(): void {
        const state = this.#state
        const generation = (Atomics.load(state, 10) + 1) | 0
        Atomics.store(state, 11 + (generation & 1), Atomics.load(state, 0))
        Atomics.store(state, 10, generation)
    }

    get nextFrame(): number {
        const state = this.#state
        const write = Atomics.load(state, 0)
        const generation = Atomics.load(state, 10)
        for (;;) {
            const version = Atomics.load(state, 3)
            const slot = 4 + (version & 1) * 3
            const low = Atomics.load(state, slot) >>> 0
            const high = Atomics.load(state, slot + 1)
            const read = Atomics.load(state, slot + 2)
            const discarded = Atomics.load(state, 13 + (version & 1))
            if (version === Atomics.load(state, 3)) {
                const frame = high * 0x100000000 + low
                if (discarded !== generation) {
                    const boundary = Atomics.load(state, 11 + (generation & 1))
                    return frame + (1 + ((write - boundary) >>> 0)) * PlaybackRing.frames
                }
                return frame + ((write - read) >>> 0) * PlaybackRing.frames
            }
        }
    }

    #publishClock(frame: number, read: number): void {
        const state = this.#state
        const version = Atomics.load(state, 3) + 1
        const slot = 4 + (version & 1) * 3
        Atomics.store(state, slot, frame)
        Atomics.store(state, slot + 1, Math.floor(frame / 0x100000000))
        Atomics.store(state, slot + 2, read)
        Atomics.store(state, 13 + (version & 1), this.#discarded)
        Atomics.store(state, 3, version)
        if (version === 1) {
            Atomics.store(state, 15, 1)
            Atomics.notify(state, 15)
        }
    }

    push(left: Float32Array, right: Float32Array): boolean {
        const write = Atomics.load(this.#state, 0)
        if (((write - Atomics.load(this.#state, 1)) >>> 0) >= this.limit) {return false}
        const slot = (write & (this.limit - 1)) * 2
        this.#slots[slot].set(left)
        this.#slots[slot + 1].set(right)
        Atomics.store(this.#state, 0, write + 1)
        return true
    }

    pull(left: Float32Array, right: Float32Array, frame: number): void {
        const state = this.#state
        const read = Atomics.load(state, 1)
        const depth = (Atomics.load(state, 0) - read) >>> 0
        const generation = Atomics.load(state, 10)
        if (generation !== this.#discarded) {
            const boundary = Atomics.load(state, 11 + (generation & 1))
            this.#fadeOut(left, right)
            if (generation !== Atomics.load(state, 10)) {
                this.#publishClock(frame + PlaybackRing.frames, read)
                return
            }
            this.#discarded = generation
            this.#publishClock(frame + PlaybackRing.frames, boundary)
            Atomics.store(state, 1, boundary)
            Atomics.notify(state, 1, 1)
            return
        }
        if (depth === 0 || (!this.#primed && depth < this.primeDepth)) {
            if (this.#primed) {Atomics.add(state, 2, 1)}
            this.#fadeOut(left, right)
            this.#publishClock(frame + PlaybackRing.frames, read)
            // A higher priming threshold can strand a writer parked at the old target.
            if (depth > PlaybackRing.capacity - PlaybackRing.wakeInterval) {Atomics.notify(state, 1, 1)}
            return
        }
        this.#primed = true
        const slot = (read & (this.limit - 1)) * 2
        left.set(this.#slots[slot])
        right.set(this.#slots[slot + 1])
        if (this.#recover) {
            for (let index = 0; index < 128; index++) {
                left[index] *= (index + 1) / 128
                right[index] *= (index + 1) / 128
            }
            this.#recover = false
        }
        this.#lastLeft = left[127]
        this.#lastRight = right[127]
        this.#publishClock(frame + PlaybackRing.frames, read + 1)
        Atomics.store(state, 1, read + 1)
        if (((read + 1) & (PlaybackRing.wakeInterval - 1)) !== 0) {return}
        // Skip empty refill turns while excess reserve drains.
        if (depth <= PlaybackRing.capacity || depth <= this.target) {Atomics.notify(state, 1, 1)}
    }

    #fadeOut(left: Float32Array, right: Float32Array): void {
        if (this.#primed) {
            for (let index = 0; index < PlaybackRing.frames; index++) {
                const gain = 1 - (index + 1) / PlaybackRing.frames
                left[index] = this.#lastLeft * gain
                right[index] = this.#lastRight * gain
            }
            this.#recover = true
            this.#primed = false
        } else {
            left.fill(0)
            right.fill(0)
        }
    }

    waitForSpace(): Promise<string> | "refill" {
        const read = Atomics.load(this.#state, 1)
        const depth = (Atomics.load(this.#state, 0) - read) >>> 0
        if (depth <= this.target - PlaybackRing.wakeInterval) {return "refill"}
        const wait = Atomics.waitAsync(this.#state, 1, read)
        return wait.async ? wait.value : "refill"
    }
}
