import {LibraryCache} from "@/opendaw-api/LibraryCache"
import {OpenPresetAPI} from "@/opendaw-api/OpenPresetAPI"
import {LibraryAudio} from "@/opendaw-api/LibraryAudio"
import {Branding} from "@/Branding"
import css from "./DeviceDialog.sass?inline"
import {
    Bytes,
    Exec,
    UUID,
    Color,
    DefaultObservableValue,
    int,
    isDefined,
    MutableObservableOption,
    Nullable,
    Option,
    RuntimeNotifier,
    Terminable,
    Terminator
} from "@opendaw/lib-std"
import {createElement} from "@opendaw/lib-jsx"
import {Events, Html} from "@opendaw/lib-dom"
import {Colors, IconSymbol} from "@opendaw/studio-enums"
import {AssetCache, ContextMenu, MenuItem, PresetEntry, StudioPreferences} from "@opendaw/studio-core"
import {PreviewKeys} from "./PreviewKeys"
import {LibraryPins} from "@/storage/LibraryPins"
import {PresetApplication} from "./PresetApplication"
import {PreviewAssets} from "./PreviewAssets"
import {Devices, NanoDeviceBoxAdapter, NoteStreamReceiver, PlayfieldDeviceBoxAdapter, SampleLoader, SamplerDeviceBoxAdapter} from "@opendaw/studio-adapters"
import type {StudioService} from "@/service/StudioService"
import {CommunityAPI} from "@/opendaw-api/CommunityAPI"
import {Dialog} from "@/ui/components/Dialog"
import {Checkbox} from "@/ui/components/Checkbox"
import {NumberInput} from "@/ui/components/NumberInput"
import {Icon} from "@/ui/components/Icon"
import {Button} from "@/ui/components/Button"
import {SearchInput} from "@/ui/components/SearchInput"
import {installScrollbars} from "@/ui/components/Scrollbars"
import {Surface} from "@/ui/surface/Surface"
import {ThreeDots} from "@/ui/spinner/ThreeDots"
import {SpotlightCreate} from "@/ui/spotlight/SpotlightCreate"
import {DeviceBundle, DeviceCatalog, DeviceEntry, DeviceEntryKind} from "@/ui/browse/DeviceCatalog"
import {TextTooltip} from "@/ui/surface/TextTooltip"
import {DeviceAudition} from "@/ui/browse/DeviceAudition"
import {DeviceSlot} from "@/ui/browse/DeviceSlot"
import {DeviceTags} from "@/ui/browse/DeviceTags"
import {PresetCategoryKey} from "@/ui/browse/PresetService"
import {DevicePiano} from "@/ui/browse/DevicePiano"
import {MidiAccessButton} from "@/ui/header/MidiAccessButton"
import {Runtime} from "@opendaw/lib-runtime"

const className = Html.adoptStyleSheet(css, "DeviceDialog")

const Gap = 16
const MinHeight = 240
const VisibleEntries = 3
const EntryHeight = 19 // a row's height until one is rendered (16px icon, its padding and gap)
const ListPadding = 24
const PickDelayMs = 250

const searchOf: Record<PresetCategoryKey, DefaultObservableValue<string>> = {
    "instrument": new DefaultObservableValue(""),
    "audio-effect": new DefaultObservableValue(""),
    "midi-effect": new DefaultObservableValue("")
}

// the name of the chosen tag, empty for All
const tagOf: Record<PresetCategoryKey, DefaultObservableValue<string>> = {
    "instrument": new DefaultObservableValue(""),
    "audio-effect": new DefaultObservableValue(""),
    "midi-effect": new DefaultObservableValue("")
}

const filter = {
    showStock: new DefaultObservableValue(true),
    showUser: new DefaultObservableValue(true),
    showPresets: new DefaultObservableValue(true),
    showScripts: new DefaultObservableValue(true),
    showWclaps: new DefaultObservableValue(true),
    showSoundfonts: new DefaultObservableValue(true)
}

const colorOf: Record<PresetCategoryKey, Color> = {
    "instrument": Colors.green, "audio-effect": Colors.blue, "midi-effect": Colors.orange
}

const headlineOf = (slot: DeviceSlot): string => {
    switch (slot.type) {
        case "insert":
            return slot.accepts === "midi" ? "Add MIDI Effect" : "Add Audio Effect"
        case "new-entry":
            return "Add Audio Effect"
        case "replace-effect":
            return slot.accepts === "midi" ? "Replace MIDI Effect" : "Replace Audio Effect"
        case "replace-instrument":
            return "Replace Instrument"
        case "new-instrument":
        case "new-layer":
            return "Add Instrument"
        case "new-pad":
            return "Add Pad Instrument"
    }
}

const hintOf = (slot: DeviceSlot): string => {
    const noun = DeviceSlot.categoryOf(slot) === "instrument" ? "an instrument" : "an effect"
    return DeviceSlot.isReplace(slot)
        ? `Select ${noun} to replace and preview it`
        : `Select ${noun} to create and preview it`
}

type PresetCommand = { readonly label: string, readonly run: () => Promise<void> }

const bundleOf: Record<DeviceBundle, { icon: IconSymbol, text: string }> = {
    rack: {icon: IconSymbol.Stack, text: "Rack: a complete track with instrument and effects"},
    chain: {icon: IconSymbol.Chain, text: "Chain: several effects in a row"}
}

const badgeOf: Record<DeviceEntryKind, Nullable<IconSymbol>> = {
    "device": IconSymbol.OpenDAW, "user-preset": IconSymbol.UserFolder, "stock-preset": IconSymbol.CloudFolder,
    "script": IconSymbol.Code, "wclap": IconSymbol.WebClap, "soundfont": IconSymbol.SoundFont
}

const isVisible = (entry: DeviceEntry): boolean => {
    switch (entry.kind) {
        case "device":
            return true
        case "user-preset":
            return filter.showPresets.getValue() && filter.showUser.getValue()
        case "stock-preset":
            return filter.showPresets.getValue() && filter.showStock.getValue()
        case "script":
            return filter.showScripts.getValue() && filter.showStock.getValue()
        case "wclap":
            return filter.showWclaps.getValue() && (entry.local ? filter.showUser.getValue() : filter.showStock.getValue())
        case "soundfont":
            return filter.showSoundfonts.getValue() && (entry.local ? filter.showUser.getValue() : filter.showStock.getValue())
    }
}

const matches = (entry: DeviceEntry, query: string): boolean => {
    const words = query.toLowerCase().split(/\s+/).filter(word => word.length > 0)
    if (words.length === 0) {return true}
    const text = [entry.name, entry.brief, ...entry.tags, ...entry.facts.map(({value}) => value)].join(" ").toLowerCase()
    return words.every(word => text.includes(word))
}

const relevanceOf = (entry: DeviceEntry, query: string): int => {
    const name = entry.name.toLowerCase()
    const lowered = query.toLowerCase()
    if (name.startsWith(lowered)) {return 0}
    return lowered.split(/\s+/).every(word => name.includes(word)) ? 1 : 2
}

const byRelevance = (query: string) => (left: DeviceEntry, right: DeviceEntry): int =>
    Number(right.kind === "device") - Number(left.kind === "device")
    || relevanceOf(left, query) - relevanceOf(right, query)
    || DeviceCatalog.rankOf[left.kind] - DeviceCatalog.rankOf[right.kind]
    || DeviceCatalog.compare(left, right)

// below the app header down to the device panel, so the auditioned device stays in sight, at least three entries
// high (then over the panel, within the window), placed again whenever the window, header or panel resizes
const followLayout = (dialog: HTMLDialogElement, list: HTMLElement): Terminable => {
    const chrome = {height: MinHeight - ListPadding - VisibleEntries * EntryHeight}
    const place = (): void => {
        const panel = document.querySelector<HTMLElement>("[data-device-panel]")
        const header = document.querySelector<HTMLElement>("[data-app-header]")
        const entry = list.querySelector<HTMLElement>(".entry")
        const entryHeight = isDefined(entry) ? entry.getBoundingClientRect().height + 1 : EntryHeight
        const minimum = ListPadding + VisibleEntries * entryHeight
        const listHeight = list.getBoundingClientRect().height
        if (dialog.open && listHeight >= minimum) {chrome.height = dialog.getBoundingClientRect().height - listHeight}
        const top = (isDefined(header) ? header.getBoundingClientRect().bottom : 0) + Gap
        const panelTop = isDefined(panel) && panel.getBoundingClientRect().height > 0
            ? panel.getBoundingClientRect().top : window.innerHeight
        const height = Math.max(0, Math.min(window.innerHeight - Gap - top, Math.max(panelTop - Gap - top, chrome.height + minimum)))
        dialog.style.height = `${height}px`
        dialog.style.maxHeight = `${height}px`
        dialog.style.top = `${top}px`
        dialog.style.transform = "translate(-50%, 0)"
    }
    const observer = new ResizeObserver(place)
    for (const element of [document.querySelector<HTMLElement>("[data-device-panel]"), document.querySelector<HTMLElement>("[data-app-header]"), list]) {
        if (isDefined(element)) {observer.observe(element)}
    }
    const resize = Events.subscribe(window, "resize", place)
    place()
    return {
        terminate: () => {
            observer.disconnect()
            resize.terminate()
        }
    }
}

export namespace DeviceDialog {
    export const open = (service: StudioService, slot: DeviceSlot): void => {
        if (!service.hasProfile) {return}
        const lifecycle = new Terminator()
        const audition = lifecycle.own(new DeviceAudition(service, slot))
        const category = DeviceSlot.categoryOf(slot)
        const color = colorOf[category]
        const searchText = searchOf[category]
        const tagName = tagOf[category]
        const sources = new DefaultObservableValue<DeviceCatalog.Sources>({presets: [], scripts: [], wclaps: [], soundfonts: []})
        const selected = new MutableObservableOption<DeviceEntry>()
        const elements = new Map<string, HTMLElement>()
        const visible: Array<DeviceEntry> = []
        const approved = {value: false}
        const cancelledKeys = new Set<string>()
        const currentKey = DeviceSlot.currentDeviceKey(slot)
        const autoLoadLimit = lifecycle.own(StudioPreferences.createMutableObservableValue("device-browser", "auto-load-limit"))
        const storedKeys = new Set<string>()
        const requestedKeys = new Set<string>()
        const loadingKeys = new Set<string>()
        const briefs = new Map<string, HTMLElement>()
        const rows: HTMLElement = <div className="rows"/>
        const list: HTMLElement = (
            <div className="list" onConnect={element => lifecycle.own(installScrollbars(element))}>{rows}</div>
        )
        const tagList: HTMLElement = (
            <div className="tag-list" onConnect={element => lifecycle.own(installScrollbars(element))}/>
        )
        const renderTags = (): void => {
            const entries = DeviceCatalog.entriesFor(slot, sources.getValue())
            const shown = entries.filter(isVisible)
            const totalOf = (name: string): int => entries.filter(entry => DeviceTags.accepts(name, entry.tags)).length
            const names = [
                ...DeviceTags.List.filter(({name}) => DeviceTags.isListedIn(category, name))
                    .map(({name}) => ({name, total: totalOf(name)}))
                    .filter(({total}) => total > 0)
                    .toSorted((left, right) => right.total - left.total)
                    .map(({name}) => name),
                ...(totalOf(DeviceTags.Untagged) > 0 ? [DeviceTags.Untagged] : [])
            ]
            const tags = names.map(name => ({name, count: shown.filter(entry => DeviceTags.accepts(name, entry.tags)).length}))
            tagList.replaceChildren(...[{name: "", count: shown.length}, ...tags].map(({name, count}) => (
                <button className={name === tagName.getValue() ? "selected" : ""} onclick={() => tagName.setValue(name)}>
                    <span>{name.length > 0 ? name : "All"}</span>
                    <span className="count">{count}</span>
                </button>
            )))
        }
        const card: HTMLElement = (
            <div className="card" onConnect={element => lifecycle.own(installScrollbars(element))}/>
        )
        const search: HTMLElement = <SearchInput lifecycle={lifecycle} model={searchText} placeholder="Search names and tags"/>
        const count: HTMLElement = <span className="count"/>
        const toggle = (model: DefaultObservableValue<boolean>, tooltip: string, symbol: IconSymbol) => (
            <Checkbox lifecycle={lifecycle} model={model}
                      appearance={{tooltip, activeColor: Colors.blue, framed: true, landscape: true}}>
                <Icon symbol={symbol}/>
            </Checkbox>
        )
        const presetBudget = new DefaultObservableValue(Number(localStorage.getItem("studio.presetRAM") ?? 16))
        const diskBudget = new DefaultObservableValue(Number(localStorage.getItem("studio.autoCacheMB") ?? 0))
        LibraryCache.configure(presetBudget.getValue())
        lifecycle.ownAll(
            presetBudget.subscribe(() => {
                LibraryCache.configure(presetBudget.getValue())
                localStorage.setItem("studio.presetRAM", String(presetBudget.getValue()))
            }),
            diskBudget.subscribe(() => localStorage.setItem("studio.autoCacheMB", String(diskBudget.getValue()))))
        const trimCache = async (): Promise<void> => {
            const limit = diskBudget.getValue() * 1024 * 1024
            if (!Number.isFinite(limit) || limit <= 0 || transfer.busy || service.engine.isPlaying.getValue()) {return}
            const {freeable, freeableSize} = await service.assetCache.scan()
            const candidates = [...freeable].sort((left, right) => left.storedAt - right.storedAt)
            const purge = new Array<AssetCache.Ref>()
            const usage = {size: freeableSize}
            for (const asset of candidates) {
                if (usage.size <= limit) {break}
                purge.push(asset)
                usage.size -= asset.size
            }
            if (!dialog.open || diskBudget.getValue() * 1024 * 1024 !== limit || purge.length === 0 || transfer.busy || service.engine.isPlaying.getValue()) {return}
            const result = await service.assetCache.clear(purge)
            result.failed.forEach(failure => console.warn(failure.error))
            if (result.removed.length > 0) {storedKeys.clear()}
        }
        const verified = new Set<string>()
        const previewLabel: HTMLElement = <span className="caption" role="status"/>
        const preview = {generation: 0, loading: false, failed: false, started: 0, elapsed: 0, controller: new AbortController()}
        const progressLabel: HTMLElement = <span role="status"/>
        const transfer = {controller: new AbortController(), busy: false, status: "", free: ""}
        const lookahead = lifecycle.own(new Terminator())
        const prefetch = (entry: DeviceEntry): void => {
            lookahead.terminate()
            const index = visible.findIndex(item => item.key === entry.key)
            const next = visible[index + 1]
            if (index < 0 || !isDefined(next) || !storedKeys.has(next.key)) {return}
            const preset = next.preset.unwrapOrNull()
            if (!isDefined(preset) || preset.source === "user") {return}
            lookahead.own(Runtime.scheduleTimeout(() => {
                if (transfer.busy || PreviewAssets.queue.stats.active > 0 || !selected.contains(entry)) {return}
                OpenPresetAPI.get().cached(UUID.parse(preset.uuid)).then(cached => {
                    if (cached && selected.contains(entry)) {return PresetApplication.fetchBytes(preset.uuid, preset.source).then(bytes => bytes.byteLength > 0)}
                    return false
                }).catch(console.warn)
            }, 600))
        }
        const refreshCard = (): void => {if (dialog.open) {renderCard()}}
        const download = async (entries: ReadonlyArray<DeviceEntry>): Promise<void> => {
            if (transfer.busy) {return}
            transfer.busy = true
            transfer.controller = new AbortController()
            const {signal} = transfer.controller
            LibraryPins.pin("pending-jobs", entries.map(entry => entry.key))
            for (const [index, entry] of entries.entries()) {
                signal.throwIfAborted()
                const refs = PreviewAssets.refs(entry)
                const progress = (step: string, count: number): void => {
                    transfer.status = `${index + 1}/${entries.length} · ${entry.name} · ${step} ${count}/${refs.length}`
                    progressLabel.textContent = transfer.status
                    if (count === 0) {refreshCard()}
                }
                progress("Loading", 0)
                const preset = entry.preset.unwrapOrNull()
                if (isDefined(preset)) {
                    await PresetApplication.fetchBytes(preset.uuid, preset.source)
                    if (preset.source !== "user" && !await OpenPresetAPI.get().cached(UUID.parse(preset.uuid))) {
                        throw new Error("Preset could not be stored")
                    }
                }
                await PreviewAssets.load(service, entry, signal, 1, count => progress("Loading", count))
                for (const [position, ref] of refs.entries()) {
                    signal.throwIfAborted()
                    await PreviewAssets.verify(service, ref, signal)
                    progress("Checking", position + 1)
                }
                signal.throwIfAborted()
                LibraryPins.pin(entry.key, refs.map(AssetCache.keyOf))
                verified.add(entry.key)
                storedKeys.add(entry.key)
                LibraryPins.pin("pending-jobs", entries.slice(index + 1).map(item => item.key))
                if (dialog.open) {renderBrief(entry)}
            }
            transfer.status = "Download complete"
        }
        const start = (entries: ReadonlyArray<DeviceEntry>): void => {
            if (transfer.busy) {return}
            download(entries).catch(reason => {
                if (!transfer.controller.signal.aborted) {console.warn(reason)}
                transfer.status = transfer.controller.signal.aborted ? (LibraryPins.saved("pending-jobs").length > 0 ? "Paused" : "Cancelled") : "Download failed. Check storage and retry."
            }).finally(() => {
                transfer.busy = false
                refreshCard()
            })
        }
        const removeOffline = async (entry: DeviceEntry): Promise<void> => {
            if (!await RuntimeNotifier.approve({headline: "Remove offline copy?",
                message: "Files used by projects or other pinned instruments will be kept.", approveText: "Remove"})) {return}
            const before = LibraryPins.saved(entry.key)
            verified.delete(entry.key)
            LibraryPins.release(entry.key)
            const result = await service.assetCache.clear(PreviewAssets.refs(entry)).catch(reason => {
                LibraryPins.pin(entry.key, before)
                throw reason
            })
            storedKeys.delete(entry.key)
            transfer.status = `Removed ${result.removed.length}, kept ${result.skipped.length}, failed ${result.failed.length}`
            refreshCard()
        }
        const cacheAction = (entry: DeviceEntry): Nullable<HTMLElement> => {
            const pending = LibraryPins.saved("pending-jobs")
            if (PreviewAssets.files(entry).isEmpty() && !transfer.busy && !preview.failed && pending.length === 0) {return null}
            const refs = PreviewAssets.refs(entry)
            const saved = LibraryPins.saved(entry.key)
            const pinned = saved.length > 0
            const changed = pinned && (saved.length !== refs.length || refs.some(ref => !saved.includes(AssetCache.keyOf(ref))))
            const label = changed ? "Update available" : pinned ? verified.has(entry.key) ? "Offline" : "Pinned · verify to check files"
                : storedKeys.has(entry.key) || entry.download.isEmpty() ? "Cached locally" : "Cloud"
            const action = (label: string, run: Exec) =>
                <Button lifecycle={cardLifecycle} appearance={{color: Colors.shadow, framed: true}} onClick={run}>{label}</Button>
            const folder = entry.preset.unwrapOrNull()?.folder
            const group = visible.filter(item => PreviewAssets.files(item).nonEmpty() && (isDefined(folder)
                ? item.preset.unwrapOrNull()?.folder === folder : item.kind === entry.kind))
            const {active, queued, failed, shared} = PreviewAssets.queue.stats
            const {networkMs, bytes, retries, decodeMs} = LibraryAudio.stats
            const rate = networkMs > 0 ? Bytes.toString(Math.round(bytes * 1000 / networkMs)) : "0 B"
            return <div className="actions">
                <span>{label} {transfer.free}</span>
                {transfer.busy ? progressLabel : <span>{transfer.status}</span>}
                {transfer.busy && action("Pause", () => transfer.controller.abort())}
                {!transfer.busy && pending.length > 0 && action("Resume", () => {
                    const entries = DeviceCatalog.entriesFor(slot, sources.getValue()).filter(item => pending.includes(item.key))
                    if (entries.length === pending.length) {start(entries)}
                    else {RuntimeNotifier.notify({message: "Open the original library to resume.", icon: "Info"})}
                })}
                {pending.length > 0 && action("Cancel download", () => {
                    transfer.controller.abort()
                    LibraryPins.release("pending-jobs")
                    transfer.status = "Cancelled"
                    refreshCard()
                })}
                {!transfer.busy && pending.length === 0 && refs.length > 0 && action(pinned ? "Verify / update" : "Save offline", () => start([entry]))}
                {!transfer.busy && pinned && action("Remove offline copy", () => removeOffline(entry).catch(console.warn))}
                {!transfer.busy && pending.length === 0 && group.length > 1 && action(`Download matching (${group.length})`, () => {
                    const size = group.reduce((total, item) => total + item.download.mapOr(file => file.size, 0), 0)
                    RuntimeNotifier.approve({headline: "Download matching instruments?",
                        message: `${group.length} instruments · ${Bytes.toString(size)} listed size. ${transfer.free}`,
                        approveText: "Download"}).then(ok => {if (ok) {start(group)}}).catch(console.warn)
                })}
                {preview.failed && action("Retry preview", refreshKeys)}
                <details><summary>Cache limits</summary>
                    <div>Preset RAM (MB)
                        <NumberInput lifecycle={cardLifecycle} model={presetBudget} maxChars={3}
                                     guard={{guard: value => Math.min(256, Math.max(0, Math.round(value)))}}/>
                    </div>
                    <div>Unused automatic cache (MB, 0 keeps all)
                        <NumberInput lifecycle={cardLifecycle} model={diskBudget} maxChars={6}
                                     guard={{guard: value => Math.max(0, Math.round(value))}}/>
                    </div>
                    {action("Apply cache limit", () => trimCache().catch(console.warn))}
                </details>
                <details><summary>Loading details</summary>
                    <span>{`Preset hits ${LibraryCache.stats.hits} · misses ${LibraryCache.stats.misses} · RAM ${Bytes.toString(LibraryCache.stats.ramBytes)} · `}</span>
                    <span>{`Last preview ${preview.elapsed} ms · ${active} active · ${queued} queued · ${shared} shared · ${failed} failed`}</span>
                    <span>{` · ${Bytes.toString(bytes)} transferred · ${rate}/s per transfer · ${retries} retries · ${Math.round(decodeMs)} ms decoding`}</span>
                </details>
            </div>
        }
        lifecycle.own(Terminable.create(() => {
            preview.controller.abort()
            transfer.controller.abort()
        }))
        navigator.storage?.estimate().then(({quota, usage}) => {
            if (isDefined(quota) && isDefined(usage)) {transfer.free = `${Bytes.toString(Math.max(0, quota - usage))} free`}
            refreshCard()
        }).catch(console.warn)
        const renderCard = (): void => {
            cardLifecycle.terminate()
            const entry = selected.unwrapOrNull()
            if (!isDefined(entry)) {
                card.replaceChildren(<p className="placeholder">{hintOf(slot)}</p>)
                return
            }
            const loading = audition.loading.getValue() || preview.loading
            const parts: ReadonlyArray<Nullable<Node>> = [
                <h2>{entry.name}</h2>,
                loading ? previewLabel : <span className="caption">{preview.failed ? "Preview failed" : entry.caption}</span>,
                entry.description.length > 0 ? <p className="description">{entry.description}</p> : null,
                entry.facts.length > 0 ? (
                    <div className="facts">
                        {entry.facts.map(({label, value}) => [<span>{label}</span>, <span>{value}</span>])}
                    </div>
                ) : null,
                entry.tags.length > 0 ? (
                    <div className="tags">
                        {entry.tags.map(tag => <button className="tag" onclick={() => searchText.setValue(tag)}>{tag}</button>)}
                    </div>
                ) : null,
                cacheAction(entry),
                entry.preset.mapOr(preset => preset.source === "user" ? presetActions(preset) : null, null)
            ]
            card.replaceChildren(...parts.filter(isDefined))
        }
        const cardLifecycle = lifecycle.own(new Terminator())
        const presetCommands = (preset: PresetEntry): ReadonlyArray<PresetCommand> => {
            const presets = service.presets
            return [
                {label: "Edit…", run: () => presets.editPreset(preset)},
                {label: "Duplicate", run: () => presets.duplicatePreset(preset)},
                {label: "Delete", run: () => presets.deletePreset(preset)},
                {label: "Save to Disk…", run: () => presets.savePresetToDisk(preset)},
                {label: "Save for Community…", run: () => presets.savePresetForCommunity(preset)}
            ]
        }
        const presetActions = (preset: PresetEntry): HTMLElement => {
            return (
                <div className="actions">
                    {presetCommands(preset).map(({label, run}) => (
                        <Button lifecycle={cardLifecycle} onClick={() => run().catch(console.warn)}
                                appearance={{color: Colors.shadow, framed: true}}>{label}</Button>
                    ))}
                </div>
            )
        }
        const elementOf = (entry: DeviceEntry): HTMLElement => {
            const existing = elements.get(entry.key)
            if (isDefined(existing)) {return existing}
            const badge = badgeOf[entry.kind]
            const bundle: HTMLElement = (
                <span className="bundle">{entry.bundle.mapOr(bundle => <Icon symbol={bundleOf[bundle].icon}/>, null)}</span>
            )
            entry.bundle.ifSome(kind => lifecycle.own(TextTooltip.default(bundle, () => bundleOf[kind].text)))
            const brief: HTMLElement = <span className="brief"/>
            briefs.set(entry.key, brief)
            const element: HTMLElement = (
                <div className="entry" onclick={() => choose(entry)} ondblclick={() => approve().catch(console.warn)}>
                    {entry.iconUrl.match({
                        none: () => <div className="icon"><Icon symbol={entry.icon}/></div>,
                        some: url => <div className="icon external"><img src={url} alt=""/></div>
                    })}
                    <span className="name">{entry.name}</span>
                    {brief}
                    {bundle}
                    <span className="badge">{isDefined(badge) ? <Icon symbol={badge}/> : null}</span>
                </div>
            )
            entry.preset.ifSome(preset => {
                if (preset.source !== "user") {return}
                lifecycle.own(ContextMenu.subscribe(element, collector => collector.addItems(...presetCommands(preset)
                    .map(({label, run}) => MenuItem.default({label}).setTriggerProcedure(() => run().catch(console.warn))))))
            })
            elements.set(entry.key, element)
            renderBrief(entry)
            return element
        }
        const needsLoad = (entry: DeviceEntry): boolean =>
            DeviceCatalog.exceedsLimit(entry, autoLoadLimit.getValue()) && !storedKeys.has(entry.key) && !requestedKeys.has(entry.key)
        const isSelected = (entry: DeviceEntry): boolean => selected.mapOr(({key}) => key === entry.key, false)
        const renderBrief = (entry: DeviceEntry): void => {
            const brief = briefs.get(entry.key)
            if (!isDefined(brief)) {return}
            const loading = loadingKeys.has(entry.key)
            const offersLoad = !loading && isSelected(entry) && needsLoad(entry)
            brief.classList.toggle("missing", !loading && !offersLoad && entry.brief.length === 0)
            brief.classList.toggle("offers-load", offersLoad)
            brief.replaceChildren(loading ? "Loading..." : offersLoad
                ? <button className="load" onclick={(event: MouseEvent) => {
                    event.stopPropagation()
                    pick(entry)
                }}>{entry.download.mapOr(({size}) => size > 0 ? `Load ${Bytes.toString(size)}` : "Load", "Load")}</button>
                : entry.brief.length > 0 ? entry.brief : "No description")
        }
        const markSelection = (): void => {
            elements.forEach((element, key) =>
                element.classList.toggle("selected", selected.mapOr(entry => entry.key === key, false)))
            visible.forEach(renderBrief)
        }
        const ready = {value: false}
        const render = (): void => {
            if (!ready.value) {
                rows.replaceChildren(<div className="loading"><ThreeDots/></div>)
                return
            }
            const query = searchText.getValue().trim()
            const entries = DeviceCatalog.entriesFor(slot, sources.getValue())
            visible.splice(0, visible.length, ...entries
                .filter(entry => isVisible(entry) && matches(entry, query) && DeviceTags.accepts(tagName.getValue(), entry.tags))
                .toSorted(query.length > 0 ? byRelevance(query) : () => 0))
            count.textContent = `${visible.length} / ${entries.length}`
            rows.replaceChildren(...visible.map(elementOf))
            if (visible.length === 0) {rows.appendChild(<span className="empty">Nothing matches.</span>)}
            markSelection()
            if (!selected.mapOr(entry => visible.some(({key}) => key === entry.key), false)) {pendingPick.terminate()}
            if (query.length > 0 && visible.length === 1 && !cancelledKeys.has(visible[0].key)
                && !selected.mapOr(entry => entry.key === visible[0].key, false)) {
                choose(visible[0])
            }
        }
        const select = (entry: DeviceEntry): void => {
            selected.wrap(entry)
            elementOf(entry).scrollIntoView({block: "nearest"})
        }
        const pendingPick = lifecycle.own(new Terminator())
        const pick = (entry: DeviceEntry): void => {
            pendingPick.terminate()
            select(entry)
            const large = DeviceCatalog.isLarge(entry)
            if (large) {
                requestedKeys.add(entry.key)
                loadingKeys.add(entry.key)
                renderBrief(entry)
            }
            audition.pick(entry).then(cancelled => {
                if (large) {
                    loadingKeys.delete(entry.key)
                    if (!audition.applied.mapOr(({key}) => key === entry.key, false)) {requestedKeys.delete(entry.key)}
                    renderBrief(entry)
                }
                if (!cancelled) {return}
                cancelledKeys.add(entry.key)
                audition.applied.match({none: () => selected.clear(), some: select})
            })
        }
        const choose = (entry: DeviceEntry): void => {
            if (needsLoad(entry)) {
                pendingPick.terminate()
                select(entry)
            } else {
                pick(entry)
            }
        }
        const step = (delta: number): void => {
            if (visible.length === 0) {return}
            const index = selected.mapOr(entry => visible.findIndex(({key}) => key === entry.key), -1)
            const next = index < 0 ? (delta > 0 ? 0 : visible.length - 1) : Math.max(0, Math.min(visible.length - 1, index + delta))
            if (next === index) {return}
            const entry = visible[next]
            select(entry)
            pendingPick.terminate()
            pendingPick.own(Runtime.scheduleTimeout(() => choose(entry), PickDelayMs))
        }
        const approve = async (): Promise<void> => {
            selected.ifSome(entry => {
                if (pendingPick.nonEmpty() || (needsLoad(entry) && !audition.applied.mapOr(({key}) => key === entry.key, false))) {
                    pick(entry)
                }
            })
            await audition.approve()
            approved.value = true
            dialog.close("approve")
        }
        const togglePlayback = (): void => {
            const {engine} = service
            if (engine.isPlaying.getValue()) {engine.stop()} else {engine.play()}
        }
        const {captureDevices, userEditingManager, boxAdapters, liveStreamReceiver} = service.project
        const armedBefore = new Set(captureDevices.allCaptures().filter(capture => capture.armed.getValue()))
        const notes = lifecycle.own(new NoteStreamReceiver(liveStreamReceiver))
        const noteBinding = lifecycle.own(new Terminator())
        const layers = new Map<number, Array<PreviewKeys.Layer>>()
        const available = new DefaultObservableValue<ReadonlySet<number>>(new Set())
        const targetHost = () => (slot.type === "new-instrument"
            ? userEditingManager.audioUnit.get().map(vertex => boxAdapters.adapterFor(vertex.box, Devices.isHost))
            : Option.wrap(slot.host))
        const refreshKeys = (): void => {
            lookahead.terminate()
            preview.controller.abort()
            preview.controller = new AbortController()
            preview.failed = false
            previewLabel.textContent = "Loading instrument…"
            preview.started = performance.now()
            const generation = ++preview.generation
            preview.loading = false
            layers.clear()
            available.setValue(new Set())
            if (audition.loading.getValue() || !DeviceSlot.takesNotes(slot)) {return}
            const entry = selected.unwrapOrNull()
            if (isDefined(entry) && !audition.applied.mapOr(applied => applied.key === entry.key,
                entry.kind === "device" && currentKey.contains(entry.deviceKey))) {return}
            const input = targetHost().flatMap(host => host.inputAdapter).unwrapOrNull()
            if (!isDefined(input)) {return}
            const keys = new Set<number>()
            const loads = new Set<SampleLoader>()
            const pad = DeviceSlot.padKey(slot)
            if (input instanceof PlayfieldDeviceBoxAdapter) {
                for (const cell of input.cells.adapters()) {
                    cell.inputAdapter.ifSome(device => {
                        const pitch = cell.indexField.getValue()
                        if (pad.nonEmpty() && !pad.contains(pitch)) {return}
                        if (device instanceof NanoDeviceBoxAdapter) {
                            device.file().ifSome(file => {
                                loads.add(file.getOrCreateLoader())
                                keys.add(pitch)
                            })
                        } else {
                            if (device instanceof SamplerDeviceBoxAdapter) {
                                for (const zone of device.zones.adapters()) {
                                    zone.file().ifSome(file => {
                                        loads.add(file.getOrCreateLoader())
                                        const {enabled, keyLow, keyHigh} = zone.box
                                        const key = cell.box.key.getValue()
                                        if (enabled.getValue() && keyLow.getValue() <= key && key <= keyHigh.getValue()) {
                                            keys.add(pitch)
                                        }
                                    })
                                }
                            } else {keys.add(pitch)}
                        }
                    })
                }
            } else if (input instanceof SamplerDeviceBoxAdapter) {
                for (const zone of input.zones.adapters()) {
                    zone.file().ifSome(file => {
                        loads.add(file.getOrCreateLoader())
                        const {enabled, keyLow, keyHigh, velocityLow, velocityHigh} = zone.box
                        if (!enabled.getValue() || velocityHigh.getValue() < 1) {return}
                        const layer = {name: file.box.fileName.getValue(), low: velocityLow.getValue(), high: velocityHigh.getValue()}
                        const first = pad.unwrapOrElse(keyLow.getValue())
                        const last = pad.unwrapOrElse(keyHigh.getValue())
                        for (let pitch = first; pitch <= last; pitch++) {
                            keys.add(pitch)
                            const mapped = layers.get(pitch) ?? []
                            mapped.push(layer)
                            layers.set(pitch, mapped)
                        }
                    })
                }
            } else {
                if (input instanceof NanoDeviceBoxAdapter) {
                    if (input.file().isEmpty()) {return}
                    input.file().ifSome(file => loads.add(file.getOrCreateLoader()))
                }
                if (pad.nonEmpty()) {keys.add(pad.unwrap())}
                else {PreviewKeys.addRange(keys, 0, 127)}
            }
            preview.loading = loads.size > 0 || (isDefined(entry) && PreviewAssets.files(entry).nonEmpty())
            const total = isDefined(entry) ? PreviewAssets.refs(entry).length : 0
            const assets = isDefined(entry) ? PreviewAssets.load(service, entry, preview.controller.signal, 0, count => {
                if (generation === preview.generation) {previewLabel.textContent = `Loading samples ${count}/${total}`}
            }) : Promise.resolve()
            const pending = [assets, ...Array.from(loads, loader => PreviewAssets.ready(loader))]
            const {signal} = preview.controller
            const engineReady = Promise.all(pending).then(async () => {
                signal.throwIfAborted()
                if (!preview.loading) {return}
                previewLabel.textContent = "Preparing playback…"
                const deadline = AbortSignal.any([signal, AbortSignal.timeout(30000)])
                await new Promise<void>((resolve, reject) => {
                    const abort = (): void => reject(deadline.reason)
                    deadline.addEventListener("abort", abort, {once: true})
                    service.project.engine.queryLoadingComplete().then(ready => {
                        deadline.removeEventListener("abort", abort)
                        if (ready) {resolve()} else {reject(new Error("Audio engine unavailable"))}
                    }, reject)
                })
            })
            PreviewKeys.publish(available, keys, [engineReady]).then(published => {
                if (!published || generation !== preview.generation) {return}
                preview.loading = false
                preview.elapsed = Math.round(performance.now() - preview.started)
                if (isDefined(entry)) {prefetch(entry)}
                if (diskBudget.getValue() > 0) {
                    lookahead.own(Runtime.scheduleTimeout(() => trimCache().catch(console.warn), 15000))
                }
                renderCard()
                if (isDefined(entry) && PreviewAssets.files(entry).nonEmpty()) {
                    PreviewAssets.stored(entry).then(stored => {
                        if (!stored || generation !== preview.generation) {return}
                        storedKeys.add(entry.key)
                        renderCard()
                        renderBrief(entry)
                    }).catch(console.warn)
                }
            }, reason => {
                if (generation !== preview.generation) {return}
                preview.controller.abort()
                preview.loading = false
                preview.failed = true
                renderCard()
                console.warn(reason)
                RuntimeNotifier.notify({message: "Preview unavailable. Some samples failed to load.", icon: "Warning"})
            })
        }
        const armEditing = (): void => targetHost().ifSome(host => {
            const audioUnit = host.audioUnitBoxAdapter()
            noteBinding.terminate()
            noteBinding.own(notes.bind(liveStreamReceiver, audioUnit.address))
            captureDevices.get(audioUnit.uuid)
                .ifSome(target => captureDevices.allCaptures().forEach(capture => capture.armed.setValue(capture === target)))
        })
        const piano: Nullable<HTMLElement> = DeviceSlot.takesNotes(slot)
            ? <DevicePiano layers={layers} available={available} lifecycle={lifecycle} notes={notes} playedKey={DeviceSlot.padKey(slot)}/> : null
        const onKeyDown = (event: KeyboardEvent): void => {
            const typing = Events.isTextInput(event.target) && searchText.getValue().length > 0
            if (event.code === "ArrowDown" || event.code === "ArrowUp") {
                step(event.code === "ArrowDown" ? 1 : -1)
            } else if (event.code === "Enter" || event.code === "NumpadEnter") {
                if (pendingPick.isEmpty() && searchText.getValue().trim().length > 0 && visible.length > 0
                    && !audition.applied.mapOr(entry => visible.some(({key}) => key === entry.key), false)) {
                    pick(visible[0])
                }
                approve().catch(console.warn)
            } else if (event.code === "Space" && !typing) {
                togglePlayback()
            } else {
                return
            }
            event.preventDefault()
            event.stopPropagation()
        }
        const content: HTMLElement = (
            <div className={className} style={{"--color": color.toString()}}>
                <div className="filter-bar">
                    <div className="toggles">
                        {toggle(filter.showStock, `Show what comes from the ${Branding.ProjectName} cloud`, IconSymbol.CloudFolder)}
                        {toggle(filter.showUser, "Show what is stored on this device", IconSymbol.UserFolder)}
                        <div className="separator"/>
                        {toggle(filter.showPresets, "Show presets", IconSymbol.Folder)}
                        {toggle(filter.showScripts, "Show community scripts", IconSymbol.Code)}
                        {toggle(filter.showWclaps, "Show WebCLAP plugins", IconSymbol.WebClap)}
                        {category === "instrument" && toggle(filter.showSoundfonts, "Show soundfonts", IconSymbol.SoundFont)}
                    </div>
                    <div className="query">
                        {search}
                        {count}
                    </div>
                </div>
                {tagList}
                {list}
                {card}
                {piano}
            </div>
        )
        const autoLoadField: HTMLElement = (
            <div style={{display: "flex", alignItems: "center", columnGap: "0.5em", color: Colors.shadow.toString()}}>
                <span>Auto load up to</span>
                <NumberInput lifecycle={lifecycle} model={autoLoadLimit} maxChars={4} guard={{guard: value => Math.max(0, Math.round(value))}}/>
                <span>MB</span>
            </div>
        )
        const dialog: HTMLDialogElement = (
            <Dialog headline={headlineOf(slot)}
                    icon={IconSymbol.Add}
                    cancelable={true}
                    growWidth={true}
                    leading={
                        <div style={{display: "flex", alignItems: "center", columnGap: "1em"}}>
                            {isDefined(piano) && <MidiAccessButton lifecycle={lifecycle} style={{fontSize: "16px"}}/>}
                            {autoLoadField}
                        </div>
                    }
                    style={{width: "min(78em, 90vw)", minWidth: "min-content", height: "min(30em, 70vh)"}}
                    buttons={[
                        {text: "Cancel", onClick: () => dialog.close()},
                        {text: "Ok", primary: true, onClick: () => {approve().catch(console.warn)}}
                    ]}>
                <div style={{height: "1em"}}/>
                {content}
            </Dialog>
        )
        lifecycle.ownAll(
            Events.subscribe(dialog, "keydown", onKeyDown),
            searchText.subscribe(render),
            tagName.subscribe(render),
            tagName.subscribe(renderTags),
            sources.subscribe(renderTags),
            filter.showStock.subscribe(render),
            filter.showUser.subscribe(render),
            filter.showPresets.subscribe(render),
            filter.showScripts.subscribe(render),
            filter.showWclaps.subscribe(render),
            filter.showSoundfonts.subscribe(render),
            ...Object.values(filter).map(model => model.subscribe(renderTags)),
            sources.subscribe(render),
            service.presets.userIndex.subscribe(() => sources.setValue({...sources.getValue(), presets: service.presets.presets()})),
            service.presets.cloudIndex.subscribe(() => sources.setValue({...sources.getValue(), presets: service.presets.presets()})),
            selected.subscribe(() => {
                markSelection()
                refreshKeys()
                renderCard()
            }),
            available.subscribe(() => {
                if (!isDefined(piano) || !dialog.open) {return}
                if (available.getValue().size > 0) {armEditing()}
                else {captureDevices.allCaptures().forEach(capture => capture.armed.setValue(false))}
            }),
            audition.loading.subscribe(() => {
                refreshKeys()
                renderCard()
            }),
            Terminable.create(() => {preview.generation++}),
            autoLoadLimit.subscribe(() => {
                selected.ifSome(entry => {
                    if (DeviceCatalog.isLarge(entry) && !needsLoad(entry) && !storedKeys.has(entry.key)
                        && !requestedKeys.has(entry.key)) {pick(entry)}
                })
                visible.forEach(renderBrief)
            }),
            service.projectProfileService.subscribe(() => dialog.close()),
            audition.subscribeInvalidated(() => {
                RuntimeNotifier.notify({message: "Another participant changed what you were previewing.", icon: "Info"})
                dialog.close()
            })
        )
        render()
        renderTags()
        renderCard()
        Promise.all([
            service.presets.cloudReady,
            CommunityAPI.get().scripts().then(index => index.scripts, (reason: unknown) => {
                console.warn(reason)
                return []
            }),
            SpotlightCreate.wclaps(),
            category === "instrument" ? DeviceCatalog.loadSoundfonts() : Promise.resolve([])
        ]).then(([_, scripts, wclaps, soundfonts]) => {
            if (!dialog.open) {return}
            ready.value = true
            sources.setValue({presets: service.presets.presets(), scripts, wclaps, soundfonts})
            Promise.all(DeviceCatalog.entriesFor(slot, sources.getValue())
                .filter(DeviceCatalog.isLarge)
                .map(entry => entry.download.unwrap().stored()
                    .then(stored => {if (stored) {storedKeys.add(entry.key)}}, (reason: unknown) => console.warn(reason))))
                .then(() => {if (dialog.open) {visible.forEach(renderBrief); renderCard()}})
            currentKey.ifSome(key => Option.wrap(visible.find(entry => entry.kind === "device" && entry.deviceKey === key))
                .ifSome(select))
        })
        dialog.addEventListener("close", () => {
            if (!approved.value) {audition.cancel()}
            if (isDefined(piano)) {captureDevices.allCaptures().forEach(capture => capture.armed.setValue(armedBefore.has(capture)))}
            lifecycle.terminate()
        }, {once: true})
        Surface.get().body.appendChild(dialog)
        dialog.showModal()
        refreshKeys()
        lifecycle.own(followLayout(dialog, list))
        search.focus()
        search.querySelector("input")?.select()
    }
}
