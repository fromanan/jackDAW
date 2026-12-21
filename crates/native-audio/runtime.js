import {instantiateWasmEngine, createWclapBridges} from "../../packages/studio/core-wasm/src/boot"
import {COMPOSITES, EFFECT_COMPOSITES} from "../../packages/studio/core-wasm/src/engine-modules"
import {decodeUtf8} from "../../packages/studio/core-wasm/src/utf8"
import {UUID} from "@opendaw/lib-std"

globalThis.self = globalThis
globalThis.console = {log() {}, info() {}, warn() {}, error() {}, debug() {}, assert() {}}
WebAssembly.compile = async bytes => new WebAssembly.Module(bytes)
WebAssembly.instantiate = async (module, imports) => new WebAssembly.Instance(module, imports)
const memory = new WebAssembly.Memory({initial: 256, maximum: 8192})
const bundles = new Map()
const samples = new Map()
const statuses = new Map()
const result = new Float32Array(262)
let engine, scripts, failure, applied = 0, pending = 0, loaded = 0
const noop = () => {}
const client = {
    fetchWclapBundle: async url => {
        if (!bundles.has(url)) {throw Error("Missing WebCLAP bundle")}
        return bundles.get(url)
    },
    wclapStatus(uuid, status) {
        statuses.set(uuid, status.state)
        if (status.state === "failed") {failure = status.message}
    },
    deviceMessage(uuid, message) {failure = String(message)},
    wclapSend: noop, wclapState: noop, wclapParams: noop, wclapParam: noop, wclapHovered: noop,
    wclapResizeGui: noop, wclapShowGui: noop, wclapHideGui: noop, wclapRequestSave: noop
}
function boot(header, bytes) {
    globalThis.sampleRate = globalThis.nativeRate
    let offset = 0
    const modules = header.modules.map(({length}) => {
        const start = offset
        offset += length
        return new WebAssembly.Module(bytes.subarray(start, offset))
    })
    const bridges = createWclapBridges(memory, sampleRate, client, promise => {
        pending++
        promise.then(() => pending--, error => {failure = String(error); pending--})
    })
    const instance = instantiateWasmEngine({engineModule: modules[0], deviceModules: modules.slice(1),
        deviceBoxTypes: header.modules.slice(1).map(entry => entry.name),
        composites: COMPOSITES, effectComposites: EFFECT_COMPOSITES}, memory, sampleRate, client, bridges)
    engine = instance.engine
    scripts = instance.scriptBridges
}
function drain() {
    for (;;) {
        const address = engine.input_reserve(16)
        const handle = engine.sample_take_request(address)
        if (handle < 0) {break}
        const uuid = UUID.toString(new Uint8Array(memory.buffer, address, 16))
        const asset = samples.get(uuid)
        if (!asset) {throw Error("Missing project sample " + uuid)}
        const {frames, channels, rate, bytes} = asset
        const ptr = engine.sample_allocate(handle, bytes.byteLength)
        if (!ptr) {throw Error("Sample allocation failed")}
        new Uint8Array(memory.buffer, ptr, bytes.length).set(bytes)
        engine.sample_set_ready(handle, frames, channels, rate)
        loaded++
    }
}
function apply(packet) {
    const size = new DataView(packet).getUint32(0, true)
    const header = JSON.parse(decodeUtf8(new Uint8Array(packet, 4, size)))
    const bytes = new Uint8Array(packet, 4 + size)
    if (!engine) {
        if (header.type !== "boot") {throw Error("Missing runtime")}
        boot(header, bytes)
        return
    }
    switch (header.type) {
        case "sample": {
            const {uuid, frames, channels, rate} = header
            if (!Number.isInteger(frames) || frames < 1 || !Number.isInteger(channels) || channels < 1 ||
                channels > 32 || !Number.isFinite(rate) || rate < 8000 || rate > 384000 ||
                bytes.length !== frames * channels * 4) {throw Error("Invalid sample")}
            samples.set(uuid, {frames, channels, rate, bytes})
            break
        }
        case "bundle": {
            let offset = 0
            const files = header.files.map(({path, length}) => {
                if (!Number.isSafeInteger(length) || length < 0) {throw Error("Invalid file")}
                const start = offset
                offset += length
                return {path, bytes: bytes.subarray(start, offset)}
            })
            if (offset !== bytes.length) {throw Error("Incomplete bundle")}
            bundles.set(header.url, {files})
            break
        }
        case "script": new Function(decodeUtf8(bytes))(); break
        case "snapshot":
        case "edit": {
            if ((applied === 0) !== (header.type === "snapshot")) {throw Error("Invalid graph sequence")}
            const ptr = engine.input_reserve(bytes.length)
            new Uint8Array(memory.buffer, ptr, bytes.length).set(bytes)
            if (engine.apply_updates(bytes.length) !== 0 || (applied === 0 && engine.bind() !== 0)) {
                throw Error("Rejected native transaction")
            }
            applied++
            drain()
            break
        }
        default: throw Error("Unexpected native packet")
    }
}
function render(action, position) {
    if (failure) {throw Error(failure)}
    if (action === 0) {engine.stop()}
    if (action === 1) {engine.set_position(position); engine.play()}
    if (action === 2) {engine.pause()}
    if (action === 3) {engine.set_position(position)}
    engine.render()
    scripts.afterRender()
    const state = new DataView(memory.buffer, engine.engine_state_ptr(), 17)
    result.set(new Float32Array(memory.buffer, engine.output_ptr(), 256))
    result[256] = state.getFloat32(0)
    result[257] = state.getFloat32(4)
    result[258] = state.getUint8(16)
    result[259] = pending
    result[260] = loaded
    result[261] = applied
    return result
}
globalThis.nativeDSP = (packet, position) => {
    if (typeof packet === "number") {return render(packet, position)}
    apply(packet)
}
