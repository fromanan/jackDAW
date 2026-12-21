import {expect, it} from "vitest"
import {AutomationPreview} from "./AutomationPreview"

it("preserves fractional positions and vertical jumps without stroking the fill boundary", () => {
    const path = AutomationPreview.path()
    path.moveTo(1.25, 32)
    path.lineTo(9.375, 32)
    path.lineTo(9.375, 4)
    expect(path.fill(48)).toBe("M1.25 32L9.38 32L9.38 4V48H1.25Z")
    expect(path.stroke()).toBe("M1.25 32L9.38 32L9.38 4")
})
