import {ProjectPosition} from "@/service/ProjectPosition"
import {WorkspacePreferences} from "@/ui/workspace/WorkspacePreferences"
import {AudioHealth} from "@/audio/AudioHealth"
import {DevReload} from "@/service/DevReload"
import {
    asInstanceOf,
    DefaultObservableValue,
    Errors,
    Func,
    int,
    isAbsent,
    isDefined,
    isNull,
    MutableObservableOption,
    ObservableOption,
    ObservableValue,
    Optional,
    Notifier,
    Nullable,
    Observer,
    Option,
    Provider, Exec, Procedure,
    RuntimeNotifier,
    RuntimeSignal,
    safeRead,
    Subscription,
    Terminable,
    Terminator,
    tryCatch,
    UUID
} from "@opendaw/lib-std"
import {ChainedSampleProvider, ChainedSoundfontProvider, ChainedWclapProvider, TrafficMeter} from "@opendaw/studio-p2p"
import {populateStudioMenu} from "@/service/StudioMenu"
import {Snapping} from "@/ui/timeline/Snapping.ts"
import {TrackGrouping} from "@/ui/timeline/tracks/audio-unit/TrackGrouping"
import {PanelContents} from "@/ui/workspace/PanelContents.tsx"
import {createPanelFactory} from "@/ui/workspace/PanelFactory.tsx"
import {Spotlight} from "@/ui/spotlight/Spotlight"
import {Workspace} from "@/ui/workspace/Workspace.ts"
import {TimelineTool} from "@/ui/timeline/TimelineTool"
import {TimeSelection} from "@/ui/timeline/TimeSelection"
import {BrowseScope} from "@/ui/browse/BrowseScope"
import {ModulatorReveal} from "@/ui/modulation/ModulatorReveal.ts"
import {GrooveReveal} from "@/ui/grooves/GrooveReveal"
import {panelTab} from "@/ui/grooves/PanelTabs"
import {PanelType} from "@/ui/workspace/PanelType.ts"
import {Dialogs} from "@/ui/components/dialogs.tsx"
import {BuildInfo} from "@/BuildInfo.ts"
import {SamplePlayback} from "@/service/SamplePlayback"
import {SampleEditorService} from "@/service/SampleEditorService"
import {ScreenRecorder} from "@/service/ScreenRecorder"
import {ProjectProfileService} from "./ProjectProfileService"
import {ProjectReload} from "./ProjectReload"
import {StudioNavigation} from "./StudioNavigation"
import {StudioSignal} from "./StudioSignal"
import {AudioOutputDevice} from "@/audio/AudioOutputDevice"
import {FooterLabel} from "@/service/FooterLabel"
import {PPQN} from "@opendaw/lib-dsp"
import {AnimationFrame, Browser, ConsoleCommands, Dragging, Files} from "@opendaw/lib-dom"
import {Promises, Runtime} from "@opendaw/lib-runtime"
import {DawProjectClaps} from "./DawProjectClaps"
import {ExportConfiguration, InstrumentFactories, SampleLoader} from "@opendaw/studio-adapters"
import {Address} from "@opendaw/lib-box"
import {
    AssetCache,
    AudioContentFactory,
    AudioContexts,
    AudioMaterialAnalyzer,
    AudioWorklets,
    EngineWorklet,
    CloudAuthManager,
    DawProjectService,
    EngineFacade,
    ExternalLib,
    FilePickerAcceptTypes,
    GlobalSampleLoaderManager,
    GlobalSoundfontLoaderManager,
    Project,
    ProjectEnv,
    ProjectMeta,
    ProjectProfile,
    ProjectSignals,
    ProjectStorage,
    Recovery,
    RestartWorklet,
    SampleService,
    SoundfontService,
    StudioPreferences,
    TemplateStorage,
    TimelineRange,
    WasmBpmDetector
} from "@opendaw/studio-core"
import {ProjectDialogs} from "@/project/ProjectDialogs"
import {PresetService} from "@/ui/browse/PresetService"
import {AudioFileBox, AudioUnitBox} from "@opendaw/studio-boxes"
import {WasmEngine} from "@opendaw/studio-core-wasm"
import {AudioUnitType} from "@opendaw/studio-enums"
import {Surface} from "@/ui/surface/Surface"
import {SoftwareMIDIPanel} from "@/ui/software-midi/SoftwareMIDIPanel"
import {Mixdowns} from "@/service/Mixdowns"
import {ShadertoyState} from "@/ui/shadertoy/ShadertoyState"
import {CodeEditorState} from "@/ui/code-editor/CodeEditorState"
import {CompositeOverviewState} from "@/ui/composite-overview/CompositeOverviewState"
import {RoomAwareness} from "@/service/RoomAwareness"
import {MidiAccessOnLoad} from "@/service/MidiAccessOnLoad"
import {ArmedCaptures} from "@/service/ArmedCaptures"
import {ChatService} from "@/chat/ChatService"
import {CallService} from "@/call/CallService"
import {FollowService} from "@/follow/FollowService"
import type {AgentConnection} from "@/script/AgentConnection"
import {StudioAssetCache} from "@/storage/StudioAssetCache"

/**
 * I am just piling stuff after stuff in here to boot the environment.
 * I suppose this gets cleaned up sooner or later.
 */

const range = new TimelineRange({padding: 12})
range.minimum = PPQN.fromSignature(3, 8)
range.maxUnits = PPQN.fromSignature(128, 1)
range.showUnitInterval(0, PPQN.fromSignature(9, 1))

const snapping = new Snapping(range)

// The offline analyzer (transient descriptors, tempo, material features) the core worker instantiates once.
const STRETCH_WASM_URL = `${import.meta.env.BASE_URL}wasm-engine/wasm/stretch_wasm.wasm`

export class StudioService implements ProjectEnv {
    readonly storeArmed = true
    readonly layout = {
        screen: new DefaultObservableValue<Nullable<Workspace.ScreenKeys>>("default"),
        browseScope: new DefaultObservableValue<BrowseScope>(BrowseScope.Samples)
    } as const
    readonly timeline = {
        range,
        snapping,
        clips: {
            count: new DefaultObservableValue(3),
            columns: new DefaultObservableValue(8),
            scroll: new DefaultObservableValue(0),
            visible: StudioPreferences.createMutableObservableValue("timeline", "clips")
        },
        followCursor: StudioPreferences.createMutableObservableValue("timeline", "follow-cursor"),
        tool: new DefaultObservableValue<TimelineTool>("pointer"),
        timeSelection: new MutableObservableOption<TimeSelection>(),
        revealAudioUnit: new Notifier<UUID.Bytes>(),
        primaryVisibility: {
            markers: StudioPreferences.createMutableObservableValue("timeline", "markers"),
            tempo: StudioPreferences.createMutableObservableValue("timeline", "tempo"),
            signature: StudioPreferences.createMutableObservableValue("timeline", "signature"),
            key: StudioPreferences.createMutableObservableValue("timeline", "key"),
            chords: StudioPreferences.createMutableObservableValue("timeline", "chords")
        }
    } as const
    menu = populateStudioMenu(this)
    readonly panelLayout = new PanelContents(createPanelFactory(this))
    readonly spotlight = new Spotlight(this)
    readonly samplePlayback: SamplePlayback
    readonly assetCache: AssetCache
    readonly sampleEditor: SampleEditorService
    readonly recovery = new Recovery(() => this.#projectProfileService.getValue(), this)
    readonly recoveryReady: Promise<void>
    readonly engine = new EngineFacade()
    readonly #playbackReady = new DefaultObservableValue(false)
    get playbackReady(): ObservableValue<boolean> {return this.#playbackReady}
    readonly engineErrors = new Notifier<Event>()
    readonly presets = new PresetService(this)
    readonly #agentConnection = new MutableObservableOption<AgentConnection>()
    #loadingAgentConnection: Optional<Promise<AgentConnection>>
    readonly materialAnalyzer = new AudioMaterialAnalyzer(STRETCH_WASM_URL)
    readonly screenRecorder: ScreenRecorder

    readonly #softwareKeyboardLifeCycle = new Terminator()
    readonly #signals = new Notifier<StudioSignal>()
    readonly #projectProfileService: ProjectProfileService
    readonly #navigation: StudioNavigation
    readonly #sampleService: SampleService
    readonly #soundfontService: SoundfontService

    readonly #activeCodeEditor: MutableObservableOption<CodeEditorState> = new MutableObservableOption()
    readonly #roomAwareness = new DefaultObservableValue<Nullable<RoomAwareness>>(null)
    readonly #trafficMeter = new DefaultObservableValue<Nullable<TrafficMeter>>(null)
    readonly #chatService = new MutableObservableOption<ChatService>()
    readonly #callService = new MutableObservableOption<CallService>()
    readonly #followService = new MutableObservableOption<FollowService>()

    #shadertoyState: Option<ShadertoyState> = Option.None
    #factoryFooterLabel: Option<Provider<FooterLabel>> = Option.None
    regionModifierInProgress: boolean = false

    constructor(readonly audioContext: AudioContext,
                readonly audioWorklets: AudioWorklets,
                private readonly audioModulesReady: ReturnType<typeof Promises.tryCatch<void>>,
                readonly firstWorkspacePaint: Promise<void>,
                readonly audioDevices: AudioOutputDevice,
                readonly sampleManager: GlobalSampleLoaderManager,
                readonly soundfontManager: GlobalSoundfontLoaderManager,
                readonly chainedSampleProvider: ChainedSampleProvider,
                readonly chainedSoundfontProvider: ChainedSoundfontProvider,
                readonly chainedWclapProvider: ChainedWclapProvider,
                readonly cloudAuthManager: CloudAuthManager,
                readonly buildInfo: BuildInfo) {
        this.#sampleService = new SampleService(audioContext, new WasmBpmDetector(STRETCH_WASM_URL))
        this.screenRecorder = new ScreenRecorder(audioContext, this.engine)
        this.#sampleService.subscribe(([sample, _]) => this.#signals.notify({
            type: "import-sample",
            sample
        }))
        this.#soundfontService = new SoundfontService()
        this.#soundfontService.subscribe(([soundfont, _]) => this.#signals.notify({
            type: "import-soundfont",
            soundfont
        }))
        this.samplePlayback = new SamplePlayback()
        this.assetCache = StudioAssetCache.create(sampleManager, soundfontManager)
        this.sampleEditor = new SampleEditorService(this)
        ModulatorReveal.requested.subscribe(option => option.ifSome(() => {
            if (!this.hasProfile) {return}
            panelTab.setValue("modulators")
            this.switchScreen("modulation")
        }))
        GrooveReveal.requested.subscribe(option => option.ifSome(() => {
            if (!this.hasProfile) {return}
            panelTab.setValue("grooves")
            this.switchScreen("modulation")
        }))
        this.#projectProfileService = new ProjectProfileService({
            env: this,
            sampleService: this.#sampleService, sampleManager: this.sampleManager,
            soundfontService: this.#soundfontService, soundfontManager: this.soundfontManager
        })

        this.#navigation = new StudioNavigation(this.layout.screen, this.#projectProfileService)
        this.#listenProject()
        this.#installConsoleCommands()
        this.#configBeforeUnload()
        this.recoveryReady = this.#checkRecovery().catch(console.warn).finally(() => this.#navigation.finishStartup())
        this.#listenPreferences()
    }

    get sampleRate(): number {return this.audioContext.sampleRate}
    get sampleService(): SampleService {return this.#sampleService}
    get soundfontService(): SoundfontService {return this.#soundfontService}
    get projectProfileService(): ProjectProfileService {return this.#projectProfileService}

    async #showAudioEngineFailure(phase: "startup" | "runtime", fault: unknown): Promise<void> {
        const eventType = fault instanceof Event ? fault.type : undefined
        const detail = safeRead(fault, "error", "message") ?? safeRead(fault, "message") ?? eventType ?? Errors.toString(fault)
        console.error("[openDAW audio] Engine failure", {
            phase,
            eventType,
            detail,
            contextState: this.audioContext.state,
            sampleRate: this.audioContext.sampleRate,
            baseLatencyMs: this.audioContext.baseLatency * 1000,
            outputLatencyMs: this.audioContext.outputLatency * 1000,
            playhead: this.engine.position.getValue(),
            playing: this.engine.isPlaying.getValue(),
            recording: this.engine.isRecording.getValue(),
            transportLocked: this.engine.transportLocked.getValue(),
            peakEngineLoadPercent: this.engine.cpuLoad.getValue()
        }, fault)
        if (fault instanceof Event) {this.engineErrors.notify(fault)}
        if (phase === "runtime") {this.switchScreen(null)}
        this.#playbackReady.setValue(false)
        this.engine.detachWorklet()
        await Dialogs.info({
            headline: "Audio-Engine Error",
            message: `Something went wrong with the audio engine. Refresh the page to try again.

${String(detail)}`,
            okText: "OK",
            cancelable: false
        })
    }

    panicEngine(): void {this.runIfProject(({engine}) => engine.panic())}
    #trial: Option<{ready: Exec, fail: Procedure<unknown>}> = Option.None

    async trialEngine(rollback: Exec): Promise<void> {
        const {promise, resolve, reject} = Promise.withResolvers<void>()
        const trial = {ready: resolve, fail: reject}
        this.#trial = Option.wrap(trial)
        const timeout = window.setTimeout(() => reject(new Error("Engine readiness timed out")), 15000)
        const profile = this.projectProfileService.getValue().unwrap("engine profile")
        const started = tryCatch(() => this.restartEngine())
        if (started.status === "failure") {reject(started.error)}
        const result = await Promises.tryCatch(promise)
        clearTimeout(timeout)
        this.#trial = Option.None
        if (result.status === "rejected") {
            rollback()
            if (this.projectProfileService.getValue().contains(profile) && this.engine.worklet.nonEmpty()
                && !this.engine.isPlaying.getValue() && !this.engine.isRecording.getValue() && !this.screenRecorder.recording.getValue()
                && !profile.project.isRecording() && !profile.project.boxGraph.inTransaction()) {
                this.restartEngine()
            }
            throw result.error
        }
    }

    restartEngine(): void {this.runIfProject(({engine}) => engine.restart())}

    async newProject() {
        if (!await this.#projectProfileService.approveLosingChanges()) {return}
        this.#projectProfileService.setValue(Option.wrap(
            new ProjectProfile(UUID.generate(), Project.new(this), ProjectMeta.init("Untitled"), Option.None)))
    }

    async closeProject() {return this.#navigation.closeProject()}

    async browseLocalProjects(): Promise<void> {
        const {status, value} = await Promises.tryCatch(ProjectDialogs.showBrowseDialog(this))
        if (status === "resolved") {
            const [uuid, meta] = value
            await this.#projectProfileService.load(uuid, meta)
        }
    }

    async exportBundle() {return this.#projectProfileService.exportBundle()}
    async importBundle() {return this.#projectProfileService.importBundle()}
    async deleteProject(uuid: UUID.Bytes, meta: ProjectMeta, mode?: "recoverable" | "permanent"): Promise<void> {
        if (this.#projectProfileService.getValue().ifSome(profile => UUID.equals(profile.uuid, uuid)) === true) {
            await this.closeProject()
        }
        await ProjectStorage.deleteProject(uuid, mode)
        this.#signals.notify({type: "delete-project", meta})
    }

    async deleteTemplate(uuid: UUID.Bytes): Promise<void> {
        const {status} = await Promises.tryCatch(TemplateStorage.deleteTemplate(uuid))
        if (status === "resolved") {
            RuntimeSignal.dispatch(ProjectSignals.StorageUpdated)
        }
    }

    async exportMixdown() {
        return this.#projectProfileService.getValue()
            .ifSome(async (profile) => {
                await this.audioContext.suspend()
                const {status, error} = await Promises.tryCatch(Mixdowns.exportMixdown(profile))
                if (status === "rejected" && !Errors.isAbort(error)) {
                    console.warn(error)
                    RuntimeNotifier.notify({message: "Export failed.", icon: "Warning"})
                }
                AudioContexts.resume(this.audioContext).then()
            })
    }

    async exportStems() {
        return this.#projectProfileService.getValue()
            .ifSome(async (profile) => {
                const {project} = profile
                if (project.rootBox.audioUnits.pointerHub.incoming()
                    .every(({box}) => asInstanceOf(box, AudioUnitBox).type.getValue() === AudioUnitType.Output)) {
                    RuntimeNotifier.notify({message: "No stems to export.", icon: "Info"})
                    return
                }
                const {status: dialogStatus, error: dialogError, value: result} =
                    await Promises.tryCatch(ProjectDialogs.showExportStemsDialog(project))
                if (dialogStatus === "rejected") {
                    if (Errors.isAbort(dialogError)) {return}
                    console.warn(dialogError)
                    RuntimeNotifier.notify({message: "Export failed.", icon: "Warning"})
                    return
                }
                const {configuration, section} = result
                ExportConfiguration.sanitizeExportNamesInPlace(configuration)
                await this.audioContext.suspend()
                const {status, error} = await Promises.tryCatch(Mixdowns.exportStems(profile, configuration, section))
                if (status === "rejected" && !Errors.isAbort(error)) {
                    console.warn(error)
                    RuntimeNotifier.notify({message: "Export failed.", icon: "Warning"})
                }
                AudioContexts.resume(this.audioContext).then()
            })
    }

    async importDawproject() {
        (await DawProjectService.importDawproject(this.sampleService, {resolveClap: DawProjectClaps.resolve}))
            .ifSome(skeleton => this.#projectProfileService
                .setProject(Project.fromSkeleton(this, skeleton), "Dawproject"))
    }

    async exportDawproject() {
        const approved = await Dialogs.approve({
            headline: "Export DAWproject",
            message: "DAWproject is an experimental exchange format by Bitwig.\nDevices and their settings may not survive the conversion, so the exported file is not a reliable copy of your project. Do not use it as a backup. To back up your work or send it to another user, use 'Save Bundle File to Disk...' instead.",
            approveText: "Export"
        })
        if (!approved) {return}
        return this.#projectProfileService.getValue().ifSome(profile => DawProjectService.exportDawproject(profile))
    }

    async importPreset() {await this.presets.loadBundleFromDisk()}

    async importStems(): Promise<void> {
        const fileResult = await Promises.tryCatch(Files.open({types: [FilePickerAcceptTypes.ZipFileType]}))
        if (fileResult.status === "rejected") {return}
        const firstFile = fileResult.value.at(0)
        if (isAbsent(firstFile)) {return}
        const {status, value: JSZip} = await ExternalLib.JSZip()
        if (status === "rejected") {return}
        const zipResult = await Promises.tryCatch(JSZip.loadAsync(await firstFile.arrayBuffer()))
        if (zipResult.status === "rejected") {
            console.warn(zipResult.error)
            RuntimeNotifier.notify({message: "Import failed.", icon: "Warning"})
            return
        }
        const audioEntries = Object.entries(zipResult.value.files)
            .filter(([path, file]) => {
                if (file.dir) {return false}
                const lower = path.toLowerCase()
                if (!lower.endsWith(".wav")) {return false}
                if (lower.startsWith("__macosx/")) {return false}
                const name = path.substring(path.lastIndexOf("/") + 1)
                return !name.startsWith("._")
            })
        if (audioEntries.length === 0) {return}
        if (!this.hasProfile) {
            this.#projectProfileService.setValue(Option.wrap(
                new ProjectProfile(UUID.generate(), Project.new(this), ProjectMeta.init("Untitled"), Option.None)))
        }
        const {editing, boxGraph, api} = this.project
        let aborted = false
        const onCancel = () => {aborted = true}
        let dialog = RuntimeNotifier.progress({headline: "Importing Stems...", cancel: onCancel})
        for (let index = 0; index < audioEntries.length; index++) {
            if (aborted) {break}
            const [path, file] = audioEntries[index]
            const name = path.substring(path.lastIndexOf("/") + 1).replace(/\.wav$/i, "")
            dialog.message = `Importing ${name} (${index + 1}/${audioEntries.length})`
            const arrayBuffer = await file.async("arraybuffer").then(buffer => buffer.slice(0))
            if (aborted) {break}
            const {status, value: sample, error} = await Promises.tryCatch(this.#sampleService.importFile({
                name,
                arrayBuffer
            }))
            if (aborted) {break}
            if (status === "rejected") {
                console.warn(`Failed to import '${name}'`, error)
                dialog.terminate()
                const skip = await RuntimeNotifier.approve({
                    headline: `Failed to import '${name}'`,
                    message: String(error),
                    approveText: "Skip",
                    cancelText: "Cancel Import"
                })
                if (!skip) {break}
                dialog = RuntimeNotifier.progress({headline: "Importing Stems...", cancel: onCancel})
                continue
            }
            const uuid = UUID.parse(sample.uuid)
            await Promises.tryCatch(SampleLoader.loaded(this.sampleManager.getOrCreate(uuid)))
            if (aborted) {break}
            editing.modify(() => {
                const {trackBox, instrumentBox} = api.createInstrument(InstrumentFactories.Tape)
                instrumentBox.label.setValue(name)
                const audioFileBox = boxGraph.findBox<AudioFileBox>(uuid)
                    .unwrapOrElse(() => AudioFileBox.create(boxGraph, uuid, box => {
                        box.fileName.setValue(name)
                        box.startInSeconds.setValue(0)
                        box.endInSeconds.setValue(sample.duration)
                    }))
                AudioContentFactory.createNotStretchedRegion({
                    boxGraph, sample, audioFileBox, position: 0, targetTrack: trackBox
                })
            })
        }
        dialog.terminate()
    }

    runIfProject<R>(procedure: Func<Project, R>): Option<R> {
        return this.#projectProfileService.getValue().map(({project}) => procedure(project))
    }

    get project(): Project {return this.profile.project}
    get optProject(): Option<Project> {return this.projectProfileService.getValue().map(({project}) => project)}
    get profile(): ProjectProfile {return this.#projectProfileService.getValue().unwrap("No profile available")}
    get hasProfile(): boolean {return this.#projectProfileService.getValue().nonEmpty()}

    subscribeSignal<T extends StudioSignal["type"]>(
        observer: Observer<Extract<StudioSignal, { type: T }>>, type: T): Subscription {
        return this.#signals.subscribe(signal => {
            if (signal.type === type) {
                observer(signal as Extract<StudioSignal, { type: T }>)
            }
        })
    }

    switchScreen(key: Nullable<Workspace.ScreenKeys>): void {this.#navigation.switchScreen(key)}

    registerFooter(factory: Provider<FooterLabel>): void {
        this.#factoryFooterLabel = Option.wrap(factory)
    }

    factoryFooterLabel(): Option<Provider<FooterLabel>> {return this.#factoryFooterLabel}

    get roomAwareness(): DefaultObservableValue<Nullable<RoomAwareness>> {return this.#roomAwareness}
    setRoomAwareness(value: Nullable<RoomAwareness>): void {this.#roomAwareness.setValue(value)}
    get trafficMeter(): DefaultObservableValue<Nullable<TrafficMeter>> {return this.#trafficMeter}
    setTrafficMeter(value: Nullable<TrafficMeter>): void {this.#trafficMeter.setValue(value)}
    runNeuralDemux(): Promise<void> {
        return import("@/service/NeuralDemux").then(({NeuralDemux}) => NeuralDemux.run(this)).catch(error => {
            console.warn("Neural Demux failed", error)
            RuntimeNotifier.notify({message: "Neural Demux failed.", icon: "Warning"})
        })
    }

    get agentConnection(): ObservableOption<AgentConnection> {return this.#agentConnection}

    loadAgentConnection(): Promise<AgentConnection> {
        return this.#loadingAgentConnection ??= import("@/script/AgentConnection")
            .then(({AgentConnection}) => {
                const connection = new AgentConnection(this)
                this.#agentConnection.wrap(connection)
                return connection
            })
            .catch(error => {
                this.#loadingAgentConnection = undefined
                throw error
            })
    }

    get chatService(): MutableObservableOption<ChatService> {return this.#chatService}
    get callService(): MutableObservableOption<CallService> {return this.#callService}
    get followService(): MutableObservableOption<FollowService> {return this.#followService}

    get optShadertoyState(): Option<ShadertoyState> {return this.#shadertoyState}
    get activeCodeEditor(): MutableObservableOption<CodeEditorState> {return this.#activeCodeEditor}

    get visibleCodeEditor(): Option<CodeEditorState> {
        const state = this.#activeCodeEditor.unwrapOrNull()
        return isDefined(state) && this.layout.screen.getValue() === this.#screenOf(state) ? Option.wrap(state) : Option.None
    }

    openCodeEditor(state: CodeEditorState): void {
        const existing = this.visibleCodeEditor.unwrapOrNull()
        const previousScreen = isDefined(existing) ? existing.previousScreen ?? state.previousScreen : state.previousScreen
        this.layout.screen.setValue(null)
        if (state.type === "script") {
            const returnTo: Option<CompositeOverviewState> = !isDefined(existing) ? state.returnTo
                : existing.type === "composite" ? Option.wrap(existing)
                    : existing.type === "script" ? existing.returnTo : Option.None
            this.#activeCodeEditor.wrap({...state, previousScreen, returnTo})
        } else {
            this.#activeCodeEditor.wrap({...state, previousScreen})
        }
        this.switchScreen(this.#screenOf(state))
    }

    closeCodeEditor(): void {
        const visible = this.visibleCodeEditor.nonEmpty()
        const current = this.#activeCodeEditor.unwrapOrNull()
        const previousScreen = isDefined(current) ? current.previousScreen : null
        const returnTo: Option<CompositeOverviewState> =
            isDefined(current) && current.type === "script" ? current.returnTo : Option.None
        this.#activeCodeEditor.clear()
        if (visible) {
            // Defer the screen switch to avoid cascading UI updates during synchronous
            // box deletion. Switching the screen triggers DevicePanel re-evaluation which
            // clears mounts before remaining pointerHub onRemoved events have finished.
            queueMicrotask(() => {
                if (returnTo.nonEmpty() && returnTo.unwrap().composite.box.isAttached()) {
                    this.openCodeEditor(returnTo.unwrap())
                } else {
                    this.layout.screen.setValue(previousScreen ?? "default")
                }
            })
        }
    }

    #screenOf(state: CodeEditorState): Workspace.ScreenKeys {
        switch (state.type) {
            case "script":
                return "code"
            case "composite":
                return "layers"
            case "midi-mapping":
                return "midi-mapping"
        }
    }

    resetPeaks(): void {this.#signals.notify({type: "reset-peaks"})}

    revealDevice(uuid: UUID.Bytes): void {this.#signals.notify({type: "reveal-device", uuid})}

    async verifyProject() {
        if (!this.hasProfile) {return}
        const {boxGraph} = this.project
        const result = boxGraph.verifyPointers()
        RuntimeNotifier.notify({message: `Project is okay. All ${result.count} pointers are fine.`, icon: "Checkbox"})
    }

    toggleSoftwareKeyboard(): void {
        if (this.isSoftwareKeyboardVisible()) {
            this.#softwareKeyboardLifeCycle.terminate()
        } else {
            const element = SoftwareMIDIPanel({
                lifecycle: this.#softwareKeyboardLifeCycle,
                service: this
            })
            Surface.get(window).floating.appendChild(element)
            this.#softwareKeyboardLifeCycle.own(Terminable.create(() => element.remove()))
        }
    }

    isSoftwareKeyboardVisible(): boolean {return this.#softwareKeyboardLifeCycle.nonEmpty()}

    #listenProject(): void {
        const lifeTime = new Terminator()
        const observer = (optProfile: Option<ProjectProfile>, remember: boolean) => {
            this.layout.screen.setValue(null)
            this.#activeCodeEditor.clear()
            this.panelLayout.releasePopouts()
            lifeTime.terminate()
            this.#playbackReady.setValue(false)
            document.body.classList.toggle("no-project", optProfile.isEmpty())
            if (remember) {ProjectReload.remember(optProfile.mapOr(profile => profile.saved() ? profile.uuid : null, null))}
            if (optProfile.nonEmpty()) {
                const profile = optProfile.unwrap()
                const {project, meta} = profile
                if (!profile.saved()) {
                    const subscription = profile.subscribeMetaData(() => {
                        if (!profile.saved()) {return}
                        ProjectReload.remember(profile.uuid)
                        subscription.terminate()
                    })
                    lifeTime.own(subscription)
                }
                const canAutosave = () => this.#projectProfileService.getValue().contains(profile)
                    && StudioPreferences.settings.editing.autosave
                    && isNull(document.querySelector(":active"))
                let autosavePending = false
                let autosaveFailed = false
                let editorCachePending = false
                lifeTime.own(Runtime.scheduleInterval(() => {
                    if (!editorCachePending) {
                        editorCachePending = true
                        void profile.cacheEditorState().catch(console.warn).finally(() => editorCachePending = false)
                    }
                    if (autosavePending || !StudioPreferences.settings.editing.autosave) {return}
                    autosavePending = true
                    profile.autosave(canAutosave)
                        .then(saved => {
                            if (!saved) {return}
                            void this.#projectProfileService.publishSaved(profile)
                            autosaveFailed = false
                            if (import.meta.env.DEV && this.#projectProfileService.getValue().contains(profile)
                                && !profile.hasUnsavedChanges()) {
                                DevReload.discardDraft().catch(console.warn)
                            }
                        })
                        .catch(error => {
                            if (autosaveFailed) {return}
                            autosaveFailed = true
                            console.warn("Could not autosave project", error)
                            RuntimeNotifier.notify({
                                message: error instanceof Errors.Warning
                                    ? error.message : "Could not autosave project. Try saving manually.",
                                icon: "Warning"
                            })
                        })
                        .finally(() => autosavePending = false)
                }, 5_000))
                console.debug(`switch to %c${meta.name}%c`, "color: hsl(25, 69%, 63%)", "color: inherit")
                const {timelineBox, timelineBoxAdapter, userEditingManager} = project
                range.showUnitInterval(0, PPQN.fromSignature(9, 1))
                this.#shadertoyState = Option.wrap(lifeTime.own(new ShadertoyState(project)))
                //
                // -------------------------------
                // Show views if content available
                // -------------------------------
                //
                // Tempo
                if (timelineBoxAdapter.tempoTrackEvents.mapOr(collection => !collection.events.isEmpty(), false)) {
                    this.timeline.primaryVisibility.tempo.setValue(true)
                }
                // Signature
                if (timelineBoxAdapter.signatureTrack.size > 0) {
                    this.timeline.primaryVisibility.signature.setValue(true)
                }
                // Key + Chords
                this.timeline.primaryVisibility.key.setValue(!timelineBoxAdapter.keyTrack.events.isEmpty())
                this.timeline.primaryVisibility.chords.setValue(!timelineBoxAdapter.chordTrack.events.isEmpty())
                // Clips
                const maxClipIndex: int = project.rootBoxAdapter.audioUnits.adapters()
                    .reduce((max, unit) => Math.max(max, unit.tracks.values()
                        .reduce((max, track) => Math.max(max, track.clips.collection
                            .getMinFreeIndex()), 0)), 0)
                this.timeline.clips.scroll.setValue(0)
                this.timeline.clips.columns.setValue(Math.max(8, maxClipIndex + 1))
                if (maxClipIndex > 0) {
                    this.timeline.clips.count.setValue(Math.max(maxClipIndex + 1, 3))
                    this.timeline.clips.visible.setValue(true)
                } else {
                    this.timeline.clips.count.setValue(3)
                }
                lifeTime.own({terminate: () => this.#trial.ifSome(trial => trial.fail(new Error("Project changed")))})
                const markReady = (worklet: EngineWorklet): void => {
                    worklet.isReady().then(() => {
                        if (this.engine.worklet.contains(worklet)) {
                            this.#playbackReady.setValue(true)
                            this.#trial.ifSome(trial => trial.ready())
                        }
                    }).catch(console.warn)
                }
                const recovery = AudioHealth.recovery()
                const restartState = {screen: this.layout.screen.getValue(), position: 0}
                const restart: RestartWorklet = {
                    unload: async event => {
                        if (!(event instanceof Event && event.type === EngineFacade.RestartEvent)) {
                            const action = recovery(performance.now(), localStorage.getItem(AudioHealth.modeKey) === "on",
                                project.isRecording() || this.engine.isRecording.getValue() || this.screenRecorder.recording.getValue()
                                || project.boxGraph.inTransaction() || this.engine.transportLocked.getValue())
                            if (action === "manual") {
                                await this.#showAudioEngineFailure("runtime", event)
                                return false
                            }
                            console.error("Audio processor failed", event)
                            if (action === "safe") {
                                this.#playbackReady.setValue(false)
                                await Dialogs.info({
                                    headline: "Audio stopped for safety",
                                    message: "The processor failed again. Your project remains open. Save your edits before refreshing."
                                })
                                return false
                            }
                            RuntimeNotifier.notify({message: "Audio processor failed. Rebuilding with playback stopped.", icon: "Warning"})
                        }
                        restartState.screen = this.layout.screen.getValue()
                        restartState.position = this.engine.position.getValue()
                        this.#playbackReady.setValue(false)
                        if (!import.meta.env.DEV) {this.switchScreen(null)}
                        this.engine.detachWorklet()
                        return true
                    },
                    load: (engine: EngineWorklet) => {
                        if (!this.#projectProfileService.getValue().contains(profile)) {return}
                        this.engine.setWorklet(engine)
                        this.engine.setPosition(restartState.position)
                        markReady(engine)
                        if (!import.meta.env.DEV) {this.switchScreen(restartState.screen)}
                    },
                    failedToStart: event => {
                        if (this.#trial.nonEmpty()) {
                            this.#trial.unwrap().fail(event)
                            window.setTimeout(() => {
                                if (!this.#projectProfileService.getValue().contains(profile) || this.engine.worklet.nonEmpty()) {return}
                                const restored = tryCatch(() => project.startAudioWorklet(restart, {}))
                                if (restored.status === "success") {restart.load?.(restored.value)}
                                else {this.#showAudioEngineFailure("startup", restored.error).catch(console.error)}
                            }, 0)
                            return
                        }
                        WasmEngine.probe(this.audioContext)
                            .catch(reason => console.warn("[openDAW audio] Worklet probe failed", reason))
                        this.#showAudioEngineFailure("startup", event).catch(console.error)
                    }
                }
                this.engine.releaseWorklet()
                range.maxUnits = timelineBox.durationInPulses.getValue() + PPQN.Bar
                lifeTime.own(project)
                ProjectPosition.install(lifeTime, profile, range)
                let skipInitialEditor = WorkspacePreferences.collapsed(PanelType.ContentEditor, false)
                lifeTime.ownAll(
                    snapping.registerSignatureTrackAdapter(project.timelineBoxAdapter.signatureTrack),
                    TrackGrouping.deselectHiddenTracks(project),
                    userEditingManager.timeline.catchupAndSubscribe(option => {
                        if (skipInitialEditor) {
                            skipInitialEditor = false
                            return
                        }
                        option.ifSome(() => AnimationFrame.once(() => this.panelLayout.showIfAvailable(PanelType.ContentEditor)))
                    }),
                    timelineBox.durationInPulses.catchupAndSubscribe(owner => range.maxUnits = owner.getValue() + PPQN.Bar)
                )
                this.#navigation.onProjectOpened()
                Promise.all([this.audioModulesReady, this.#projectProfileService.whenAssetsPrepared(profile)]).then(([result]) => {
                    if (!this.#projectProfileService.getValue().contains(profile)) {return}
                    if (result.status === "rejected") {return this.#showAudioEngineFailure("startup", result.error)}
                    const started = tryCatch(() => project.startAudioWorklet(restart, {}))
                    if (started.status === "failure") {return this.#showAudioEngineFailure("startup", started.error)}
                    this.engine.setWorklet(started.value)
                    ProjectPosition.attachTransport(lifeTime, profile)
                    markReady(started.value)
                    ArmedCaptures.restore(project)
                    return MidiAccessOnLoad.check(project)
                }).catch(console.error)
            } else {
                this.engine.releaseWorklet()
                range.maxUnits = PPQN.fromSignature(128, 1)
                range.showUnitInterval(0, PPQN.fromSignature(9, 1))
                this.#navigation.onProjectClosed()
            }
        }
        observer(this.#projectProfileService.getValue(), false)
        this.#projectProfileService.subscribe(optProfile => observer(optProfile, true))
    }

    #installConsoleCommands(): void {
        ConsoleCommands.exportAccessor("box.graph.boxes",
            () => this.runIfProject(({boxGraph}) => boxGraph.debugBoxes()))
        ConsoleCommands.exportMethod("box.graph.lookup",
            (address: string) => this.runIfProject(({boxGraph}) => boxGraph.findVertex(Address.decode(address)).match({
                none: () => "not found",
                some: vertex => vertex.toString()
            })).match({none: () => "no project", some: value => value}))
        ConsoleCommands.exportAccessor("box.graph.dependencies",
            () => this.runIfProject(project => project.boxGraph.debugDependencies()))
        ConsoleCommands.exportMethod("engine.play",
            () => {
                this.engine.play()
                return this.hasProfile
            })
        ConsoleCommands.exportMethod("engine.stop",
            () => {
                this.engine.stop(true)
                return this.hasProfile
            })
        ConsoleCommands.exportMethod("engine.position", () => this.engine.position.getValue())
        ConsoleCommands.exportMethod("engine.isPlaying", () => this.engine.isPlaying.getValue())
    }

    #configBeforeUnload(): void {
        window.addEventListener("beforeunload", (event: Event) => {
            if (import.meta.env.DEV && DevReload.isApproved()) {return}
            if ((this.hasProfile && this.profile.hasUnsavedChanges()) || this.sampleEditor.hasUnsavedChanges) {
                event.preventDefault()
            }
        })
    }

    async #checkRecovery(): Promise<void> {
        if (StudioNavigation.opensProject(location.pathname)) {return}
        const recovery = await Promises.tryCatch(this.recovery.restoreProfile().then(optProfile =>
            optProfile.isEmpty() && import.meta.env.DEV ? DevReload.restore(this) : optProfile))
        if (recovery.status === "rejected") {console.warn(recovery.error)}
        if (this.hasProfile) {return}
        if (recovery.status === "resolved" && recovery.value.nonEmpty()) {
            this.#projectProfileService.setValue(recovery.value)
            return
        }
        const remembered = ProjectReload.read()
        if (remembered.isEmpty()) {return}
        const uuid = remembered.unwrap("remembered")
        const result = await Promises.tryCatch(ProjectStorage.loadMeta(uuid).then(buffer =>
            ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(buffer)))))
        if (result.status === "rejected") {
            console.warn("Could not reopen the last project", result.error)
            ProjectReload.remember(null)
        } else if (!this.hasProfile) {
            await this.#projectProfileService.load(uuid, result.value, this.firstWorkspacePaint).catch(console.warn)
        }
    }

    #listenPreferences(): void {
        StudioPreferences.catchupAndSubscribe(value =>
            Dragging.usePointerLock = value && Browser.isChrome(), "pointer", "dragging-use-pointer-lock")
        StudioPreferences.catchupAndSubscribe(value =>
            document.body.classList.toggle("experimental-visible", value), "debug", "enable-beta-features")
        StudioPreferences.catchupAndSubscribe(value =>
            document.body.classList.toggle("help-hidden", !value), "visibility", "visible-help-hints")
        StudioPreferences.catchupAndSubscribe(value =>
            AnimationFrame.clampTo60fps = value, "appearance", "clamp-to-60fps")
    }
}
