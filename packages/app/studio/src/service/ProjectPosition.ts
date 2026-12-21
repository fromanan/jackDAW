import {Exec, isDefined, isNull, Lifecycle, Terminable, tryCatch, UUID} from "@opendaw/lib-std"
import {Events} from "@opendaw/lib-dom"
import {DeviceBoxUtils, Devices, UnionBoxTypes} from "@opendaw/studio-adapters"
import {AudioEffectCompositeCellBox, AudioUnitBox, InstrumentCompositeCellBox} from "@opendaw/studio-boxes"
import {AudioUnitType} from "@opendaw/studio-enums"
import type {ProjectProfile, TimelineRange} from "@opendaw/studio-core"
import type {PitchPositioner} from "@/ui/timeline/editors/notes/pitch/PitchPositioner"
import {z} from "zod"

export namespace ProjectPosition {
    const id = UUID.zType(z)
    const interval = z.object({start: z.number().finite().nonnegative(), end: z.number().finite().positive()})
        .refine(value => value.end > value.start)
    const pitch = z.object({height: z.number().int().min(8).max(17), top: z.number().finite().nonnegative()})
    const loop = z.object({
        from: z.number().int().nonnegative().max(2147483647),
        to: z.number().int().positive().max(2147483647),
        enabled: z.boolean(), modified: z.string()
    }).refine(value => value.to > value.from)
    const schema = z.object({
        start: z.number().finite().nonnegative(),
        end: z.number().finite().positive(),
        top: z.number().finite().nonnegative(),
        host: id.nullable(),
        tracks: z.array(id),
        devices: z.array(id),
        playhead: z.number().finite().nonnegative().optional(),
        loop: loop.optional().catch(undefined),
        clip: id.nullable().optional(),
        editor: interval.optional(),
        pitch: pitch.optional()
    }).refine(state => state.end > state.start)

    export const read = (key: string) => {
        const result = tryCatch(() => schema.safeParse(JSON.parse(localStorage.getItem(key) ?? "null")))
        if (result.status === "failure") {
            console.warn("Cannot read project position", result.error)
            return schema.safeParse(null)
        }
        return result.value
    }

    type View = {
        top: number
        changed: Exec
        playhead: number
        editor?: z.infer<typeof interval>
        pitch?: z.infer<typeof pitch>
    }
    const views = new WeakMap<ProjectProfile, View>()

    export const attachTransport = (life: Lifecycle, profile: ProjectProfile): void => {
        const view = views.get(profile)
        if (!isDefined(view)) {return}
        const {engine} = profile.project
        if (view.playhead > 0) {engine.setPosition(view.playhead)}
        life.own(engine.position.subscribe(owner => {
            view.playhead = Math.max(0, owner.getValue())
            view.changed()
        }))
    }

    export const bindEditor = (life: Lifecycle, profile: ProjectProfile, range: TimelineRange): void => {
        const view = views.get(profile)
        if (!isDefined(view)) {return}
        if (isDefined(view.editor)) {
            const {start, end} = view.editor
            range.showUnitInterval(start, end)
        }
        const update = () => {
            view.editor = {start: range.unitMin, end: range.unitMax}
            view.changed()
        }
        update()
        life.own(range.subscribe(update))
    }

    export const restorePitch = (profile: ProjectProfile, positioner: PitchPositioner): boolean => {
        const saved = views.get(profile)?.pitch
        if (!isDefined(saved)) {return false}
        positioner.noteHeight = saved.height
        positioner.position = saved.top
        return true
    }

    export const bindPitch = (life: Lifecycle, profile: ProjectProfile, positioner: PitchPositioner): void => {
        const view = views.get(profile)
        if (!isDefined(view)) {return}
        const update = () => {
            if (positioner.height <= 0) {return}
            view.pitch = {height: positioner.noteHeight, top: positioner.position}
            view.changed()
        }
        update()
        life.own(positioner.subscribe(update))
    }

    export const scroll = (profile: ProjectProfile): number => views.get(profile)?.top ?? 0

    export const setScroll = (profile: ProjectProfile, top: number): void => {
        const view = views.get(profile)
        if (isDefined(view) && view.top !== top) {
            view.top = top
            view.changed()
        }
    }

    export const install = (life: Lifecycle, profile: ProjectProfile, range: TimelineRange): void => {
        const {project} = profile
        const {audioUnitSelection, deviceSelection, userEditingManager, boxGraph, boxAdapters} = project
        const host = userEditingManager.audioUnit
        const {timeline} = userEditingManager
        const {loopArea} = project.timelineBox
        const clipId = () => timeline.get().mapOr(vertex => UUID.toString(vertex.box.address.uuid), null)
        const key = (saved: boolean) => "jackdaw.position.v1." + UUID.toString(saved ? profile.uuid : project.rootBox.address.uuid)
        const stored = read(key(profile.saved()))
        if (stored.success) {
            const {start, end, tracks, devices, host: current} = stored.data
            const span = Math.min(end - start, range.maxUnits)
            const left = Math.min(start, range.maxUnits - span)
            range.showUnitInterval(left, left + span)
            const find = (value: UUID.String) => boxGraph.findBox(UUID.parse(value))
            const {clip, loop: savedLoop} = stored.data
            if (isDefined(clip)) {
                find(clip).ifSome(box => {
                    if (UnionBoxTypes.isRegionBox(box) || UnionBoxTypes.isClipBox(box)) {timeline.editIfDifferent(box)}
                })
            } else if (isNull(clip) && timeline.get().nonEmpty()) {
                project.editing.modify(() => timeline.clear(), false)
            }
            if (isDefined(savedLoop) && savedLoop.modified === profile.meta.modified && (
                savedLoop.from !== loopArea.from.getValue() || savedLoop.to !== loopArea.to.getValue()
                || savedLoop.enabled !== loopArea.enabled.getValue())) {
                project.editing.modify(() => {
                    loopArea.from.setValue(savedLoop.from)
                    loopArea.to.setValue(savedLoop.to)
                    loopArea.enabled.setValue(savedLoop.enabled)
                }, false)
            }
            if (!isNull(current)) {
                find(current).ifSome(box => {
                    if (box instanceof AudioUnitBox) {host.editIfDifferent(box.editing)}
                    else if (box instanceof InstrumentCompositeCellBox || box instanceof AudioEffectCompositeCellBox) {
                        host.editIfDifferent(box)
                    }
                })
            }
            const units = tracks.flatMap(value => find(value).match<Array<AudioUnitBox>>({
                none: () => [],
                some: box => box instanceof AudioUnitBox && box.type.getValue() !== AudioUnitType.Output ? [box] : []
            }))
            const effects = devices.flatMap(value => find(value).map(box => DeviceBoxUtils.isDeviceBox(box)
                ? [boxAdapters.adapterFor(box, Devices.isAny)] : []).unwrapOrElse(() => []))
            audioUnitSelection.deselect(...audioUnitSelection.selected().filter(unit => !units.includes(unit)))
            audioUnitSelection.select(...units)
            deviceSelection.deselect(...deviceSelection.selected().filter(device => !effects.includes(device)))
            deviceSelection.select(...effects)
        }
        const save = () => {
            window.clearTimeout(timer)
            timer = 0
            const result = tryCatch(() => localStorage.setItem(key(profile.saved()), JSON.stringify({
                start: range.unitMin, end: range.unitMax, top: view.top,
                playhead: view.playhead, clip: clipId(), editor: view.editor, pitch: view.pitch,
                loop: {
                    from: loopArea.from.getValue(), to: loopArea.to.getValue(),
                    enabled: loopArea.enabled.getValue(), modified: profile.meta.modified
                },
                host: host.get().mapOr(vertex => UUID.toString(vertex.box.address.uuid), null),
                tracks: audioUnitSelection.selected().map(unit => UUID.toString(unit.address.uuid)),
                devices: deviceSelection.selected().map(device => UUID.toString(device.uuid))
            })))
            if (result.status === "failure") {console.warn("Cannot save project position", result.error)}
        }
        let timer = 0
        const changed = () => {
            if (timer === 0) {timer = window.setTimeout(save, 500)}
        }
        const data = stored.data
        const view: View = {top: data?.top ?? 0, changed, playhead: Math.min(data?.playhead ?? 0, range.maxUnits)}
        if (isDefined(data) && data.clip === clipId()) {
            if (isDefined(data.editor)) {view.editor = data.editor}
            if (isDefined(data.pitch)) {view.pitch = data.pitch}
        }
        let previous = clipId()
        views.set(profile, view)
        const listener = {onSelected: changed, onDeselected: changed}
        const visibility = () => {
            if (document.hidden) {save()}
        }
        document.addEventListener("visibilitychange", visibility)
        life.ownAll(
            Terminable.create(() => {
                save()
                views.delete(profile)
            }),
            range.subscribe(changed),
            host.catchupAndSubscribe(changed),
            timeline.catchupAndSubscribe(() => {
                const current = clipId()
                if (previous === current) {return}
                previous = current
                delete view.editor
                delete view.pitch
                changed()
            }),
            loopArea.from.subscribe(changed),
            loopArea.to.subscribe(changed),
            loopArea.enabled.subscribe(changed),
            audioUnitSelection.subscribe(listener),
            deviceSelection.subscribe(listener),
            Events.subscribe(window, "pagehide", save),
            Terminable.create(() => document.removeEventListener("visibilitychange", visibility))
        )
    }
}
