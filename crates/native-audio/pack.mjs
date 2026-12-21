import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from "node:fs"
import {join} from "node:path"
import {DEVICES, COMPOSITES, EFFECT_COMPOSITES} from "../../packages/studio/core-wasm/dist/engine-modules.js"
import {parseDylink, registerComposite, registerEffectComposite} from "../../packages/studio/core-wasm/dist/device-linker.js"

const target = process.argv[2]
if (!target) {throw new Error("Expected output directory for native modules")}
const dist = new URL("../../packages/studio/core-wasm/dist/", import.meta.url)
mkdirSync(target, {recursive: true})
const engine = new URL("wasm/engine.wasm", dist)
copyFileSync(engine, join(target, "engine.wasm"))
const exports = new Set(WebAssembly.Module.exports(new WebAssembly.Module(readFileSync(engine))).map(entry => entry.name))
const devices = DEVICES.map(({url, boxType}) => {
    const source = new URL(url.slice(1), dist)
    const module = new WebAssembly.Module(readFileSync(source))
    const supported = WebAssembly.Module.imports(module).every(entry =>
        entry.kind !== "function" || exports.has(entry.name))
    if (supported) {copyFileSync(source, join(target, boxType + ".wasm"))}
    return {boxType, supported, ...parseDylink(module)}
})
const composites = []
const memory = new WebAssembly.Memory({initial: 1})
const record = (name, spec, register) => register({
    input_reserve: () => 0,
    [name]: (...args) => composites.push({name, boxType: spec.boxType, args})
}, memory, spec)
for (const spec of COMPOSITES) {record("composite_register", spec, registerComposite)}
for (const spec of EFFECT_COMPOSITES) {record("effect_composite_register", spec, registerEffectComposite)}
writeFileSync(join(target, "manifest.json"), JSON.stringify({devices, composites}))
console.log("Devices excluded from the standalone Wasmtime benchmark", devices.filter(device => !device.supported).map(device => device.boxType))
const binaries = [{name: "engine", bytes: readFileSync(engine)}, ...DEVICES.map(({boxType, url}) =>
    ({name: boxType, bytes: readFileSync(new URL(url.slice(1), dist))}))]
const header = Buffer.from(JSON.stringify({type: "boot", modules: binaries.map(({name, bytes}) => ({name, length: bytes.length}))}))
const prefix = Buffer.alloc(4)
prefix.writeUInt32LE(header.length)
writeFileSync(join(target, "runtime.bin"), Buffer.concat([prefix, header, ...binaries.map(entry => entry.bytes)]))
const {build} = await import("esbuild")
const {fileURLToPath} = await import("node:url")
await build({entryPoints: [fileURLToPath(new URL("runtime.js", import.meta.url))], bundle: true,
    platform: "browser", format: "iife", outfile: join(target, "runtime.js")})
