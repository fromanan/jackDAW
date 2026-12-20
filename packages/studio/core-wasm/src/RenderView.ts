export class RenderView {
    #view = new Float32Array(0)

    get(buffer: ArrayBuffer, offset: number, frames: number): Float32Array {
        const view = this.#view
        if (view.buffer !== buffer || view.byteOffset !== offset || view.length !== frames) {
            this.#view = new Float32Array(buffer, offset, frames)
        }
        return this.#view
    }
}
