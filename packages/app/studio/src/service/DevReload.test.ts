import {afterEach, expect, it, vi} from "vitest"
import {Option} from "@opendaw/lib-std"
import {DevReload} from "./DevReload"
import {DevUpdateProtocol} from "./DevUpdateProtocol"

const mocks = vi.hoisted(() => ({approve: vi.fn(), apply: vi.fn()}))
vi.mock("@opendaw/studio-core", () => ({}))
vi.mock("@/ui/components/dialogs", () => ({Dialogs: {approve: mocks.approve}}))
vi.mock("./DevHot", () => ({DevHot: {install: vi.fn(), apply: mocks.apply}}))
vi.mock("./DevScopedUpdates", () => ({DevScopedUpdates: {apply: vi.fn()}}))

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

it("settles shared changes, waits for playback and respects Keep editing without blocking hot updates", async () => {
    vi.useFakeTimers()
    const generation = crypto.randomUUID()
    const snapshot: DevUpdateProtocol.Snapshot = {generation, revision: 1, shared: 0, changed: [], refresh: [], hot: [["workers", 1]]}
    const transport = {playing: true}
    const stopped = {getValue: () => false}
    vi.stubGlobal("window", globalThis)
    vi.stubGlobal("document", {querySelector: () => ({content: generation + ":0"})})
    vi.stubGlobal("sessionStorage", {getItem: () => null})
    vi.stubGlobal("fetch", async () => ({ok: true, json: async () => snapshot}))
    mocks.approve.mockResolvedValue(false)
    DevReload.install({
        engine: {isPlaying: {getValue: () => transport.playing}, isRecording: stopped},
        screenRecorder: {recording: stopped}, sampleEditor: {hasUnsavedChanges: false},
        projectProfileService: {getValue: () => Option.None, subscribe: vi.fn()}, agentConnection: Option.None
    })
    await vi.advanceTimersByTimeAsync(3000)
    expect(mocks.apply).toHaveBeenCalledWith(snapshot.hot, 0)
    snapshot.shared = ++snapshot.revision
    await vi.advanceTimersByTimeAsync(4000)
    expect(mocks.approve).not.toHaveBeenCalled()
    transport.playing = false
    snapshot.shared = ++snapshot.revision
    snapshot.refresh.push({path: "packages/app/studio/src/service/StudioService.ts", reason: "service", revision: snapshot.shared})
    await vi.advanceTimersByTimeAsync(1500)
    expect(mocks.approve).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2500)
    expect(mocks.approve).toHaveBeenCalledOnce()
    expect(mocks.approve.mock.calls[0][0].details).toContain("packages/app/studio/src/service/StudioService.ts")
    expect(mocks.approve.mock.calls[0][0].details).toContain("subscriptions")
    snapshot.shared = ++snapshot.revision
    snapshot.hot = [["engine", ++snapshot.revision]]
    await vi.advanceTimersByTimeAsync(5000)
    expect(mocks.apply).toHaveBeenLastCalledWith(snapshot.hot, 0)
    expect(mocks.approve).toHaveBeenCalledOnce()
    DevReload.request()
    expect(mocks.approve).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    const reload = vi.fn()
    vi.stubGlobal("location", {reload})
    mocks.approve.mockImplementationOnce(async () => {
        transport.playing = true
        return true
    })
    DevReload.request()
    await vi.advanceTimersByTimeAsync(2000)
    expect(reload).not.toHaveBeenCalled()
})

it("explains restart and removal without listing changes already loaded in this tab", () => {
    const generation = crypto.randomUUID()
    const update = DevUpdateProtocol.Snapshot.parse({
        generation, revision: 3, shared: 3, changed: [],
        refresh: [
            {path: "old.ts", revision: 1, reason: "shared"},
            {path: "deleted.ts", revision: 2, reason: "removed"},
            {path: "boot.ts", revision: 3, reason: "startup"}
        ]
    })
    const message = DevUpdateProtocol.describe(update, generation, 1)
    expect(message).not.toContain("old.ts")
    expect(message).toContain("deleted.ts")
    expect(message).toContain("removed")
    expect(message).toContain("boot.ts")
    expect(DevUpdateProtocol.describe(update, crypto.randomUUID(), 7)).toContain("server restarted")
})
