import {DeviceGraphics} from "@/ui/devices/DeviceGraphics"
import {Lifecycle, ObservableValue, quantizeFloor} from "@opendaw/lib-std"
import {deferNextFrame, Html} from "@opendaw/lib-dom"
import {ppqn, PPQN} from "@opendaw/lib-dsp"
import {createElement} from "@opendaw/lib-jsx"
import {AudioUnitTracks} from "@opendaw/studio-adapters"
import {Colors} from "@opendaw/studio-enums"

type Construct = {
    lifecycle: Lifecycle
    position: ObservableValue<ppqn>
    tracks: AudioUnitTracks
}

export const Timeline = ({lifecycle, position, tracks}: Construct) => {
    const canvas: SVGSVGElement = <svg data-graph=""/>
    const context = new DeviceGraphics(canvas)
    const unitMin = -PPQN.Quarter * 12
    const unitMax = PPQN.Quarter * 12
    const mapping = (unit: number) => (unit - unitMin) / (unitMax - unitMin)
    const redraw = deferNextFrame(() => {
        const {clientWidth: width, clientHeight: height} = canvas
        const ppqn = position.getValue()
        context.begin(width, height)
        const heightHalf = height / 2
        for (const [index, track] of tracks.collection.adapters()
            .toSorted((a, b) => a.indexField.getValue() - b.indexField.getValue()).entries()) {
            for (const region of track.regions.collection.iterateRange(unitMin + ppqn, unitMax + ppqn)) {
                const x0 = Math.floor(mapping(region.position - ppqn) * width)
                const x1 = Math.floor(mapping(region.complete - ppqn) * width)
                const xn = x1 - x0
                if (xn >= 1) {
                    context.fillStyle = `hsl(${region.hue}, 60%, 60%)`
                    context.fillRect(x0, 4 + index * heightHalf, xn, heightHalf / 2)
                }
            }
        }
        context.fillStyle = Colors.cream.toString()
        const interval = PPQN.Bar
        for (let pulse = quantizeFloor(unitMin + ppqn, interval); pulse < unitMax + ppqn; pulse += interval) {
            const n = mapping(pulse - ppqn)
            const x = Math.floor(n * width)
            const {beats, ticks} = PPQN.toParts(pulse)
            const isBeat = ticks === 0
            const isBar = isBeat && beats === 0
            if (isBar) {
                if (pulse < 0) {
                    context.fillRect(x, 1, 1, 1)
                } else {
                    context.fillRect(x, 0, 1, 3)
                }
            }
        }
        context.end()
    })
    lifecycle.own(Html.watchResize(canvas, redraw.request))
    lifecycle.own(position.subscribe(() => redraw.request()))
    lifecycle.own(tracks.subscribeAnyChange(redraw.request))
    return canvas
}