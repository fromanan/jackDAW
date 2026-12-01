import {decode, encode, ExtData} from "@msgpack/msgpack"
import {ArrayField, Box, BoxGraph, ByteArrayField, Field, ObjectField} from "@opendaw/lib-box"
import {isDefined, isNull, isRecord, JSONValue, Option, Predicate, Predicates, UUID} from "@opendaw/lib-std"
import {BoxIO} from "@opendaw/studio-boxes"

export namespace ProjectMessagePack {
    export const Magic = 0x4F444D50
    const Version = 1
    const NegativeZero = 1
    const Utf16 = 2

    const encodeField = (field: Field, includeField: Predicate<Field>): unknown => {
        if (field.deprecated || !includeField(field)) {return undefined}
        if (field instanceof ObjectField) {return encodeFields(field.fields(), includeField)}
        if (field instanceof ArrayField) {
            return field.fields().map(element => encodeField(element, Predicates.alwaysTrue) ?? null)
        }
        if (field instanceof ByteArrayField) {return Uint8Array.from(field.getValue())}
        const value = field.toJSON()
        if (Object.is(value, -0)) {return new ExtData(NegativeZero, new Uint8Array(0))}
        if (typeof value === "string" && !value.isWellFormed()) {
            const bytes = new Uint8Array(value.length * 2)
            const view = new DataView(bytes.buffer)
            for (let index = 0; index < value.length; index++) {view.setUint16(index * 2, value.charCodeAt(index))}
            return new ExtData(Utf16, bytes)
        }
        return value
    }

    const encodeFields = (fields: ReadonlyArray<Field>, includeField: Predicate<Field>): Record<string, unknown> => {
        const result: Record<string, unknown> = {}
        for (const field of fields) {
            const value = encodeField(field, includeField)
            if (isDefined(value)) {result[field.fieldKey] = value}
        }
        return result
    }

    export const write = (graph: BoxGraph, includeBox: Predicate<Box> = Predicates.alwaysTrue,
                          includeField: Predicate<Field> = Predicates.alwaysTrue): ArrayBuffer => {
        const types = new Map<string, number>()
        const boxes = graph.boxes().filter(includeBox).sort((left, right) => left.creationIndex - right.creationIndex)
            .map(box => {
                const type = types.get(box.name) ?? types.size
                types.set(box.name, type)
                return [type, box.address.uuid, encodeFields(box.fields(), includeField)]
            })
        const payload = encode([Version, Array.from(types.keys()), boxes])
        const bytes = new Uint8Array(4 + payload.length)
        new DataView(bytes.buffer).setUint32(0, Magic)
        bytes.set(payload, 4)
        return bytes.buffer
    }

    const decodeValue = (value: unknown): JSONValue => {
        if (isNull(value) || typeof value === "boolean" || typeof value === "number" || typeof value === "string") {
            return value
        }
        if (value instanceof Uint8Array) {
            return Array.from(new Int8Array(value.buffer, value.byteOffset, value.byteLength))
        }
        if (value instanceof ExtData) {
            const {type, data} = value
            if (type === NegativeZero && data instanceof Uint8Array && data.length === 0) {return -0}
            if (type === Utf16 && data instanceof Uint8Array && data.length % 2 === 0) {
                const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
                return Array.from({length: data.length / 2}, (_, index) =>
                    String.fromCharCode(view.getUint16(index * 2))).join("")
            }
            throw new Error("Unknown project MessagePack extension")
        }
        if (Array.isArray(value)) {return value.map(decodeValue)}
        if (isRecord(value)) {
            return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decodeValue(item)]))
        }
        throw new Error("Invalid project MessagePack field")
    }

    export const read = (buffer: ArrayBufferLike): BoxGraph<BoxIO.TypeMap> => {
        const data = decode(new Uint8Array(buffer, 4))
        if (!Array.isArray(data) || data.length !== 3 || data[0] !== Version) {
            throw new Error("Unsupported openDAW MessagePack project version")
        }
        const [, types, boxes] = data
        if (!Array.isArray(types) || !types.every(type => typeof type === "string") || !Array.isArray(boxes)) {
            throw new Error("Invalid openDAW MessagePack project")
        }
        const seen = new Set<string>()
        const entries = boxes.map(box => {
            if (!Array.isArray(box) || box.length !== 3) {throw new Error("Invalid MessagePack project box")}
            const [index, id, fields] = box
            const name = types[index]
            if (!Number.isInteger(index) || typeof name !== "string" || !(id instanceof Uint8Array)
                || id.length !== 16 || !isRecord(fields)) {throw new Error("Invalid MessagePack project box")}
            const uuid = UUID.toString(UUID.validateBytes(id.slice()))
            if (seen.has(uuid)) {throw new Error("Duplicate MessagePack project box")}
            seen.add(uuid)
            return [uuid, {name, fields: decodeValue(fields)}] as const
        })
        const graph = new BoxGraph<BoxIO.TypeMap>(Option.wrap(BoxIO.create))
        graph.fromJSON(Object.fromEntries(entries), false, true)
        return graph
    }
}
