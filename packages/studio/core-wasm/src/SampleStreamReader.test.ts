// @vitest-environment node
import {expect, it, vi} from "vitest"
import {SampleStreamReader} from "./SampleStreamReader"

it("pumps requests across memory growth and releases a stale handle", async () => {
    const memory = new WebAssembly.Memory({initial: 10})
    const {port1, port2} = new MessageChannel()
    const received = new Array<number>()
    port1.onmessage = event => received.push(event.data)
    const pointer = {value: 16}
    const words = () => new Uint32Array(memory.buffer, pointer.value)
    words()[1] = 6
    const engine = {
        render: vi.fn(), sample_stream_open: () => pointer.value, sample_stream_pointer: () => pointer.value,
        sample_stream_resize: vi.fn(), sample_stream_promote: vi.fn()
    }
    const samples = new Float32Array(16384).fill(0.25)
    SampleStreamReader.attach(engine, memory, 7, {format: "stream", numberOfChannels: 1, numberOfFrames: 163840,
        sampleRate: 44100, slots: 6, port: port2, pages: [{index: 0, samples}]}, vi.fn())
    expect(words()[28]).toBe(1)
    memory.grow(1)
    words()[3] = 1
    words()[6] = 3
    const pump = () => {for (let index = 0; index < 4; index++) {engine.render()}}
    pump()
    await vi.waitFor(() => expect(received).toEqual([3]))
    port1.postMessage({type: "page", index: 3, samples})
    await vi.waitFor(() => expect(words()[31]).toBe(2))
    expect(new Float32Array(memory.buffer, pointer.value + 4 * (38 + 16384), 1)[0]).toBe(0.25)
    pointer.value = 0
    pump()
    await vi.waitFor(() => expect(received).toEqual([3, -1]))
    port1.close()
})
