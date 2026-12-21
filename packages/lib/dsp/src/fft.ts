import {assert, int} from "@opendaw/lib-std"

export class FFT {
    static reverse(i: int) {
        i = (i & 0x55555555) << 1 | (i >>> 1) & 0x55555555
        i = (i & 0x33333333) << 2 | (i >>> 2) & 0x33333333
        i = (i & 0x0f0f0f0f) << 4 | (i >>> 4) & 0x0f0f0f0f
        i = (i << 24) | ((i & 0xff00) << 8) | ((i >>> 8) & 0xff00) | (i >>> 24)
        return i
    };

    readonly #n: int
    readonly #swaps: Uint16Array | Uint32Array
    readonly #cosTable: Float32Array
    readonly #sinTable: Float32Array

    constructor(n: int) {
        assert(Number.isInteger(n) && n > 0 && n <= 0x40000000 && (n & (n - 1)) === 0, "Invalid FFT size")
        this.#n = n
        const halfN = n / 2
        const bits = Math.log2(n)
        const fixedPoints = 2 ** Math.ceil(bits / 2)
        this.#swaps = n <= 65536 ? new Uint16Array(n - fixedPoints) : new Uint32Array(n - fixedPoints)
        for (let index = 0, offset = 0; index < n; index++) {
            const reversed = FFT.reverse(index) >>> (32 - bits)
            if (reversed > index) {
                this.#swaps[offset++] = index
                this.#swaps[offset++] = reversed
            }
        }
        this.#cosTable = new Float32Array(halfN)
        this.#sinTable = new Float32Array(halfN)
        for (let i = 0; i < halfN; i++) {
            const angle = 2.0 * Math.PI * i / n
            this.#cosTable[i] = Math.cos(angle)
            this.#sinTable[i] = Math.sin(angle)
        }
    }

    process(real: Float32Array, imag: Float32Array): void {
        assert(real.length >= this.#n && imag.length >= this.#n, "FFT input too short")
        const swaps = this.#swaps
        for (let offset = 0; offset < swaps.length; offset += 2) {
            const first = swaps[offset]
            const second = swaps[offset + 1]
            const re = real[first]
            const im = imag[first]
            real[first] = real[second]
            imag[first] = imag[second]
            real[second] = re
            imag[second] = im
        }
        const cosTable = this.#cosTable
        const sinTable = this.#sinTable
        for (let size = 2 | 0; size <= this.#n; size <<= 1) {
            const hs = size >> 1
            const ts = this.#n / size
            for (let i = 0 | 0; i < this.#n; i += size) {
                const m = i + hs
                for (let j = i, k = 0; j < m; j++, k = (k + ts) | 0) {
                    const idx = (j + hs) | 0
                    const cos = cosTable[k]
                    const sin = sinTable[k]
                    const reali = real[idx]
                    const imagi = imag[idx]
                    const pre = reali * cos + imagi * sin
                    const pim = imagi * cos - reali * sin
                    const real2 = real[j]
                    const imag2 = imag[j]
                    real[idx] = real2 - pre
                    imag[idx] = imag2 - pim
                    real[j] = real2 + pre
                    imag[j] = imag2 + pim
                }
            }
            if (size === this.#n) {break}
        }
    }

    inverse(real: Float32Array, imag: Float32Array): void {
        const n = this.#n
        assert(real.length >= n && imag.length >= n, "FFT input too short")
        for (let i = 0; i < n; i++) {
            imag[i] = -imag[i]
        }
        this.process(real, imag)
        const scale = 1 / n
        for (let i = 0; i < n; i++) {
            real[i] *= scale
            imag[i] = -imag[i] * scale
        }
    }
}