// @vitest-environment node
import {expect, it} from "vitest"
import {SamplePageFile} from "./SamplePageFile"

it("reads a final stereo PCM16 page without reading the whole file", async () => {
    const frames = SamplePageFile.Frames
    const data = new DataView(new ArrayBuffer(44 + (frames + 1) * 4))
    data.setUint32(0, 0x52494646)
    data.setUint32(4, data.byteLength - 8, true)
    data.setUint32(8, 0x57415645)
    data.setUint32(12, 0x666d7420)
    data.setUint32(16, 16, true)
    data.setUint16(20, 1, true)
    data.setUint16(22, 2, true)
    data.setUint32(24, 48000, true)
    data.setUint16(32, 4, true)
    data.setUint16(34, 16, true)
    data.setUint32(36, 0x64617461)
    data.setUint32(40, data.byteLength - 44, true)
    data.setInt16(data.byteLength - 4, -32768, true)
    data.setInt16(data.byteLength - 2, 16384, true)
    const blob = new Blob([data.buffer])
    const file = (await SamplePageFile.parse(blob)).unwrap("stereo")
    const {samples} = await file.page(1)
    expect([samples[0], samples[frames], samples[1]]).toEqual([-1, 0.5, 0])
    await expect(file.page(2)).rejects.toThrow(RangeError)
    expect((await SamplePageFile.parse(blob.slice(0, -1))).isEmpty()).toBe(true)
})
