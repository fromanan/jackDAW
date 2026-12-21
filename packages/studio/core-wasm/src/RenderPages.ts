import {Arrays, assert, int} from "@opendaw/lib-std"

export class RenderPages {
    static readonly #size = 16384
    readonly #channels: Array<Array<Float32Array>>
    #length = 0

    constructor(numberOfChannels: int) {
        this.#channels = Arrays.create(() => [], numberOfChannels)
    }

    get length(): int {return this.#length}

    append(block: ReadonlyArray<Float32Array>): void {
        const size = RenderPages.#size
        const offset = this.#length % size
        const frames = block[0].length
        assert(frames <= size && block.length === this.#channels.length, "Invalid render block")
        for (let channel = 0; channel < block.length; channel++) {
            const pages = this.#channels[channel]
            const samples = block[channel]
            if (offset === 0) {pages.push(new Float32Array(size))}
            const page = pages[pages.length - 1]
            if (offset + frames <= size) {
                page.set(samples, offset)
            } else {
                page.set(samples.subarray(0, size - offset), offset)
                const next = new Float32Array(size)
                next.set(samples.subarray(size - offset))
                pages.push(next)
            }
        }
        this.#length += frames
    }

    finish(frames: int): Array<Float32Array> {
        assert(frames >= 0 && frames <= this.#length, "Invalid render length")
        this.#length = 0
        return this.#channels.map(pages => {
            const result = new Float32Array(frames)
            let offset = 0
            for (const page of pages) {
                if (offset >= frames) {break}
                const remaining = frames - offset
                result.set(remaining < page.length ? page.subarray(0, remaining) : page, offset)
                offset += page.length
            }
            pages.length = 0
            return result
        })
    }
}
