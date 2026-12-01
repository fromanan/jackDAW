import {describe, expect, it} from "vitest"
import {MicrophoneMidiInput} from "./MicrophoneMidiInput"

describe("MicrophoneMidiInput", () => {
    it.each([44100, 48000, 96000])("detects a low sung fundamental at %i Hz", sampleRate => {
        const samples = new Float32Array(2 ** Math.ceil(Math.log2(sampleRate * 0.04)))
        for (let index = 0; index < samples.length; index++) {
            const angle = 2 * Math.PI * 82.4069 * index / sampleRate
            samples[index] = 0.08 * Math.sin(angle) + 0.2 * Math.sin(2 * angle)
        }
        expect(MicrophoneMidiInput.detectPitch(samples, sampleRate).unwrap("detected pitch")).toBeCloseTo(40, 1)
    })

    it("rejects silence, steady DC and broadband noise", () => {
        const samples = new Float32Array(2048)
        expect(MicrophoneMidiInput.detectPitch(samples, 48000).isEmpty()).toBe(true)
        samples.fill(0.05)
        expect(MicrophoneMidiInput.detectPitch(samples, 48000).isEmpty()).toBe(true)
        let state = 1
        for (let index = 0; index < samples.length; index++) {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0
            samples[index] = state / 0xffffffff - 0.5
        }
        expect(MicrophoneMidiInput.detectPitch(samples, 48000).isEmpty()).toBe(true)
    })
})
