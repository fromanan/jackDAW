import {afterEach, describe, expect, it, vi} from "vitest"
import {AudioContexts} from "./AudioContexts"

describe("AudioContexts.resume", () => {
    afterEach(() => vi.unstubAllGlobals())
    it("attempts to resume externally interrupted audio", async () => {
        const resume = vi.fn(async () => {})
        class InterruptedAudioContext {
            state = "interrupted"
            async resume(): Promise<void> {
                await resume()
                this.state = "running"
            }
        }
        vi.stubGlobal("AudioContext", InterruptedAudioContext)
        await expect(AudioContexts.resume(new AudioContext())).resolves.toBe(true)
        expect(resume).toHaveBeenCalledOnce()
    })
    it("returns false without trying to resume an already closed context", async () => {
        const resume = vi.fn()
        class ClosedAudioContext {
            readonly state = "closed"
            readonly resume = resume
        }
        vi.stubGlobal("AudioContext", ClosedAudioContext)
        await expect(AudioContexts.resume(new AudioContext())).resolves.toBe(false)
        expect(resume).not.toHaveBeenCalled()
    })
})
