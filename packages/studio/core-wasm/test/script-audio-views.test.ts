import {afterEach, expect, it, vi} from "vitest"
import {Func, Nullable, UUID} from "@opendaw/lib-std"
import type {AudioData} from "@opendaw/lib-dsp"
import {ScriptBridges, ScriptChord, ScriptEngine, ScriptKey} from "../src/script-bridge"

afterEach(() => {vi.unstubAllGlobals()})

it("reads moved scratch records after growth and isolates script mutations between calls", () => {
    const memory = new WebAssembly.Memory({initial: 1})
    const uuid = UUID.generate()
    new Uint8Array(memory.buffer, 0, 16).set(uuid)
    const state = {scratch: 64, grow: false}
    const engine: ScriptEngine = {
        input_reserve: () => state.scratch,
        host_resolve_sample(handle, pointer) {
            if (state.grow) {
                memory.grow(1)
                state.grow = false
            }
            const start = 4096 + handle * 16
            new Uint32Array(memory.buffer, pointer, 3).set([start, 2, 1])
            new Float32Array(memory.buffer, pointer + 12, 1)[0] = 48000
            new Float32Array(memory.buffer, start, 2).set([handle + 1, 0])
            return 1
        },
        host_resolve_input(id, pointer) {
            new Uint32Array(memory.buffer, pointer, 2).set([8192, 8704])
            new Float32Array(memory.buffer, 8192, 1)[0] = id
            return 1
        },
        host_harmony_at(position, pointer) {
            new Int32Array(memory.buffer, pointer, 4).set([position, 1, -1, 0])
        }
    }
    const samples: Array<number> = []
    class Processor {
        declare samples: Record<string, AudioData>
        declare sidechains: Record<string, ReadonlyArray<Float32Array>>
        declare keyAt: Func<number, ScriptKey>
        declare chordAt: Func<number, Nullable<ScriptChord>>
        process() {
            const sample = this.samples.kick
            expect(sample.sampleRate).toBe(48000)
            expect(sample.frames.length).toBe(1)
            expect(sample.frames[0].buffer).toBe(memory.buffer)
            expect(this.sidechains.room[0][0]).toBe(2)
            expect(this.keyAt(3).root).toBe(3)
            expect(this.chordAt(3)).toBeNull()
            samples.push(sample.frames[0][0])
            sample.sampleRate = 0
            sample.frames = []
        }
    }
    vi.stubGlobal("openDAW", {werkstattProcessors: {[UUID.toString(uuid)]: {
        update: 1, create: Processor, params: [], samples: [{label: "kick", index: 0}],
        sidechains: [{label: "room", index: 0}]
    }}})
    const api = new ScriptBridges(memory, engine, 48000).imports()
    const handle = api.host_script_create(0, 1, 0)
    if (typeof handle !== "number") {throw new Error("Missing script handle")}
    const render = () => expect(api.host_script_audio(handle, 512, 1024, 1536, 2048, 0, 128, 0, 0, 1, 120, 0)).toBe(0)
    api.host_script_sample(handle, 0, 0, 1)
    render()
    render()
    state.scratch = 256
    state.grow = true
    render()
    api.host_script_sample(handle, 0, 1, 1)
    render()
    expect(samples).toEqual([1, 1, 1, 2])
})
