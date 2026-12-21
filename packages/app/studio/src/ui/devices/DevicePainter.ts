import {isAbsent, Optional, Procedure, Terminator} from "@opendaw/lib-std"
import {Scale} from "@opendaw/studio-core"
import {AnimationFrame} from "@opendaw/lib-dom"
import {DeviceGraphics} from "./DeviceGraphics"

export class DevicePainter {
    readonly #life = new Terminator()
    readonly context: DeviceGraphics
    width = 0
    height = 0
    isResized = true
    #dirty = true

    constructor(
        root: SVGSVGElement,
        render: Procedure<DevicePainter>,
        readonly yAxis?: Optional<Scale>
    ) {
        this.context = new DeviceGraphics(root)
        const observer = new ResizeObserver(this.requestUpdate)
        observer.observe(root)
        this.#life.ownAll({terminate: () => observer.disconnect()}, AnimationFrame.add(() => {
            if (!this.#dirty) {return}
            const {clientWidth: width, clientHeight: height} = root
            if (width === 0 || height === 0) {return}
            this.#dirty = false
            this.isResized = width !== this.width || height !== this.height
            this.width = width
            this.height = height
            this.context.begin(width, height)
            render(this)
            this.context.end()
        }))
    }

    unitToY(value: number): number {
        if (isAbsent(this.yAxis)) {throw new Error("Missing graph axis")}
        return (1 - this.yAxis.unitToNorm(value)) * this.height
    }
    get actualWidth(): number {return this.width}
    get actualHeight(): number {return this.height}
    get devicePixelRatio(): number {return 1}
    readonly requestUpdate = (): void => {this.#dirty = true}
    terminate(): void {this.#life.terminate()}
}
