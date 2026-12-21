import {expect, it} from "vitest"
import {network} from "./network"

it("bounds read-ahead and forwards cancellation to the source", async () => {
    const cancelled = Promise.withResolvers<unknown>()
    const state = {reads: 0}
    const source = new ReadableStream<Uint8Array>({
        pull(controller) {
            controller.enqueue(Uint8Array.of(++state.reads))
            if (state.reads === 100) {controller.close()}
        },
        cancel: reason => cancelled.resolve(reason)
    })
    const response = network.progress(() => {})(new Response(source, {headers: {"Content-Length": "100"}}))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(state.reads).toBeLessThan(100)
    await response.body?.cancel("stop")
    await expect(cancelled.promise).resolves.toBe("stop")
})

it("preserves bytes and bounds progress for decoded data larger than the declared size", async () => {
    const updates: Array<number> = []
    const response = network.progress(value => updates.push(value))(
        new Response("abc", {status: 206, headers: {"Content-Length": "2"}}))
    expect(await response.text()).toBe("abc")
    expect(response.status).toBe(206)
    expect(updates).toEqual([1])
})
