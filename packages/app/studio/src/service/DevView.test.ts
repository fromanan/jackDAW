import {expect, it, vi} from "vitest"
import {DevView} from "./DevView"

it("defers through drags, composition and modal interactions without duplicate registration", () => {
    const listeners = new Map()
    const owner = {
        document: {querySelector: vi.fn(() => null), getSelection: () => null},
        addEventListener: vi.fn((type, listener) => listeners.set(type, listener))
    }
    DevView.install(owner)
    DevView.install(owner)
    expect(owner.addEventListener.mock.calls.length).toBe(listeners.size)
    listeners.get("pointerdown")({pointerId: 1})
    listeners.get("compositionstart")()
    listeners.get("pointercancel")({pointerId: 1})
    expect(DevView.idle(owner)).toBe(false)
    listeners.get("compositionend")()
    expect(DevView.idle(owner)).toBe(true)
    owner.document.querySelector.mockReturnValue({})
    expect(DevView.idle(owner)).toBe(false)
})
