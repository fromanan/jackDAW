export class DevicePath {
    #data = ""

    get data(): string {return this.#data}
    moveTo(x: number, y: number): void {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {return}
        this.#data += `M${x} ${y}`
    }
    lineTo(x: number, y: number): void {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {return}
        if (this.#data.length === 0) {this.moveTo(x, y)} else {this.#data += `L${x} ${y}`}
    }
    addPath(path: DevicePath): void {this.#data += path.data}
    closePath(): void {this.#data += "Z"}
    rect(x: number, y: number, width: number, height: number): void {
        if (!Number.isFinite(x + y + width + height)) {return}
        this.#data += `M${x} ${y}h${width}v${height}h${-width}Z`
    }
    roundRect(x: number, y: number, width: number, height: number, radius: number): void {
        const r = Math.max(0, Math.min(radius, width / 2, height / 2))
        const dx = width - 2 * r
        const dy = height - 2 * r
        const arc = `a${r} ${r} 0 0 1 `
        this.#data += `M${x+r} ${y}h${dx}${arc}${r} ${r}v${dy}${arc}${-r} ${r}h${-dx}${arc}${-r} ${-r}v${-dy}${arc}${r} ${-r}Z`
    }
    arc(x: number, y: number, radius: number, start: number, end: number, reverse = false): void {
        if (!Number.isFinite(x + y + radius + start + end)) {return}
        const sweep = reverse ? 0 : 1
        const tau = Math.PI * 2
        const delta = reverse ? start - end : end - start
        const length = Math.abs(delta) >= tau ? tau : (delta + tau) % tau
        const segments = Math.ceil(length / Math.PI)
        this.lineTo(x + Math.cos(start) * radius, y + Math.sin(start) * radius)
        for (let index = 1; index <= segments; index++) {
            const angle = start + (reverse ? -1 : 1) * length * index / segments
            this.#data += `A${radius} ${radius} 0 0 ${sweep} ${x + Math.cos(angle) * radius} ${y + Math.sin(angle) * radius}`
        }
    }
}
