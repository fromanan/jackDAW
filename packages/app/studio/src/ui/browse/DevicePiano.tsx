import {PreviewKeys} from "./PreviewKeys"
import css from "./DevicePiano.sass?inline"
import {byte, DefaultObservableValue, int, isDefined, isInstanceOf, Lifecycle, Option, Terminable, Terminator} from "@opendaw/lib-std"
import {Events, Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {MidiData} from "@opendaw/lib-midi"
import {NoteStreamReceiver} from "@opendaw/studio-adapters"
import {MidiDevices} from "@opendaw/studio-core"
import {Button} from "@/ui/components/Button"
import {Colors} from "@opendaw/studio-enums"
import {PianoRollLayout} from "@/ui/PianoRollLayout"

const className = Html.adoptStyleSheet(css, "DevicePiano")

const NumKeys = 128

// plays the auditioned instrument through the software MIDI input, hardware keyboards reach it the same way
export const DevicePiano = ({lifecycle, notes, playedKey, available, layers}: {
    layers: ReadonlyMap<number, ReadonlyArray<PreviewKeys.Layer>>
    lifecycle: Lifecycle, notes: NoteStreamReceiver, playedKey: Option<int>, available: DefaultObservableValue<ReadonlySet<number>>
}): HTMLElement => {
    const layout = new PianoRollLayout(0, NumKeys - 1, {whiteKeys: {width: 14, height: 40}, blackKeys: {width: 10, height: 24}})
    const {softwareMIDIInput} = MidiDevices
    const {sizes: {whiteKeys, blackKeys}} = layout
    const svg: SVGElement = (
        <svg viewBox={`0 0 ${layout.whiteKeys.length * whiteKeys.width} ${whiteKeys.height}`}
             preserveAspectRatio="none">
            {layout.whiteKeys.map(({key, x}) => (
                <rect classList="white" data-key={key} x={x + 0.5} y={0} rx={1} ry={1}
                      width={whiteKeys.width - 1} height={whiteKeys.height}/>
            ))}
            {layout.blackKeys.map(({key, x}) => (
                <rect classList="black" data-key={key} x={x} y={-2} rx={1} ry={1}
                      width={blackKeys.width} height={blackKeys.height}/>
            ))}
        </svg>
    )
    const playing = {pitch: -1}
    const stop = (): void => {
        if (playing.pitch === -1) {return}
        const pitch = playing.pitch
        playing.pitch = -1
        const note = playedKey.unwrapOrElse(pitch)
        if (softwareMIDIInput.hasActiveNote(note)) {softwareMIDIInput.sendNoteOff(note)}
        update()
    }
    const play = (event: PointerEvent): void => {
        const target = event.pointerType === "touch" ? document.elementFromPoint(event.clientX, event.clientY) : event.target
        if (event.buttons === 0 || !isInstanceOf(target, SVGRectElement) || !svg.contains(target)) {return stop()}
        const key = target.dataset.key
        if (!isDefined(key)) {return}
        const pitch = parseInt(key)
        if (pitch === playing.pitch) {return}
        stop()
        if (!available.getValue().has(pitch)) {return}
        playing.pitch = pitch
        const bounds = target.getBoundingClientRect()
        const velocity = PreviewKeys.velocity(layers.get(pitch) ?? [], (event.clientY - bounds.top) / bounds.height)
        softwareMIDIInput.sendNoteOn(playedKey.unwrapOrElse(pitch), velocity)
        update()
    }
    const rects = Array.from(svg.querySelectorAll("rect"))
    const update = (): void => {
        for (const rect of rects) {
            const pitch = Number(rect.dataset.key)
            rect.classList
                .toggle("active", playedKey.isEmpty()
                    ? softwareMIDIInput.hasActiveNote(pitch) || notes.isNoteOn(pitch)
                    : playing.pitch === pitch || (playing.pitch === -1 && notes.isNoteOn(pitch)))
        }
    }
    const viewport = {octave: 3}
    const shift = (delta: number): void => {
        stop()
        viewport.octave = Math.max(0, Math.min(6, viewport.octave + delta))
        const left = Math.min(layout.whiteKeys.length - 36, viewport.octave * 7)
        svg.setAttribute("viewBox", `${left * whiteKeys.width} 0 ${36 * whiteKeys.width} ${whiteKeys.height}`)
    }
    const gesture = lifecycle.own(new Terminator())
    lifecycle.ownAll(
        available.catchupAndSubscribe(() => {
            gesture.terminate()
            stop()
            const keys = Array.from(available.getValue())
            if (keys.length > 0) {
                const center = (Math.min(...keys) + Math.max(...keys)) / 2
                viewport.octave = Math.round((center - 30) / 12)
                shift(0)
            }
            for (const rect of rects) {
                const enabled = available.getValue().has(Number(rect.dataset.key))
                const pitch = Number(rect.dataset.key)
                const name = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][pitch % 12]
                const title = document.createElementNS("http://www.w3.org/2000/svg", "title")
                title.textContent = `${name}${Math.floor(pitch / 12) - 1} · MIDI ${pitch}${enabled ? "" : " · unavailable"}`
                if (enabled) {
                    const ranges = layers.get(pitch) ?? []
                    for (const layer of ranges) {title.textContent += ` · ${layer.name} (${layer.low}–${layer.high})`}
                }
                rect.replaceChildren(title)
                rect.classList.toggle("disabled", !enabled)
                rect.setAttribute("aria-disabled", String(!enabled))
            }
        }),
        Events.subscribe(svg, "pointerdown", event => {
            if (!isInstanceOf(event.target, SVGRectElement) || event.target.classList.contains("disabled")) {return}
            gesture.terminate()
            play(event)
            const release = (): void => {
                gesture.terminate()
                stop()
            }
            gesture.ownAll(
                Events.subscribe(window, "pointermove", play, {capture: true}),
                Events.subscribe(window, "pointerup", release, {capture: true}),
                Events.subscribe(window, "pointercancel", release, {capture: true}))
        }),
        Events.subscribe(softwareMIDIInput, "midimessage", event =>
            MidiData.accept(event.data, {noteOn: (_note: byte, _velocity: byte) => update(), noteOff: (_note: byte) => update()})),
        notes.subscribe(update),
        Events.subscribe(window, "blur", stop),
        Terminable.create(stop)
    )
    shift(0)
    const appearance = {color: Colors.shadow, framed: true}
    return <div className={className}>
        <Button lifecycle={lifecycle} appearance={appearance} onClick={() => shift(-1)}>− Oct</Button>
        {svg}
        <Button lifecycle={lifecycle} appearance={appearance} onClick={() => shift(1)}>+ Oct</Button>
    </div>
}
