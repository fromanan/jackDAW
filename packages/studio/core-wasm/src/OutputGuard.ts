export class OutputGuard {
    readonly #previous = new Float32Array(2)
    #transition = false
    clipped = 0
    invalid = 0

    transition(): void {this.#transition = true}

    copy(left: Float32Array, right: Float32Array, output: Array<Float32Array>): this {
        this.clipped = 0
        this.invalid = 0
        for (let channel = 0; channel < Math.min(output.length, 2); channel++) {
            const source = channel === 0 ? left : right
            const target = output[channel]
            const previous = this.#previous[channel]
            const fade = this.#transition && Math.abs(source[0] - previous) > 0.05 ? Math.min(64, target.length) : 0
            for (let frame = 0; frame < target.length; frame++) {
                const sample = source[frame]
                if (!Number.isFinite(sample)) {
                    target[frame] = 0
                    this.invalid++
                } else {
                    target[frame] = frame < fade ? previous + (sample - previous) * frame / fade : sample
                    if (Math.abs(target[frame]) > 1) {this.clipped++}
                }
            }
            this.#previous[channel] = target[target.length - 1]
        }
        this.#transition = false
        return this
    }
}
