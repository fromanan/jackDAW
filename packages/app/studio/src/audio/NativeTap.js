class NativeTap extends AudioWorkletProcessor {
    constructor(options) {
        super()
        const buffer = options.processorOptions
        this.header = new Int32Array(buffer, 0, 4)
        this.samples = new Float32Array(buffer, 16)
    }

    process([input]) {
        if (Atomics.load(this.header, 3) !== 0) {return false}
        const write = Atomics.load(this.header, 0)
        const read = Atomics.load(this.header, 1)
        if (((write - read) >>> 0) >= 32) {
            Atomics.add(this.header, 2, 1)
            return true
        }
        const offset = (write & 31) * 256
        if (input.length === 0) {
            this.samples.fill(0, offset, offset + 256)
        } else {
            if (input[0].length !== 128) {throw new Error("Unsupported audio block size")}
            this.samples.set(input[0], offset)
            this.samples.set(input[1] ?? input[0], offset + 128)
        }
        Atomics.store(this.header, 0, write + 1)
        Atomics.notify(this.header, 0, 1)
        return true
    }
}

registerProcessor("jackdaw-native-tap", NativeTap)
