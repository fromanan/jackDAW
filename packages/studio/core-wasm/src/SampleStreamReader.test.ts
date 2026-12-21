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
    expect(SampleStreamReader.hasStreams(engine)).toBe(true)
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
    expect(SampleStreamReader.hasStreams(engine)).toBe(false)
    port1.close()
})

it.each(["read", "allocation", "success"])("keeps paging during promotion and handles %s", async outcome => {
    const memory = new WebAssembly.Memory({initial: 12})
    const {port1, port2} = new MessageChannel()
    const received = new Array<number>()
    port1.onmessage = event => received.push(event.data)
    const pointer = {value: 16}
    const words = () => new Uint32Array(memory.buffer, pointer.value)
    words()[1] = 4
    const engine = {
        render: vi.fn(), sample_stream_open: () => pointer.value, sample_stream_pointer: () => pointer.value,
        sample_stream_resize: vi.fn(), sample_stream_promote: vi.fn(() => {
            memory.grow(1)
            return outcome === "success" ? 400000 : 0
        })
    }
    const report = vi.fn()
    const page = (index: number) => port1.postMessage({type: "page", index, samples: new Float32Array(16384).fill(index + 1)})
    const pump = () => {for (let index = 0; index < 4; index++) {engine.render()}}
    const request = (index: number) => {
        words()[3] = 1
        words()[6] = index
        words()[26 + index] = 0xffffffff
        pump()
    }
    try {
        SampleStreamReader.attach(engine, memory, 7, {format: "stream", numberOfChannels: 1, numberOfFrames: 32769,
            sampleRate: 44100, slots: 4, port: port2, pages: []}, report)
        words()[4] = 1
        pump()
        request(2)
        await vi.waitFor(() => expect(received).toEqual([0, 2]))
        page(2)
        await vi.waitFor(() => expect(words()[28]).toBe(1))
        request(0)
        if (outcome === "read") {
            port1.postMessage({type: "error", index: 0, error: "unavailable"})
            await vi.waitFor(() => expect(words()[26]).toBe(0))
        } else {
            page(0)
            await vi.waitFor(() => expect(received).toEqual([0, 2, 1]))
            page(1)
            await vi.waitFor(() => expect(received.at(-1)).toBe(2))
            page(2)
            await vi.waitFor(() => expect(engine.sample_stream_promote).toHaveBeenCalledOnce())
        }
        if (outcome === "success") {
            await vi.waitFor(() => expect(received.at(-1)).toBe(-1))
            const pcm = new Float32Array(memory.buffer, 400000, 32769)
            expect([pcm[0], pcm[16384], pcm[32768]]).toEqual([1, 2, 3])
            expect(report).not.toHaveBeenCalled()
        } else {
            await vi.waitFor(() => expect(report).toHaveBeenCalledOnce())
            request(1)
            await vi.waitFor(() => expect(received.at(-1)).toBe(1))
            page(1)
            await vi.waitFor(() => expect(words()[27]).toBeLessThan(5))
            expect(words()[27]).toBeGreaterThan(0)
            expect(received.filter(index => index === 0)).toHaveLength(1)
            pointer.value = 0
            pump()
            await vi.waitFor(() => expect(received.at(-1)).toBe(-1))
        }
    } finally {
        port1.close()
        port2.close()
    }
})

it.each(["success", "read", "allocation", "unaligned", "truncated"])("stages stereo pages directly and handles %s", async outcome => {
    const memory = new WebAssembly.Memory({initial: 14})
    const {port1, port2} = new MessageChannel()
    const requests = new Array<number>()
    const frames = 16385
    const base = 600000
    const table = () => new Uint32Array(memory.buffer, 16)
    const pcm = () => new Float32Array(memory.buffer, base, frames * 2)
    table()[1] = 4
    port1.onmessage = event => requests.push(event.data)
    const report = vi.fn()
    const engine = {
        render: vi.fn(), sample_stream_open: () => 16, sample_stream_pointer: () => 16,
        sample_stream_resize: vi.fn(),
        sample_stream_stage: vi.fn((handle: number, page: number) => {
            if (page < 0) {return 0}
            memory.grow(1)
            if (page === 1 && outcome === "unaligned") {return base + 1}
            if (page === 1 && outcome === "truncated") {return memory.buffer.byteLength - 4}
            return page === 1 && outcome === "allocation" ? 0 : base
        }),
        sample_stream_promote: vi.fn(() => {
            expect([pcm()[0], pcm()[frames - 1], pcm()[frames], pcm()[frames * 2 - 1]]).toEqual([1, 2, 3, 4])
            memory.grow(1)
            return base
        })
    }
    const pump = () => {for (let index = 0; index < 4; index++) {engine.render()}}
    const page = (index: number) => port1.postMessage({
        type: "page", index, samples: new Float32Array(32768).fill(index + 1).fill(index + 3, 16384)
    })
    try {
        SampleStreamReader.attach(engine, memory, 8, {format: "stream", numberOfChannels: 2, numberOfFrames: frames,
            sampleRate: 48000, slots: 4, port: port2, pages: []}, report)
        table()[4] = 1
        pump()
        await vi.waitFor(() => expect(requests).toEqual([0]))
        page(0)
        await vi.waitFor(() => expect(requests).toEqual([0, 1]))
        expect(pcm()[frames]).toBe(3)
        expect(engine.sample_stream_promote).not.toHaveBeenCalled()
        if (outcome === "read") {port1.postMessage({type: "error", index: 1, error: "unavailable"})}
        else {page(1)}
        if (outcome === "success") {
            await vi.waitFor(() => expect(requests).toEqual([0, 1, -1]))
            expect(engine.sample_stream_promote).toHaveBeenCalledOnce()
            expect(report).not.toHaveBeenCalled()
        } else {
            await vi.waitFor(() => expect(report).toHaveBeenCalledOnce())
            expect(engine.sample_stream_stage).toHaveBeenLastCalledWith(8, -1)
            expect(engine.sample_stream_promote).not.toHaveBeenCalled()
            table()[3] = 1
            table()[6] = 1
            pump()
            await vi.waitFor(() => expect(requests).toEqual([0, 1, 1]))
            page(1)
            await vi.waitFor(() => expect(table()[27]).toBe(1))
        }
    } finally {
        port1.close()
        port2.close()
    }
})

it("preserves recently played stereo pages and pending requests when memory pressure shrinks the cache", async () => {
    const memory = new WebAssembly.Memory({initial: 17})
    const {port1, port2} = new MessageChannel()
    const address = 16
    const words = new Uint32Array(memory.buffer, address)
    const frames = 16384
    const stride = frames * 2
    const pages = [0, 1, 11, 2, 3, 4, 8, 9].map(index => {
        const samples = new Float32Array(stride)
        samples[0] = index
        samples[frames] = -index
        return {index, samples}
    })
    words[1] = 8
    const engine = {
        render: vi.fn(), sample_stream_open: () => address, sample_stream_pointer: () => address,
        sample_stream_resize: (_handle: number, count: number) => {
            for (let page = 0; page < 12; page++) {
                const slot = words[30 + page]
                words[22 + count + page] = slot > count && slot !== 0xffffffff ? 0 : slot
            }
            words.copyWithin(22 + count + 12, 42, 42 + count * stride)
            words[1] = count
            return address
        },
        sample_stream_promote: vi.fn()
    }
    SampleStreamReader.attach(engine, memory, 7, {format: "stream", numberOfChannels: 2, numberOfFrames: 12 * frames,
        sampleRate: 48000, slots: 8, port: port2, pages}, vi.fn())
    words.set([0, 1, 0, 2, 3, 4, 100, 99], 22)
    words[2] = 101
    words[30 + 10] = 0xffffffff
    port1.postMessage({type: "resize", slots: 6})
    await vi.waitFor(() => expect(words[1]).toBe(6))
    port1.close()
    port2.close()
    expect(words[28]).toBe(1)
    expect(words[28 + 11]).toBe(3)
    expect(words[28 + 10]).toBe(0xffffffff)
    for (const index of [8, 9]) {
        const slot = words[28 + index]
        expect(slot).toBeGreaterThan(0)
        const samples = new Float32Array(memory.buffer, address + 4 * (40 + (slot - 1) * stride), stride)
        expect([samples[0], samples[frames]]).toEqual([index, -index])
    }
    expect(words[28 + 1]).toBe(0)
    expect(words[28 + 2]).toBe(0)
})
