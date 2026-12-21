import {readFileSync} from "node:fs"
import {join} from "node:path"
import {describe, expect, it} from "vitest"
import {DeviceMigration, ProjectSkeleton} from "@opendaw/studio-adapters"
import {NativeProject} from "../src/NativeProject"
import {loadFullEngine} from "./helpers/load-full-engine"

describe("native graph transfer", () => {
    it("rebuilds the vapo project from one snapshot with no streamed audio", async () => {
        const file = readFileSync(join(__dirname, "fixtures/projects/vapo-chords.od"))
        const {boxGraph} = ProjectSkeleton.decode(Uint8Array.from(file).buffer)
        DeviceMigration.migrate(boxGraph)
        const messages: Array<ArrayBuffer> = []
        const source = NativeProject.observe(boxGraph, bytes => messages.push(bytes))
        source.terminate()
        expect(messages).toHaveLength(1)
        const {engine, memory} = await loadFullEngine()
        const bytes = new Uint8Array(messages[0])
        const ptr = engine.input_reserve(bytes.length)
        new Uint8Array(memory.buffer, ptr, bytes.length).set(bytes)
        expect(engine.apply_updates(bytes.length)).toBe(0)
        expect(engine.bind()).toBe(0)
        engine.play()
        for (let index = 0; index < 64; index++) {engine.render()}
        expect(new Float32Array(memory.buffer, engine.output_ptr(), 256).some(sample => Math.abs(sample) > 1e-7)).toBe(true)
        expect(messages).toHaveLength(1)
    })
})
