import {readFileSync} from "node:fs"
import {resolve} from "node:path"
import {RenderQuantum} from "@opendaw/lib-dsp"
import {EngineExports} from "../../src/engine-exports"

const binary = new WebAssembly.Module(readFileSync(process.env.JACKDAW_TEST_ENGINE ??
    resolve(__dirname, "../../dist/wasm/engine.wasm")))

type Meters = Pick<EngineExports, "init" | "analysis_ptr" | "master_process" | "master_read">
const hasMeters = (exports: WebAssembly.Exports): exports is WebAssembly.Exports & Meters =>
    ["init", "analysis_ptr", "master_process", "master_read"].every(name => typeof exports[name] === "function")

export class LoudnessMeter {
    readonly #engine: Meters
    readonly #memory: WebAssembly.Memory

    constructor(rate: number) {
        this.#memory = new WebAssembly.Memory({initial: 256})
        const {exports} = new WebAssembly.Instance(binary, {env: {
            memory: this.#memory, __indirect_function_table: new WebAssembly.Table({initial: 512, element: "anyfunc"}),
            host_perf_now: () => performance.now() * 1000
        }})
        if (!hasMeters(exports)) {throw new Error("Rebuild the engine with master meter exports")}
        this.#engine = exports
        exports.init(rate)
    }

    process(left: Float32Array, right: Float32Array): void {
        const block = new Float32Array(this.#memory.buffer, this.#engine.analysis_ptr() >>> 0, 2 * RenderQuantum)
        block.fill(0)
        block.set(left)
        block.set(right, RenderQuantum)
        this.#engine.master_process(32)
    }

    fill(out: Float32Array): void {
        const offset = this.#engine.master_read(32) >>> 0
        out.set(new Float32Array(this.#memory.buffer, offset, 5))
    }

    reset(): void {this.#engine.master_read(64)}
}
