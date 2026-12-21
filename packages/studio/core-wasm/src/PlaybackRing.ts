export class PlaybackRing {
    static readonly frames = 128
    static readonly capacity = 32
    static readonly bytes = 64 + PlaybackRing.capacity * PlaybackRing.frames * 8
    readonly #state: Int32Array<SharedArrayBuffer>
    readonly #slots: Array<Float32Array>
    #primed = false
    #lastLeft = 0
    #lastRight = 0
    #recover = false

    constructor(buffer: SharedArrayBuffer) {
        this.#state = new Int32Array(buffer, 0, 16)
        this.#slots = Array.from({length: PlaybackRing.capacity * 2}, (entry, index) =>
            new Float32Array(buffer, 64 + index * PlaybackRing.frames * 4, PlaybackRing.frames))
    }

    get depth(): number {return (Atomics.load(this.#state, 0) - Atomics.load(this.#state, 1)) >>> 0}
    get gaps(): number {return Atomics.load(this.#state, 2)}
    get frame(): number {return Atomics.load(this.#state, 3) >>> 0}

    push(left: Float32Array, right: Float32Array): boolean {
        const write = Atomics.load(this.#state, 0)
        if (((write - Atomics.load(this.#state, 1)) >>> 0) >= PlaybackRing.capacity) {return false}
        const slot = (write & (PlaybackRing.capacity - 1)) * 2
        this.#slots[slot].set(left)
        this.#slots[slot + 1].set(right)
        Atomics.store(this.#state, 0, write + 1)
        return true
    }

    pull(left: Float32Array, right: Float32Array, frame: number): void {
        const state = this.#state
        Atomics.store(state, 3, frame + PlaybackRing.frames)
        const read = Atomics.load(state, 1)
        const depth = (Atomics.load(state, 0) - read) >>> 0
        if (depth === 0 || (!this.#primed && depth < PlaybackRing.capacity / 2)) {
            if (this.#primed) {
                Atomics.add(state, 2, 1)
                this.#recover = true
                for (let index = 0; index < 128; index++) {
                    const gain = 1 - (index + 1) / 128
                    left[index] = this.#lastLeft * gain
                    right[index] = this.#lastRight * gain
                }
            } else {
                left.fill(0)
                right.fill(0)
            }
            this.#primed = false
            return
        }
        this.#primed = true
        const slot = (read & (PlaybackRing.capacity - 1)) * 2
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
        Atomics.store(state, 1, read + 1)
        if ((read & 3) === 3) {Atomics.notify(state, 1, 1)}
    }

    async waitForSpace(): Promise<void> {
        const read = Atomics.load(this.#state, 1)
        if (this.depth < PlaybackRing.capacity - 4) {
            await new Promise<void>(resolve => setTimeout(resolve, 0))
            return
        }
        await Atomics.waitAsync(this.#state, 1, read).value
    }
}
