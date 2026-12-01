import {Field, FieldKey, Fields} from "./field"
import {assert, ByteArrayInput, ByteArrayOutput, DataInput, DataOutput, isDefined, isUndefined, Predicate, tryCatch} from "@opendaw/lib-std"
import {ObjectField} from "./object"

export namespace Serializer {
    // WASM CONTRACT: this FLDS magic and the writeFields layout (magic + count, then per field
    // key + byte-length + payload) are parsed and checksummed byte-for-byte by Rust (crates/boxgraph).
    const MAGIC_HEADER = 0x464c4453
    const includes = (field: Field, include: Predicate<Field>): boolean => !field.deprecated
        && (field instanceof ObjectField ? field.fields().some(child => includes(child, include)) : include(field))

    export const writeFields = <FIELDS extends Fields>(output: DataOutput, fields: FIELDS, include?: Predicate<Field>) => {
        const entries = Object.entries(fields).filter(([, field]) =>
            isDefined(include) ? includes(field, include) : !field.deprecated)
        output.writeInt(MAGIC_HEADER)
        output.writeShort(entries.length)
        entries.forEach(([key, field]) => {
            const bytes = ByteArrayOutput.create()
            if (field instanceof ObjectField) {field.write(bytes, include)}
            else {field.write(bytes)}
            const buffer = new Int8Array(bytes.toArrayBuffer())
            output.writeShort(Number(key))
            output.writeInt(buffer.length)
            output.writeBytes(buffer)
        })
    }

    export const readFields = <FIELDS extends Fields>(input: DataInput, fields: FIELDS) => {
        assert(input.readInt() === MAGIC_HEADER, "Serializer header is corrupt")
        const numFields = input.readShort()
        for (let i = 0; i < numFields; i++) {
            const key: FieldKey = input.readShort()
            const byteLength = input.readInt()
            const bytes = new Int8Array(byteLength)
            input.readBytes(bytes)
            if (isUndefined(fields[key])) {continue}
            const {status, error} = tryCatch(() => fields[key]?.read(new ByteArrayInput(bytes.buffer)))
            if (status === "failure") {
                console.warn(fields, error)
            }
        }
    }
}
