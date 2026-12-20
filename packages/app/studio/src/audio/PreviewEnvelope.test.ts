import {expect, it, vi} from "vitest"
import {PreviewEnvelope} from "./PreviewEnvelope"

it.each([0.001, 0.006, 1, Infinity])("keeps preview fades inside a %s second slice", duration => {
    const gain = {setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn()}
    const edge = PreviewEnvelope.schedule(gain, 2, duration)
    expect(edge).toBe(Math.min(0.003, duration / 2))
    expect(gain.setValueAtTime).toHaveBeenNthCalledWith(1, 0, 2)
    expect(gain.linearRampToValueAtTime).toHaveBeenNthCalledWith(1, 1, 2 + edge)
    if (Number.isFinite(duration)) {
        expect(gain.setValueAtTime).toHaveBeenNthCalledWith(2, 1, 2 + (duration - edge))
        expect(gain.linearRampToValueAtTime).toHaveBeenNthCalledWith(2, 0, 2 + duration)
    } else {
        expect(gain.linearRampToValueAtTime).toHaveBeenCalledTimes(1)
    }
})
