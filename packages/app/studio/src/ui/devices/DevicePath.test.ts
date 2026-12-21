import {describe, expect, it} from "vitest"
import {DevicePath} from "./DevicePath"

describe("DevicePath", () => {
    it("copies a curve without mutating the stroke when closing its fill", () => {
        const stroke = new DevicePath()
        stroke.lineTo(0, 2)
        stroke.lineTo(4.5, 1)
        const fill = new DevicePath()
        fill.addPath(stroke)
        fill.lineTo(4.5, 8)
        fill.closePath()
        expect(stroke.data).toBe("M0 2L4.5 1")
        expect(fill.data).toBe("M0 2L4.5 1L4.5 8Z")
    })

    it("ignores non-finite samples without invalidating the rest of the curve", () => {
        const path = new DevicePath()
        path.moveTo(0, Infinity)
        path.lineTo(1, 5)
        path.lineTo(2, NaN)
        path.lineTo(3, 4)
        expect(path.data).toBe("M1 5L3 4")
    })

    it("draws a full circle with two arcs", () => {
        const path = new DevicePath()
        path.arc(4, 4, 2, 0, Math.PI * 2)
        expect(path.data.match(/A2 2 0 0 1/g)).toHaveLength(2)
    })

    it("preserves signed waveform strips as closed subpaths", () => {
        const path = new DevicePath()
        path.rect(1, 4, 1, -3)
        path.rect(2, 5, 1, 2)
        expect(path.data).toBe("M1 4h1v-3h-1ZM2 5h1v2h-1Z")
    })
})
