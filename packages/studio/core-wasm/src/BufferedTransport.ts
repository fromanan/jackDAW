import {PlaybackRing} from "./PlaybackRing"

export class BufferedTransport {
    #safeTail: number
    #protected = false
    #primed = false
    #recovering = false

    constructor(readonly ring: PlaybackRing) {
        this.#safeTail = ring.limit
    }

    protectBlock(): void {this.#protected = true}

    reduceAnalysis(active: boolean, heapPressure = false): boolean {
        const target = this.ring.target
        const depth = this.ring.depth
        if (!active) {
            this.#primed = this.#recovering = false
        } else if (depth >= PlaybackRing.capacity * 3 / 4) {
            this.#primed = true
            this.#recovering = false
        } else if (this.#primed && depth <= PlaybackRing.capacity / 4) {
            this.#recovering = true
        }
        if (target > PlaybackRing.capacity || heapPressure) {return depth < target * 3 / 4}
        return this.#recovering
    }

    push(left: Float32Array, right: Float32Array): void {
        if (!this.ring.push(left, right)) {throw new Error("Playback queue overflow")}
        this.#safeTail = this.#protected ? 0 : Math.min(this.#safeTail + 1, this.ring.limit)
        this.#protected = false
    }

    discard(): boolean {
        const depth = this.ring.depth
        if (depth === 0 || depth > this.#safeTail) {return false}
        this.ring.discardBuffered()
        this.#primed = this.#recovering = false
        return true
    }
}
