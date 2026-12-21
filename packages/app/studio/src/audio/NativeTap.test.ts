import {EmptyExec} from "@opendaw/lib-std"
import {describe, expect, it} from "vitest"
import {runInNewContext} from "node:vm"
import source from "./NativeTap.js?raw"

describe("native output worklet", () => {
    it("duplicates mono, preserves unread audio on overflow and stops on close", () => {
        const buffer = new SharedArrayBuffer(16 + 32 * 1024)
        const header = new Int32Array(buffer, 0, 4)
        const samples = new Float32Array(buffer, 16)
        const process = runInNewContext(source +
            "\nconst processor = new NativeTap({processorOptions: buffer})\nprocessor.process.bind(processor)",
            {AudioWorkletProcessor: class {}, buffer, registerProcessor: EmptyExec})
        const mono = new Float32Array(128).fill(0.25)
        expect(process([[mono]])).toBe(true)
        expect(samples[0]).toBe(0.25)
        expect(samples[255]).toBe(0.25)
        for (let index = 1; index < 32; index++) {process([[]])}
        process([[]])
        expect([...header]).toEqual([32, 0, 1, 0])
        expect(samples[0]).toBe(0.25)
        Atomics.store(header, 1, 1)
        process([[]])
        expect(samples[0]).toBe(0)
        Atomics.store(header, 3, 1)
        expect(process([[]])).toBe(false)
    })
})
