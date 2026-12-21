import {Peaks, PeaksPainter} from "@opendaw/lib-fusion"
import {Exec, isAbsent, isDefined} from "@opendaw/lib-std"
import {DevicePath} from "./DevicePath"

const namespace = "http://www.w3.org/2000/svg"
let sequence = 0
const attr = (node: Element, name: string, value: string | number): void => {
    if (node.getAttribute(name) !== String(value)) {node.setAttribute(name, String(value))}
}
type Paint = string | CanvasGradient

export class DeviceGraphics {
    readonly #prefix = `device-graph-${sequence++}-`
    readonly #stack: Array<ReturnType<DeviceGraphics["state"]> & {restore: Exec}> = []
    #position = 0
    #path = new DevicePath()
    #dash = ""
    #transform = ""
    #clip = "none"
    lineWidth = 1
    strokeStyle: Paint = "black"
    fillStyle: Paint = "black"
    globalAlpha = 1
    globalCompositeOperation = "normal"
    textAlign = "start"
    textBaseline = "alphabetic"
    font = "10px sans-serif"

    constructor(readonly root: SVGSVGElement) {
        root.setAttribute("preserveAspectRatio", "none")
        root.setAttribute("shape-rendering", "geometricPrecision")
        root.setAttribute("stroke-linejoin", "round")
    }

    begin(width: number, height: number): void {
        attr(this.root, "viewBox", `0 0 ${Math.max(1, width)} ${Math.max(1, height)}`)
        this.#position = 0
        this.#stack.length = 0
        this.#transform = ""
        this.#clip = "none"
        this.#dash = ""
        this.lineWidth = this.globalAlpha = 1
        this.globalCompositeOperation = "normal"
        this.strokeStyle = this.fillStyle = "black"
        this.textAlign = "start"
        this.textBaseline = "alphabetic"
        this.font = "10px sans-serif"
        this.beginPath()
    }
    end(): void {
        while (this.root.childElementCount > this.#position) {this.root.lastElementChild?.remove()}
    }
    #node(tag: string): SVGElement {
        const existing = this.root.children.item(this.#position++)
        if (existing instanceof SVGElement && existing.localName === tag) {return existing}
        const node = document.createElementNS(namespace, tag)
        if (!(node instanceof SVGElement)) {throw new Error(tag)}
        node.setAttribute("pointer-events", "none")
        if (isAbsent(existing)) {this.root.append(node)} else {existing.replaceWith(node)}
        return node
    }
    state() {
        const {lineWidth, strokeStyle, fillStyle, globalAlpha, globalCompositeOperation, textAlign, textBaseline, font} = this
        return {lineWidth, strokeStyle, fillStyle, globalAlpha, globalCompositeOperation, textAlign, textBaseline, font}
    }
    save(): void {
        const transform = this.#transform, dash = this.#dash, clip = this.#clip
        this.#stack.push({...this.state(), restore: () => {
            this.#transform = transform
            this.#dash = dash
            this.#clip = clip
        }})
    }
    restore(): void {
        const state = this.#stack.pop()
        if (isDefined(state)) {
            const {restore, ...properties} = state
            restore()
            Object.assign(this, properties)
        }
    }
    setLineDash(values: ReadonlyArray<number>): void {this.#dash = values.join(" ")}
    scale(x: number, y: number): void {this.#transform += ` scale(${x} ${y})`}
    setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
        this.#transform = `matrix(${a} ${b} ${c} ${d} ${e} ${f})`
    }
    beginPath(): void {this.#path = new DevicePath()}
    moveTo(...args: Parameters<DevicePath["moveTo"]>): void {this.#path.moveTo(...args)}
    lineTo(...args: Parameters<DevicePath["lineTo"]>): void {this.#path.lineTo(...args)}
    arc(...args: Parameters<DevicePath["arc"]>): void {this.#path.arc(...args)}
    rect(...args: Parameters<DevicePath["rect"]>): void {this.#path.rect(...args)}
    roundRect(...args: Parameters<DevicePath["roundRect"]>): void {this.#path.roundRect(...args)}
    closePath(): void {this.#path.closePath()}
    clip(): void {
        const node = this.#node("clipPath")
        const id = this.#prefix + this.#position
        attr(node, "id", id)
        const path = node.firstElementChild ?? node.appendChild(document.createElementNS(namespace, "path"))
        attr(path, "d", this.#path.data)
        this.#clip = `url(#${id})`
    }
    #paint(tag: string, fill: boolean): SVGElement {
        const node = this.#node(tag)
        attr(node, "transform", this.#transform)
        attr(node, "opacity", this.globalAlpha)
        attr(node, "clip-path", this.#clip)
        attr(node, "fill", fill ? String(this.fillStyle) : "none")
        attr(node, "stroke", fill ? "none" : String(this.strokeStyle))
        attr(node, "stroke-width", this.lineWidth > 0 ? this.lineWidth : 1)
        attr(node, "stroke-dasharray", this.#dash || "none")
        if (node.style.mixBlendMode !== this.globalCompositeOperation) {node.style.mixBlendMode = this.globalCompositeOperation}
        return node
    }
    stroke(path = this.#path): void {attr(this.#paint("path", false), "d", path.data)}
    fill(path = this.#path): void {attr(this.#paint("path", true), "d", path.data)}
    waveform(peaks: Peaks, channel: number, layout: PeaksPainter.Layout): void {
        const path = new DevicePath()
        PeaksPainter.renderPixelStrips({fillRect: (x, y, width, height) => path.rect(x, y, width, height)}, peaks, channel, layout)
        this.fill(path)
    }
    fillRect(...args: Parameters<DevicePath["rect"]>): void {
        const path = new DevicePath()
        path.rect(...args)
        this.fill(path)
    }
    strokeRect(...args: Parameters<DevicePath["rect"]>): void {
        const path = new DevicePath()
        path.rect(...args)
        this.stroke(path)
    }
    fillText(text: string, x: number, y: number): void {
        const node = this.#paint("text", true)
        attr(node, "x", x)
        attr(node, "y", y)
        attr(node, "text-anchor", this.textAlign === "center" ? "middle" : this.textAlign === "right" ? "end" : "start")
        attr(node, "dominant-baseline", this.textBaseline === "top" ? "text-before-edge" :
            this.textBaseline === "bottom" ? "text-after-edge" : this.textBaseline === "middle" ? "central" : "alphabetic")
        node.style.font = this.font
        if (node.textContent !== text) {node.textContent = text}
    }
    createLinearGradient(x1: number, y1: number, x2: number, y2: number): CanvasGradient {
        const gradient = this.#node("linearGradient")
        const id = this.#prefix + this.#position
        attr(gradient, "id", id)
        attr(gradient, "gradientUnits", "userSpaceOnUse")
        for (const [key, value] of Object.entries({x1, y1, x2, y2})) {attr(gradient, key, value)}
        gradient.replaceChildren()
        const paint = {
            toString: () => `url(#${id})`,
            addColorStop: (offset: number, color: string) => {
                const stop = document.createElementNS(namespace, "stop")
                attr(stop, "offset", offset)
                attr(stop, "stop-color", color)
                gradient.append(stop)
            }
        }
        return paint
    }
}
