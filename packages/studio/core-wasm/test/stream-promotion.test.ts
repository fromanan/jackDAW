import {expect, it, vi} from "vitest"
import {SampleProject} from "./helpers/SampleProject"
import {SampleStreamReader} from "../src/SampleStreamReader"
import {connectSyncToEngine} from "./helpers/connect-sync"
import {loadFullEngine} from "./helpers/load-full-engine"

it("promotes stereo PCM in place across page and memory boundaries", async () => {
    const {engine, memory} = await loadFullEngine()
    const boxGraph = SampleProject.create()
    const sync = connectSyncToEngine(engine, memory, boxGraph)
    const {port1, port2} = new MessageChannel()
    const requests = new Array<number>()
    const report = vi.fn()
    const frames = 32769
    try {
        await sync.settle()
        engine.bind()
        await sync.settle()
        const handle = engine.sample_take_request(engine.input_reserve(16))
        const resolve = () => engine.host_resolve_sample_floats(handle, engine.input_reserve(32))
        expect(handle).toBeGreaterThanOrEqual(0)
        expect(typeof engine.sample_stream_stage).toBe("function")
        port1.onmessage = event => requests.push(event.data)
        SampleStreamReader.attach(engine, memory, handle, {format: "stream", numberOfChannels: 2, numberOfFrames: frames,
            sampleRate: 48000, slots: 4, port: port2, pages: []}, report)
        expect(resolve()).toBe(0)
        for (let block = 0; block < 4; block++) {engine.render()}
        for (let index = 0; index < 3; index++) {
            await vi.waitFor(() => expect(requests.at(-1)).toBe(index))
            expect(resolve()).toBe(0)
            if (index === 1) {memory.grow(1)}
            const samples = new Float32Array(32768).fill(index + 1).fill(index + 4, 16384)
            port1.postMessage({type: "page", index, samples}, [samples.buffer])
        }
        await vi.waitFor(() => expect(requests.at(-1)).toBe(-1))
        expect(report).not.toHaveBeenCalled()
        const scratch = engine.input_reserve(32)
        expect(engine.host_resolve_sample_floats(handle, scratch)).toBe(1)
        const pointer = new DataView(memory.buffer).getUint32(scratch, true)
        const pcm = new Float32Array(memory.buffer, pointer, frames * 2)
        expect(pcm.every((value, index) => value === 1 + Math.floor(index / frames) * 3
            + Math.floor(index % frames / 16384))).toBe(true)
    } finally {
        port1.close()
        port2.close()
        sync.close()
    }
})
