// Feeds the wasm engine's queued MIDI-out records into the studio's UNCHANGED MIDISender SAB ring (the
// lock-free transport the TS engine uses: all MIDI data travels through the SharedArrayBuffer, the port
// only posts a `null` wake-up signal). The hot path is allocation-free per event: the 1/2/3-byte payload
// buffers are preallocated and reused, device-id strings are fetched once per device number and cached.
// Shared by the realtime worklet processor and the offline render worker.
import {int, isDefined, isNull, Nullable, Optional} from "@opendaw/lib-std"
import {MIDISender} from "../../core-processors/src/MIDISender"
import {EngineExports} from "./engine-exports"
import {decodeUtf8} from "./utf8"

const DEVICE_BYTES = 256
const RECORD_BYTES = 16 // WASM CONTRACT: [device u32 LE][status u8][data1 u8][data2 u8][length u8][timeMs f64 LE]

export class WasmMidiDrain {
    readonly #deviceIds = new Map<int, string>()
    readonly #scratch: ReadonlyArray<Uint8Array> = [new Uint8Array(1), new Uint8Array(2), new Uint8Array(3)]

    #view: Optional<DataView>
    #sender: Nullable<MIDISender> = null

    connect(port: MessagePort, sab: SharedArrayBuffer): void {
        this.#sender = new MIDISender(port, sab)
    }

    // quantumStartMs: the context time of the rendered quantum, the records carry their time relative to it
    drain(engine: EngineExports, memory: WebAssembly.Memory, quantumStartMs: number): boolean {
        const count = engine.midi_out_count()
        if (count === 0) {return false}
        // Keep cold device lookups in a separate tail of the same reservation.
        const bytes = count * RECORD_BYTES
        const pointer = engine.input_reserve(bytes + DEVICE_BYTES)
        const taken = engine.midi_out_take(pointer)
        const sender = this.#sender
        if (isNull(sender)) {return false}
        const buffer = memory.buffer
        if (this.#view?.buffer !== buffer) {this.#view = new DataView(buffer)}
        let view = this.#view
        for (let index = 0; index < taken; index++) {
            const offset = pointer + index * RECORD_BYTES
            const device = view.getUint32(offset, true)
            const length = Math.min(Math.max(view.getUint8(offset + 7), 1), 3)
            const timeMs = view.getFloat64(offset + 8, true)
            const data = this.#scratch[length - 1]
            data[0] = view.getUint8(offset + 4)
            if (length > 1) {data[1] = view.getUint8(offset + 5)}
            if (length > 2) {data[2] = view.getUint8(offset + 6)}
            const cached = this.#deviceIds.get(device)
            if (isDefined(cached)) {
                sender.send(cached, data, quantumStartMs + timeMs)
            } else {
                const id = this.#deviceId(engine, memory, device, pointer + bytes)
                if (view.buffer !== memory.buffer) {view = this.#view = new DataView(memory.buffer)}
                sender.send(id, data, quantumStartMs + timeMs)
            }
        }
        return taken > 0
    }

    #deviceId(engine: EngineExports, memory: WebAssembly.Memory, num: int, pointer: int): string {
        const length = engine.midi_out_device_id(num, pointer, DEVICE_BYTES)
        // Decoded WITHOUT TextDecoder (the AudioWorkletGlobalScope has none), once per device number.
        const id = length === 0 ? "" : decodeUtf8(new Uint8Array(memory.buffer, pointer, length))
        this.#deviceIds.set(num, id)
        return id
    }
}
