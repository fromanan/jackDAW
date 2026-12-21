import {afterEach, describe, expect, it, vi} from "vitest"
import {UUID} from "@opendaw/lib-std"
import {SamplePlayback} from "./SamplePlayback"

const mocks = vi.hoisted(() => ({readAudio: vi.fn(), play: vi.fn(async () => {})}))
vi.mock("@opendaw/studio-core", () => ({SampleStorage: {get: () => mocks}}))
vi.mock("@/opendaw-api", () => ({OpenSampleAPI: {FileRoot: "https://example.invalid"}}))

class AudioStub {
    src = ""
    paused = true
    play = mocks.play
    pause(): void {}
    load(): void {}
    removeAttribute(): void {this.src = ""}
}

describe("sample preview", () => {
    afterEach(() => {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
        vi.clearAllMocks()
    })

    it("ignores an old read after switching and releases the current object URL", async () => {
        vi.stubGlobal("Audio", AudioStub)
        const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test")
        const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
        const first = Promise.withResolvers<Uint8Array>()
        mocks.readAudio.mockReturnValueOnce(first.promise).mockResolvedValueOnce(new Uint8Array([1, 2]))
        const playback = new SamplePlayback()
        playback.toggle(UUID.toString(UUID.generate()))
        playback.toggle(UUID.toString(UUID.generate()))
        await vi.waitFor(() => expect(mocks.play).toHaveBeenCalledTimes(1))
        first.resolve(new Uint8Array([3]))
        await first.promise
        await Promise.resolve()
        expect(create).toHaveBeenCalledTimes(1)
        expect(mocks.play).toHaveBeenCalledTimes(1)
        playback.eject()
        expect(revoke).toHaveBeenCalledWith("blob:test")
    })

    it("does not start a cancelled read", async () => {
        vi.stubGlobal("Audio", AudioStub)
        const request = Promise.withResolvers<Uint8Array>()
        mocks.readAudio.mockReturnValueOnce(request.promise)
        const playback = new SamplePlayback()
        const uuid = UUID.toString(UUID.generate())
        playback.toggle(uuid)
        playback.toggle(uuid)
        request.resolve(new Uint8Array([1]))
        await request.promise
        await Promise.resolve()
        expect(mocks.play).not.toHaveBeenCalled()
    })
})
