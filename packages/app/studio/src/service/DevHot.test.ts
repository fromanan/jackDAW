import {expect, it, vi} from "vitest"
import {Exec, Option} from "@opendaw/lib-std"

const mocks = vi.hoisted(() => ({
    prepareReload: vi.fn(), refresh: vi.fn(), update: vi.fn(), reload: vi.fn()
}))
vi.mock("@opendaw/studio-core-wasm", () => ({WasmEngine: {...mocks, isReady: () => true}}))
vi.mock("./DevFrontend", () => ({DevFrontend: mocks}))
vi.mock("./DevStyles", () => ({DevStyles: mocks}))
vi.mock("./DevWorker", () => ({DevWorker: mocks}))

it("updates styles during playback and rechecks the transport after compilation", async () => {
    const {DevHot} = await import("./DevHot")
    vi.stubGlobal("window", {setInterval: vi.fn()})
    const transport = {playing: true}
    const stopped = {getValue: () => false}
    const service = {
        engine: {isPlaying: {getValue: () => transport.playing}, isRecording: stopped, isCountingIn: stopped, transportLocked: stopped},
        screenRecorder: {recording: stopped}, projectProfileService: {getValue: () => Option.None},
        restartEngine: vi.fn(), sampleEditor: {hasUnsavedChanges: false}
    }
    const activate = vi.fn()
    const compiled = Promise.withResolvers<Exec>()
    mocks.prepareReload.mockReturnValueOnce(compiled.promise).mockResolvedValue(activate)
    DevHot.install(service)
    const poll = () => DevHot.apply([["engine", 2], ["engine", 3], ["/src/test.sass", 4]], 2)
    poll()
    expect(mocks.update).toHaveBeenCalledOnce()
    expect(mocks.prepareReload).not.toHaveBeenCalled()
    transport.playing = false
    poll()
    transport.playing = true
    compiled.resolve(activate)
    await new Promise(resolve => setTimeout(resolve, 1))
    expect(activate).not.toHaveBeenCalled()
    transport.playing = false
    poll()
    await vi.waitFor(() => expect(service.restartEngine).toHaveBeenCalledOnce())
    poll()
    expect(activate).toHaveBeenCalledOnce()
    expect(mocks.update).toHaveBeenCalledOnce()
    const stale = vi.fn()
    const pending = Promise.withResolvers<Exec>()
    mocks.prepareReload.mockReturnValueOnce(pending.promise)
    DevHot.apply([["engine/device_a.wasm", 5]], 0)
    DevHot.apply([["engine/device_b.wasm", 6]], 0)
    pending.resolve(stale)
    await vi.waitFor(() => expect(activate).toHaveBeenCalledTimes(2))
    expect(stale).not.toHaveBeenCalled()
    expect(mocks.prepareReload.mock.lastCall?.[1]).toEqual(new Set(["device_a.wasm", "device_b.wasm"]))
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const now = vi.spyOn(Date, "now").mockReturnValue(1000)
    mocks.refresh.mockRejectedValueOnce(new Error("Broken import"))
    DevHot.apply([["panels", 7]], 0)
    await vi.waitFor(() => expect(error).toHaveBeenCalledOnce())
    now.mockReturnValue(3000)
    DevHot.apply([["panels", 7]], 0)
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(2))
    now.mockRestore()
    error.mockRestore()
    vi.unstubAllGlobals()
})
