import {afterEach, expect, it, vi} from "vitest"

vi.mock("@opendaw/studio-core", () => ({Workers: {}}))

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

it("keeps one messenger and drains writes before switching workers", async () => {
    const {DevWorker} = await import("./DevWorker")
    const {Workers} = await import("@opendaw/studio-core")
    vi.useFakeTimers()
    const workers: Array<FakeWorker> = []
    class FakeWorker {
        terminate = vi.fn()
        postMessage = vi.fn()
        onmessage = vi.fn()
        onerror = vi.fn()

        constructor() {workers.push(this)}
    }
    vi.stubGlobal("window", globalThis)
    vi.stubGlobal("location", {href: "http://localhost/"})
    vi.stubGlobal("Worker", FakeWorker)
    const ready = {data: {channel: "initialize", message: "ready"}}
    const installed = DevWorker.install("/worker.js")
    workers[0].onmessage(ready)
    await installed
    const channel = Workers.messenger.unwrap("worker").channel("opfs")
    const result = vi.fn()
    channel.subscribe(result)
    channel.send({type: "send", returnId: 0})
    const reload = DevWorker.reload()
    workers[1].onmessage(ready)
    await vi.advanceTimersByTimeAsync(100)
    expect(workers[0].terminate).not.toHaveBeenCalled()
    workers[0].onmessage({data: {__id__: "42", channel: "opfs", message: {type: "resolve", returnId: 0}}})
    await vi.advanceTimersByTimeAsync(100)
    await reload
    expect(result).toHaveBeenCalledOnce()
    expect(workers[0].terminate).toHaveBeenCalledOnce()
    channel.send({type: "send", returnId: 1})
    expect(workers[1].postMessage).toHaveBeenCalledOnce()
    const broken = DevWorker.reload()
    const failed = expect(broken).rejects.toThrow("timed out")
    await vi.advanceTimersByTimeAsync(15001)
    await failed
    expect(workers[2].terminate).toHaveBeenCalledOnce()
    expect(workers[1].terminate).not.toHaveBeenCalled()
    const stalled = DevWorker.reload()
    const timedOut = expect(stalled).rejects.toThrow("drain timed out")
    workers[3].onmessage(ready)
    workers[1].onmessage({data: {channel: "opfs", message: {type: "resolve", returnId: 0}}})
    await vi.advanceTimersByTimeAsync(15100)
    await timedOut
    expect(workers[3].terminate).toHaveBeenCalledOnce()
    expect(workers[1].terminate).not.toHaveBeenCalled()
    workers[1].onmessage({data: {channel: "opfs", message: {type: "resolve", returnId: 1}}})
    for (let index = 4; index < 54; index++) {
        const swap = DevWorker.reload()
        workers[index].onmessage(ready)
        await swap
        expect(workers[index - 1].terminate).toHaveBeenCalledOnce()
    }
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    channel.send({type: "send", returnId: 2})
    workers[53].onerror({message: "Outdated worker", preventDefault: vi.fn()})
    expect(result).toHaveBeenLastCalledWith({type: "reject", returnId: 2, reject: expect.any(Error)})
    const calls = result.mock.calls.length
    workers[53].onmessage({data: {__id__: "42", channel: "opfs", message: {type: "resolve", returnId: 2}}})
    expect(result).toHaveBeenCalledTimes(calls)
    const recovery = DevWorker.reload()
    workers[54].onmessage(ready)
    await recovery
    expect(workers[54].postMessage).not.toHaveBeenCalled()
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
})
