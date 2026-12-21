import {describe, expect, it, vi} from "vitest"
import {AssetQueue} from "./AssetQueue"

describe("asset scheduling", () => {
    it("reserves a preview slot and promotes shared work", async () => {
        const queue = new AssetQueue(2)
        const signal = new AbortController().signal
        const slow = Promise.withResolvers<void>()
        const run = vi.fn(async () => {})
        const first = queue.enqueue("large", 1, signal, () => slow.promise)
        const waiting = queue.enqueue("next", 1, signal, run)
        expect(queue.stats.queued).toBe(1)
        await queue.enqueue("next", 0, signal, run)
        expect(run).toHaveBeenCalledTimes(1)
        expect(queue.stats.shared).toBe(1)
        slow.resolve()
        await Promise.all([first, waiting])
        expect(queue.stats.active).toBe(0)
    })

    it("cancels a queued job without interrupting a shared load", async () => {
        const queue = new AssetQueue(1)
        const keep = new AbortController()
        const cancel = new AbortController()
        const slow = Promise.withResolvers<void>()
        const running = queue.enqueue("shared", 0, keep.signal, () => slow.promise)
        const duplicate = queue.enqueue("shared", 0, cancel.signal, async () => {})
        const run = vi.fn(async () => {})
        const pending = queue.enqueue("pending", 1, cancel.signal, run)
        cancel.abort()
        await expect(duplicate).rejects.toMatchObject({name: "AbortError"})
        await expect(pending).rejects.toMatchObject({name: "AbortError"})
        slow.resolve()
        await running
        expect(run).not.toHaveBeenCalled()
        expect(queue.stats.queued).toBe(0)
    })

    it("releases slots after failure and accepts retries", async () => {
        const queue = new AssetQueue(1)
        const signal = new AbortController().signal
        await expect(queue.enqueue("retry", 0, signal, async () => {throw new Error("offline")})).rejects.toThrow("offline")
        await queue.enqueue("retry", 0, signal, async () => {})
        expect(queue.stats).toMatchObject({failed: 1, completed: 1, active: 0})
    })
})
