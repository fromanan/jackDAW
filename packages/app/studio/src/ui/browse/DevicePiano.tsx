import css from "./DevicePiano.sass?inline"
import {byte, DefaultObservableValue, int, isDefined, isInstanceOf, Lifecycle, Option, Terminable, Terminator} from "@opendaw/lib-std"
import {Events, Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {MidiData} from "@opendaw/lib-midi"
import {NoteStreamReceiver} from "@opendaw/studio-adapters"
import {MidiDevices} from "@opendaw/studio-core"
import {PianoRollLayout} from "@/ui/PianoRollLayout"

const className = Html.adoptStyleSheet(css, "DevicePiano")

const LowestPitch = 36
const NumKeys = 61

// plays the auditioned instrument through the software MIDI input, hardware keyboards reach it the same way
export const DevicePiano = ({lifecycle, notes, playedKey, available}: {
    lifecycle: Lifecycle, notes: NoteStreamReceiver, playedKey: Option<int>, available: DefaultObservableValue<ReadonlySet<number>>
}): SVGElement => {
    const layout = new PianoRollLayout(0, NumKeys - 1, {whiteKeys: {width: 14, height: 40}, blackKeys: {width: 10, height: 24}})
    const {softwareMIDIInput} = MidiDevices
    const {sizes: {whiteKeys, blackKeys}} = layout
    const svg: SVGElement = (
        <svg classList={className} viewBox={`0 0 ${layout.whiteKeys.length * whiteKeys.width} ${whiteKeys.height}`}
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
        softwareMIDIInput.sendNoteOff(playedKey.unwrapOrElse(pitch))
        update()
    }
    const play = (event: PointerEvent): void => {
        if (event.buttons === 0 || !isInstanceOf(event.target, SVGRectElement) || !svg.contains(event.target)) {return stop()}
        const key = event.target.dataset.key
        if (!isDefined(key)) {return}
        const pitch = LowestPitch + parseInt(key)
        if (pitch === playing.pitch) {return}
        stop()
        if (!available.getValue().has(pitch)) {return}
        playing.pitch = pitch
        softwareMIDIInput.sendNoteOn(playedKey.unwrapOrElse(pitch))
        update()
    }
    const update = (): void => {
        for (let key: int = 0; key < NumKeys; key++) {
            const pitch = LowestPitch + key
            svg.querySelector(`[data-key="${key}"]`)?.classList
                .toggle("active", playedKey.isEmpty()
                    ? softwareMIDIInput.hasActiveNote(pitch) || notes.isNoteOn(pitch)
                    : playing.pitch === pitch || (playing.pitch === -1 && notes.isNoteOn(pitch)))
        }
    }
    const gesture = lifecycle.own(new Terminator())
    lifecycle.ownAll(
        available.catchupAndSubscribe(() => {
            gesture.terminate()
            stop()
            for (const rect of svg.querySelectorAll("rect")) {
                const enabled = available.getValue().has(LowestPitch + Number(rect.dataset.key))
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
        Terminable.create(() => softwareMIDIInput.releaseAllNotes())
    )
    return svg
}
