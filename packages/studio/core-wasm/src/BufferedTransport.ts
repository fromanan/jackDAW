import {PlaybackRing} from "./PlaybackRing"

export class BufferedTransport {
    #safeTail = PlaybackRing.capacity
    #protected = false
    #primed = false
    #recovering = false

    constructor(readonly ring: PlaybackRing) {}

    protectBlock(): void {this.#protected = true}

    reduceAnalysis(active: boolean): boolean {
        if (!active) {
            this.#primed = this.#recovering = false
            return false
        }
        const depth = this.ring.depth
        if (depth >= PlaybackRing.capacity * 3 / 4) {
            this.#primed = true
            this.#recovering = false
        } else if (this.#primed && depth <= PlaybackRing.capacity / 4) {
            this.#recovering = true
        }
        return this.#recovering
    }

    push(left: Float32Array, right: Float32Array): void {
        if (!this.ring.push(left, right)) {throw new Error("Playback queue overflow")}
        this.#safeTail = this.#protected ? 0 : Math.min(this.#safeTail + 1, PlaybackRing.capacity)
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
