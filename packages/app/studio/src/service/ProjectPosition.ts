import {Exec, isDefined, isNull, Lifecycle, Terminable, tryCatch, UUID} from "@opendaw/lib-std"
import {Events} from "@opendaw/lib-dom"
import {DeviceBoxUtils, Devices} from "@opendaw/studio-adapters"
import {AudioEffectCompositeCellBox, AudioUnitBox, InstrumentCompositeCellBox} from "@opendaw/studio-boxes"
import {AudioUnitType} from "@opendaw/studio-enums"
import type {ProjectProfile, TimelineRange} from "@opendaw/studio-core"
import {z} from "zod"

export namespace ProjectPosition {
    const id = UUID.zType(z)
    const schema = z.object({
        start: z.number().finite().nonnegative(),
        end: z.number().finite().positive(),
        top: z.number().finite().nonnegative(),
        host: id.nullable(),
        tracks: z.array(id),
        devices: z.array(id)
    }).refine(state => state.end > state.start)

    export const read = (key: string) => {
        const result = tryCatch(() => schema.safeParse(JSON.parse(localStorage.getItem(key) ?? "null")))
        if (result.status === "failure") {
            console.warn("Cannot read project position", result.error)
            return schema.safeParse(null)
        }
        return result.value
    }

    const views = new WeakMap<ProjectProfile, {top: number, changed: Exec}>()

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
        const key = (saved: boolean) => "jackdaw.position.v1." + UUID.toString(saved ? profile.uuid : project.rootBox.address.uuid)
        const stored = read(key(profile.saved()))
        if (stored.success) {
            const {start, end, tracks, devices, host: current} = stored.data
            const span = Math.min(end - start, range.maxUnits)
            const left = Math.min(start, range.maxUnits - span)
            range.showUnitInterval(left, left + span)
            const find = (value: UUID.String) => boxGraph.findBox(UUID.parse(value))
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
            const result = tryCatch(() => localStorage.setItem(key(profile.saved()), JSON.stringify({
                start: range.unitMin, end: range.unitMax, top: view.top,
                host: host.get().mapOr(vertex => UUID.toString(vertex.box.address.uuid), null),
                tracks: audioUnitSelection.selected().map(unit => UUID.toString(unit.address.uuid)),
                devices: deviceSelection.selected().map(device => UUID.toString(device.uuid))
            })))
            if (result.status === "failure") {console.warn("Cannot save project position", result.error)}
        }
        let timer = 0
        const changed = () => {
            window.clearTimeout(timer)
            timer = window.setTimeout(save, 180)
        }
        const view = {top: stored.success ? stored.data.top : 0, changed}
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
            audioUnitSelection.subscribe(listener),
            deviceSelection.subscribe(listener),
            Events.subscribe(window, "pagehide", save),
            Terminable.create(() => document.removeEventListener("visibilitychange", visibility))
        )
    }
}
