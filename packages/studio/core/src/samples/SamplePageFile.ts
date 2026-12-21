import {isDefined, Option, UUID} from "@opendaw/lib-std"
import {AudioInfo} from "@opendaw/lib-dsp"
import {SamplePage} from "@opendaw/studio-adapters"
import {Promises} from "@opendaw/lib-runtime"

export class SamplePageFile {
    static readonly Frames = 16384
    static readonly Threshold = 4 * 1024 * 1024

    static async open(folder: string, uuid: UUID.Bytes): Promise<Option<SamplePageFile>> {
        if (!isDefined(globalThis.navigator?.storage?.getDirectory)) {return Option.None}
        const lookup = async (): Promise<Option<SamplePageFile>> => {
            const directories = [...folder.split("/"), UUID.toString(uuid)]
            const path = await directories.reduce(async (parent, name) => (await parent).getDirectoryHandle(name),
                navigator.storage.getDirectory())
            const file = await (await path.getFileHandle("audio.wav")).getFile()
            if (file.size < SamplePageFile.Threshold) {return Option.None}
            const commit = await Promises.tryCatch(path.getFileHandle("audio.wav.commit"))
            if (commit.status === "resolved") {return Option.None}
            if (!(commit.error instanceof DOMException && commit.error.name === "NotFoundError")) {throw commit.error}
            return SamplePageFile.parse(file)
        }
        const result = await Promises.tryCatch(lookup())
        if (result.status === "resolved") {return result.value}
        if (!(result.error instanceof DOMException && result.error.name === "NotFoundError")) {console.warn(result.error)}
        return Option.None
    }

    static async parse(file: Blob): Promise<Option<SamplePageFile>> {
        const header = new DataView(await file.slice(0, 65536).arrayBuffer())
        if (header.byteLength < 44 || header.getUint32(0) !== 0x52494646 || header.getUint32(8) !== 0x57415645) {return Option.None}
        const format = {bytes: 0, channels: 0, rate: 0}
        for (let offset = 12; offset + 8 <= header.byteLength;) {
            const tag = header.getUint32(offset)
            const length = header.getUint32(offset + 4, true)
            const start = offset + 8
            if (start + length > file.size) {return Option.None}
            if (tag === 0x666d7420 && length >= 16 && start + 16 <= header.byteLength) {
                const code = header.getUint16(start, true)
                const bits = header.getUint16(start + 14, true)
                if (!(code === 1 && bits === 16 || code === 3 && bits === 32)) {return Option.None}
                format.bytes = bits / 8
                format.channels = header.getUint16(start + 2, true)
                format.rate = header.getUint32(start + 4, true)
                if (format.channels < 1 || format.channels > 2 || format.rate === 0
                    || header.getUint16(start + 12, true) !== format.channels * format.bytes) {return Option.None}
            } else if (tag === 0x64617461) {
                const stride = format.bytes * format.channels
                if (stride === 0 || length === 0 || length % stride !== 0) {return Option.None}
                return Option.wrap(new SamplePageFile(file, start, format.bytes, {
                    sampleRate: format.rate, numberOfChannels: format.channels, numberOfFrames: length / stride
                }))
            }
            offset = start + length + length % 2
        }
        return Option.None
    }

    constructor(
        readonly file: Blob,
        readonly offset: number,
        readonly width: number,
        readonly info: AudioInfo
    ) {}

    async page(index: number): Promise<SamplePage> {
        const {numberOfFrames, numberOfChannels} = this.info
        const first = index * SamplePageFile.Frames
        if (!Number.isSafeInteger(index) || index < 0 || first >= numberOfFrames) {throw new RangeError("Invalid sample page")}
        const count = Math.min(SamplePageFile.Frames, numberOfFrames - first)
        const start = this.offset + first * this.width * numberOfChannels
        const size = count * this.width * numberOfChannels
        const data = new DataView(await this.file.slice(start, start + size).arrayBuffer())
        if (data.byteLength !== size) {throw new Error("Truncated sample page")}
        const samples = new Float32Array(SamplePageFile.Frames * numberOfChannels)
        for (let channel = 0; channel < numberOfChannels; channel++) {
            for (let frame = 0; frame < count; frame++) {
                const offset = (frame * numberOfChannels + channel) * this.width
                samples[channel * SamplePageFile.Frames + frame] = this.width === 2
                    ? data.getInt16(offset, true) / 32768 : data.getFloat32(offset, true)
            }
        }
        return {index, samples}
    }
}
