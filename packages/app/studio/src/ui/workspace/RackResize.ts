import {clamp, isAbsent, Lifecycle, Option} from "@opendaw/lib-std"
import {Dragging, Events, Html} from "@opendaw/lib-dom"

export namespace RackResize {
    const minimum = 280
    let preferred = 0

    export const scale = (body: number): number => Math.max(0.8, (body - 56) / 224)

    export const install = (lifecycle: Lifecycle, panel: HTMLElement, grip: HTMLElement, header: number): void => {
        panel.classList.add("rack")
        panel.style.setProperty("--rack-min", minimum + "px")
        const apply = (value: number) => {
            preferred = value
            if (value === 0) {panel.style.removeProperty("--rack-preferred")}
            else {panel.style.setProperty("--rack-preferred", value + "px")}
        }
        apply(preferred)
        const resize = (height: number) => {
            const parent = panel.parentElement
            if (isAbsent(parent)) {return}
            apply(clamp(height, minimum, Math.max(minimum, parent.clientHeight - 128)))
        }
        lifecycle.ownAll(
            Html.watchResize(panel, ({contentRect: {height}}) => {
                if (height <= header) {return}
                const body = height - header - 1
                panel.style.setProperty("--rack-body", body + "px")
                panel.style.setProperty("--device-scale", String(scale(body)))
                grip.setAttribute("aria-valuenow", String(Math.round(height)))
                grip.setAttribute("aria-valuemin", String(minimum))
                grip.setAttribute("aria-valuemax", String(Math.max(minimum, (panel.parentElement?.clientHeight ?? height) - 128)))
            }),
            Dragging.attach(grip, start => {
                const origin = start.clientY + panel.getBoundingClientRect().height
                return Option.wrap({update: (event: Dragging.Event) => resize(origin - event.clientY)})
            }),
            Events.subscribe(grip, "dblclick", () => apply(0)),
            Events.subscribe(grip, "keydown", (event: KeyboardEvent) => {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "Home") {return}
                event.preventDefault()
                event.stopPropagation()
                if (event.key === "Home") {apply(0)}
                else {resize(panel.clientHeight + (event.key === "ArrowUp" ? 16 : -16))}
            })
        )
    }
}
