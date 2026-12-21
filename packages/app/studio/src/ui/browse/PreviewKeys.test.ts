import {describe, expect, it} from "vitest"
import {DefaultObservableValue} from "@opendaw/lib-std"
import {PreviewKeys} from "./PreviewKeys"

describe("preview keyboard", () => {
    const empty = () => new DefaultObservableValue<ReadonlySet<number>>(new Set())

    it("selects a playable velocity across disjoint layers", () => {
        const layers = [{name: "soft", low: 10, high: 40}, {name: "hard", low: 90, high: 127}]
        expect(PreviewKeys.velocity(layers, 0)).toBe(10 / 127)
        expect(PreviewKeys.velocity(layers, 0.5)).toBe(40 / 127)
        expect(PreviewKeys.velocity(layers, 1)).toBe(1)
    })

    it("includes range endpoints and preserves gaps", () => {
        const keys = new Set<number>()
        PreviewKeys.addRange(keys, 48, 50)
        PreviewKeys.addRange(keys, 50, 51)
        PreviewKeys.addRange(keys, 60, 60)
        expect([...keys]).toEqual([48, 49, 50, 51, 60])
    })

    it("waits for every file and ignores a previous selection", async () => {
        const available = empty()
        const slow = Promise.withResolvers<void>()
        const old = PreviewKeys.publish(available, new Set([60]), [Promise.resolve(), slow.promise])
        await Promise.resolve()
        expect(available.getValue().size).toBe(0)
        available.setValue(new Set())
        await PreviewKeys.publish(available, new Set([72]), [Promise.resolve()])
        slow.resolve()
        expect(await old).toBe(false)
        expect([...available.getValue()]).toEqual([72])
    })

    it("keeps the keyboard disabled on failure", async () => {
        const available = empty()
        await expect(PreviewKeys.publish(available, new Set([60]), [Promise.reject(new Error("missing"))]))
            .rejects.toThrow("missing")
        expect(available.getValue().size).toBe(0)
    })
})
