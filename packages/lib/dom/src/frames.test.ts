// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest"
import {AnimationFrame} from "./frames"

describe("AnimationFrame", () => {
    afterEach(() => {
        AnimationFrame.terminate()
        vi.restoreAllMocks()
    })

    it("does not replay queued callbacks after a frame throws", () => {
        const callbacks = new Array<FrameRequestCallback>()
        vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => callbacks.push(callback))
        const failed = vi.fn(() => {throw new Error("frame failed")})
        const next = vi.fn()
        AnimationFrame.once(failed)
        AnimationFrame.start(window)
        expect(() => callbacks[0](100)).toThrow("frame failed")
        AnimationFrame.once(next)
        callbacks[1](120)
        expect(failed).toHaveBeenCalledOnce()
        expect(next).toHaveBeenCalledOnce()
    })
})
