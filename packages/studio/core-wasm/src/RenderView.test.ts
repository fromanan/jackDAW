import {expect, it} from "vitest"
import {RenderView} from "./RenderView"

it("reuses render views and follows pointer, quantum and WASM memory changes", () => {
    const memory = new WebAssembly.Memory({initial: 1})
    const cache = new RenderView()
    const first = cache.get(memory.buffer, 0, 128)
    for (let block = 0; block < 10000; block++) {
        expect(cache.get(memory.buffer, 0, 128)).toBe(first)
    }
    expect(cache.get(memory.buffer, 512, 128).byteOffset).toBe(512)
    expect(cache.get(memory.buffer, 512, 64).length).toBe(64)
    memory.grow(1)
    expect(cache.get(memory.buffer, 512, 64).buffer).toBe(memory.buffer)
})
