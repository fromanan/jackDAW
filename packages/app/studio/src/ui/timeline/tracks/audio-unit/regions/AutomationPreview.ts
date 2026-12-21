export namespace AutomationPreview {
    const namespace = "http://www.w3.org/2000/svg"

    export const create = (root: SVGSVGElement, left: number, width: number, height: number, color: string) => {
        const viewport = document.createElementNS(namespace, "svg")
        viewport.setAttribute("x", String(left))
        viewport.setAttribute("width", String(width))
        viewport.setAttribute("height", String(height))
        viewport.setAttribute("viewBox", `${left} 0 ${width} ${height}`)
        viewport.setAttribute("overflow", "hidden")
        viewport.setAttribute("color", color)
        root.append(viewport)
        return viewport
    }

    export const path = () => {
        const commands: Array<string> = []
        const bounds = {start: 0}
        const point = (command: string, x: number, y: number) => {
            commands.push(`${command}${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`)
        }
        const stroke = () => commands.join("")
        const fill = (bottom: number) => `${stroke()}V${bottom}H${bounds.start}Z`
        return {
            moveTo(x: number, y: number) {
                bounds.start = x
                point("M", x, y)
            },
            lineTo(x: number, y: number) {point("L", x, y)},
            stroke, fill,
            appendTo(viewport: SVGSVGElement, bottom: number) {
                const area = document.createElementNS(namespace, "path")
                area.setAttribute("d", fill(bottom))
                area.setAttribute("fill", "currentColor")
                area.setAttribute("fill-opacity", "0.2")
                const line = document.createElementNS(namespace, "path")
                line.setAttribute("d", stroke())
                line.setAttribute("fill", "none")
                line.setAttribute("stroke", "currentColor")
                line.setAttribute("stroke-linejoin", "round")
                line.setAttribute("stroke-width", "1.25")
                line.setAttribute("vector-effect", "non-scaling-stroke")
                viewport.append(area, line)
            }
        }
    }
}
