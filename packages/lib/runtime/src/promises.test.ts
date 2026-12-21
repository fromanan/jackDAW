import {describe, expect, it} from "vitest"
import {RuntimeNotifier} from "@opendaw/lib-std"
import {Promises} from "./promises"

// #574: without a notifier nobody can cancel, so a failing attempt must not be retried forever
describe("Promises.approvedRetry without a RuntimeNotifier", () => {
    it("makes one attempt and rethrows its error", async () => {
        expect(RuntimeNotifier.installed).toBe(false)
        let attempts = 0
        const failure = new Error("upload failed")
        const retried = Promises.approvedRetry(async () => {
            attempts++
            throw failure
        }, () => ({message: "Retry?"}))
        await expect(retried).rejects.toBe(failure)
        expect(attempts).toBe(1)
    })
})

describe("Promises concurrency", () => {
    it("releases a slot after immediate and queued synchronous failures", async () => {
        const queue = new Promises.Limit<number>()
        const fail = (): Promise<number> => {throw new Error("failed")}
        await expect(queue.add(fail)).rejects.toThrow("failed")
        const first = Promise.withResolvers<number>()
        const running = queue.add(() => first.promise)
        const failed = queue.add(fail)
        const last = queue.add(async () => 3)
        first.resolve(1)
        await expect(running).resolves.toBe(1)
        await expect(failed).rejects.toThrow("failed")
        await expect(last).resolves.toBe(3)
    })

    it.each([0, -1, NaN, 0.5])("rejects invalid concurrency %s", async limit => {
        expect(() => new Promises.Limit(limit)).toThrow()
        await expect(Promises.allWithLimit([async () => 1], limit)).rejects.toThrow()
        await expect(Promises.allSettledWithLimit([async () => 1], limit)).rejects.toThrow()
    })
})
