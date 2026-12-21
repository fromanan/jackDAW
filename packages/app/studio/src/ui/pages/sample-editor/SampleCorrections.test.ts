import {Loopback} from "./Loopback"
import {expect, it} from "vitest"
import {Option} from "@opendaw/lib-std"
import {AudioData} from "@opendaw/lib-dsp"
import {SampleDocument} from "./SampleDocument"
import {SampleEdits} from "./SampleEdits"

it("aligns both edges to crossings while keeping the selection ordered", () => {
    const audio = AudioData.create(48000, 8, 1)
    audio.frames[0].set([-1, -0.1, 0.1, 1, 1, 0.1, -0.1, -1])
    const sample = new SampleDocument(audio, "Edges", Option.None)
    sample.select(1, 7)
    SampleEdits.snap(sample)
    expect(sample.selection.getValue()).toEqual({from: 2, to: 6})
})

it("removes channel offsets in one undoable edit and preserves outside samples", () => {
    const audio = AudioData.create(48000, 4, 2)
    audio.frames[0].set([1, 0.5, 1, 1])
    audio.frames[1].fill(-0.5)
    const sample = new SampleDocument(audio, "Offset", Option.None)
    sample.select(1, 3)
    SampleEdits.removeOffset(sample)
    expect([...sample.audio.frames[0]]).toEqual([1, -0.25, 0.25, 1])
    expect([...sample.audio.frames[1]]).toEqual([-0.5, 0, 0, -0.5])
    sample.undo()
    expect([...sample.audio.frames[0]]).toEqual([1, 0.5, 1, 1])
    expect(sample.canUndo).toBe(false)
})

it("measures an inverted loopback click and rejects missing or reversed returns", () => {
    const audio = AudioData.create(48000, 4800, 2)
    audio.frames[0][100] = 1
    expect(Loopback.measure(audio, 0, 4800).isEmpty()).toBe(true)
    audio.frames[1][580] = -0.1
    expect(Loopback.measure(audio, 0, 4800).unwrap("loopback")).toBe(10)
    audio.frames[1][10] = 1
    expect(Loopback.measure(audio, 0, 4800).isEmpty()).toBe(true)
})
