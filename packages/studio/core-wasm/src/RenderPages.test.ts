import {expect, it} from "vitest"
import {RenderPages} from "./RenderPages"

it.each([0, 1, 16383, 16384, 16385, 33001])("trims a multichannel stream at frame %i", length => {
    const pages = new RenderPages(4)
    const block = Array.from({length: 4}, () => new Float32Array(128))
    let position = 0
    for (let index = 0; index < 260; index++) {
        const channels = index === 0 ? block.map(channel => channel.subarray(37)) : block
        channels.forEach((samples, channel) => {
            for (let frame = 0; frame < samples.length; frame++) {samples[frame] = channel * 50000 + position + frame}
        })
        pages.append(channels)
        position += channels[0].length
    }
    expect(pages.length).toBe(position)
    const output = pages.finish(length)
    expect(pages.length).toBe(0)
    expect(output).toHaveLength(4)
    output.forEach((samples, channel) => {
        expect(samples.length).toBe(length)
        expect(samples.every((sample, frame) => sample === channel * 50000 + frame)).toBe(true)
    })
})
