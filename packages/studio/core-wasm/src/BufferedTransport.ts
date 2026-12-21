import {PlaybackRing} from "./PlaybackRing"

export class BufferedTransport {
    #safeTail = PlaybackRing.capacity
    #protected = false

    constructor(readonly ring: PlaybackRing) {}

    protectBlock(): void {this.#protected = true}

    push(left: Float32Array, right: Float32Array): void {
        if (!this.ring.push(left, right)) {throw new Error("Playback queue overflow")}
        this.#safeTail = this.#protected ? 0 : Math.min(this.#safeTail + 1, PlaybackRing.capacity)
        this.#protected = false
    }

    discard(): boolean {
        const depth = this.ring.depth
        if (depth === 0 || depth > this.#safeTail) {return false}
        this.ring.discardBuffered()
        return true
    }
}
