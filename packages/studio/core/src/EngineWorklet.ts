import {SampleStreamHost} from "./samples/SampleStreamHost"
import {
    Arrays,
    DefaultObservableValue,
    Func,
    int,
    isDefined,
    isNull,
    MutableObservableOption,
    MutableObservableValue,
    Notifier,
    Nullable,
    ObservableOption,
    ObservableValue,
    Observer,
    Option,
    Procedure,
    RuntimeNotifier,
    SetMultimap,
    Subscription,
    SyncStream,
    Terminator,
    UUID
} from "@opendaw/lib-std"
import {AudioData, AudioInfo, bpm, PcmData, ppqn, RenderQuantum} from "@opendaw/lib-dsp"
import {Communicator, Messenger} from "@opendaw/lib-runtime"
import {
    ClipNotification,
    ClipSequencingUpdates,
    DeviceBoxUtils,
    EngineCommands,
    EngineNotice,
    EngineProcessorAttachment, RenderHealth,
    EngineSettings,
    EngineSettingsSchema,
    EngineState,
    EngineStateSchema,
    EngineToClient,
    ExportConfiguration,
    LabeledAudioOutput,
    MonitoringMapEntry,
    NoteSignal,
    PERF_BUFFER_SIZE,
    PreferencesHost,
    ProcessorOptions,
    SampleLoader,
    SampleStream,
    SignalGraph,
    SoundfontBank,
    TransportAnchor,
    WclapBundle,
    WclapParamGesture,
    WclapParamInfo,
    WclapSaveCause,
    WclapGuiInfo,
    WclapPanelInfo,
    WclapGuiSize,
    WclapPluginInfo,
    WclapStatus
} from "@opendaw/studio-adapters"
import {SyncSource} from "@opendaw/lib-box"
import {AnimationFrame} from "@opendaw/lib-dom"
import {BoxIO} from "@opendaw/studio-boxes"
import {PlaybackRouting} from "./PlaybackRouting"
import {Engine, RecordingStart, RecordingStop} from "./Engine"
import {EngineVariant, EngineWorkletVariant, FrozenAudioWriter, SampleLoadEvent} from "./EngineVariant"
import {MAX_MONITORING_CHANNELS, MonitoringRouter} from "./MonitoringRouter"
import {Project} from "./project"
import {MIDIReceiver} from "./midi"
import {HRClockWorker} from "./HRClockWorker"
import {StudioPreferences} from "./StudioPreferences"
import {WclapBundles, WclapFailures, WclapGuis, WclapParameters, WclapStates} from "./wclap"

export class EngineWorklet extends AudioWorkletNode implements Engine {
    static ID: int = 0 | 0
    static readonly #OVERLOAD_BLOCKS = 30
    static readonly #DIAGNOSTIC_INTERVAL_MS = 5_000

    readonly id = EngineWorklet.ID++

    readonly #terminator: Terminator = new Terminator()

    readonly #project: Project
    readonly #playbackTimestamp: DefaultObservableValue<ppqn> = new DefaultObservableValue(0.0)
    readonly #position: DefaultObservableValue<ppqn> = new DefaultObservableValue(0.0)
    readonly #bpm: DefaultObservableValue<bpm> = new DefaultObservableValue(120.0)
    readonly #isPlaying: DefaultObservableValue<boolean> = new DefaultObservableValue(false)
    readonly #isRecording: DefaultObservableValue<boolean> = new DefaultObservableValue(false)
    readonly #isCountingIn: DefaultObservableValue<boolean> = new DefaultObservableValue(false)
    readonly #countInBeatsRemaining: DefaultObservableValue<int> = new DefaultObservableValue(0)
    readonly #compensationLatency: DefaultObservableValue<number> = new DefaultObservableValue(0)
    readonly #compensationExceeded: DefaultObservableValue<boolean> = new DefaultObservableValue(false)
    readonly #preferences: PreferencesHost<EngineSettings>
    readonly #markerState: DefaultObservableValue<Nullable<[UUID.Bytes, int]>> =
        new DefaultObservableValue<Nullable<[UUID.Bytes, int]>>(null)
    readonly #cpuLoad: DefaultObservableValue<number> = new DefaultObservableValue(0)
    readonly #recordingStart: MutableObservableOption<RecordingStart> = new MutableObservableOption()
    #recordingStop: Option<RecordingStop> = Option.None
    #recordingGeneration: int = 0
    readonly renderHealth: RenderHealth
    readonly #controlFlags: Int32Array<SharedArrayBuffer>
    readonly #notifyClipNotification: Notifier<ClipNotification>
    readonly #notifyNoteSignals: Notifier<NoteSignal>
    readonly #notifyTransportAnchors: Notifier<ReadonlyArray<TransportAnchor>>
    readonly #playingClips: Array<UUID.Bytes>
    readonly #deviceMessageListeners: SetMultimap<string, Procedure<string>> = new SetMultimap()
    readonly #wclapStatusListeners: SetMultimap<string, Procedure<WclapStatus>> = new SetMultimap()
    readonly #wclapStatus = new Map<string, WclapStatus>()
    readonly #commands: EngineCommands
    readonly #frozenAudioWriter: Nullable<FrozenAudioWriter>
    readonly #isReady: Promise<void>

    #perfBuffer: Float32Array = new Float32Array(0)
    #perfIndex: int = 0
    #lastPerfReadIndex: int = 0
    #consecutiveOverloadCount: int = 0
    #overloadStopRequested = false
    #lastCpuLoadUpdate: number = 0
    #maxMsSinceLastUpdate = 0
    #measuredBlocks = 0
    #overBudgetBlocks = 0
    #previousRenderTiming = {measuredBlocks: 0, overBudgetBlocks: 0, peakBlockMs: 0}
    #lastTimingObservedAt = Number.NEGATIVE_INFINITY
    #lastOverloadLogAt = Number.NEGATIVE_INFINITY
    #monitoringRouter: Nullable<MonitoringRouter> = null

    constructor(context: BaseAudioContext,
                project: Project,
                exportConfiguration?: ExportConfiguration,
                options?: ProcessorOptions) {
        const numberOfChannels = ExportConfiguration.countStems(Option.wrap(exportConfiguration)) * 2
        const budgetMs = (RenderQuantum / context.sampleRate) * 1000
        const reader = SyncStream.reader<EngineState>(EngineStateSchema(), state => {
            if (isDefined(this.#external)) {return}
            if (state.isPlaying && !this.#isPlaying.getValue()) {
                this.#overloadStopRequested = false
                this.#consecutiveOverloadCount = 0
                this.#lastPerfReadIndex = state.perfIndex
            }
            this.#isPlaying.setValue(state.isPlaying)
            const {recordingStopTime} = state
            if (this.#recordingStop.mapOr(stop => stop.contextTime !== recordingStopTime, true)) {
                this.#recordingStop = Number.isFinite(recordingStopTime)
                    ? Option.wrap({contextTime: recordingStopTime}) : Option.None
            }
            this.#isRecording.setValue(state.isRecording)
            this.#isCountingIn.setValue(state.isCountingIn)
            this.#countInBeatsRemaining.setValue(state.countInBeatsRemaining)
            this.#compensationLatency.setValue(state.compensationLatency)
            this.#compensationExceeded.setValue(state.compensationExceeded)
            this.#playbackTimestamp.setValue(state.playbackTimestamp)
            this.#bpm.setValue(state.bpm)
            this.#perfBuffer = state.perfBuffer
            this.#perfIndex = state.perfIndex
            this.#updateCpuLoad(budgetMs, state.position, project)
            this.#position.setValue(state.position) // This must be the last to handle the state values before
        })

        const renderHealth = new RenderHealth()
        const controlFlagsSAB = renderHealth.buffer
        // The engine is ALWAYS the installed variant (the wasm engine). There is no built-in fallback
        // processor to drop to, so an absent provider is a boot error rather than a silent downgrade.
        const variant: EngineWorkletVariant = EngineVariant.current()

        const processorOptions: EngineProcessorAttachment = {
            syncStreamBuffer: reader.buffer, controlFlagsBuffer: controlFlagsSAB, hrClockBuffer: HRClockWorker.get().sab,
            project: project.toArrayBuffer(), exportConfiguration, options, variant: variant.attachment, fetchSample: true
        }
        const url = variant.playbackWorkerUrl
        const supported = isDefined(url) && context instanceof AudioContext && numberOfChannels === 2
            && PlaybackRouting.supported(location.search)
        const buffered = project.engine.routing.select(supported)
        const buffer = buffered ? new SharedArrayBuffer(RenderHealth.playbackBytes) : null
        super(context, variant.processorName + (buffered ? "-pcm" : ""), {
            numberOfInputs: 1, numberOfOutputs: 2, outputChannelCount: [numberOfChannels, MAX_MONITORING_CHANNELS],
            processorOptions: buffer ?? processorOptions
        })
        const {resolve, reject, promise: isReady} = Promise.withResolvers<void>()
        const connect = (workerUrl: string, shared: SharedArrayBuffer) => {
            const worker = new Worker(workerUrl, {type: "module", name: "Jackdaw playback"})
            const {port1, port2} = new MessageChannel()
            worker.onerror = event => {
                const error = new Error(event.message || "Buffered playback worker failed")
                reject(error)
                this.dispatchEvent(new ErrorEvent("error", {error}))
            }
            this.#terminator.own({terminate: () => {
                worker.terminate()
                port1.close()
            }})
            renderHealth.attachPlayback(shared)
            renderHealth.primePlayback("loading")
            worker.postMessage({processorOptions, port: port2, buffer: shared, rate: context.sampleRate}, [port2])
            return port1
        }
        const messenger = Messenger.for(isDefined(url) && !isNull(buffer) ? connect(url, buffer) : this.port)
        this.#project = project
        this.#isReady = isReady
        this.#notifyClipNotification = this.#terminator.own(new Notifier<ClipNotification>())
        this.#notifyNoteSignals = this.#terminator.own(new Notifier<NoteSignal>())
        this.#notifyTransportAnchors = this.#terminator.own(new Notifier<ReadonlyArray<TransportAnchor>>())
        this.#playingClips = []
        this.renderHealth = renderHealth
        this.#controlFlags = new Int32Array(controlFlagsSAB)
        this.#commands = this.#terminator.own(
            Communicator.sender<EngineCommands>(messenger.channel("engine-commands"),
                dispatcher => new class implements EngineCommands {
                    play(): void {dispatcher.dispatchAndForget(this.play)}
                    stop(reset: boolean): void {dispatcher.dispatchAndForget(this.stop, reset)}
                    setPosition(position: number): void {dispatcher.dispatchAndForget(this.setPosition, position)}
                    prepareRecordingState(countIn: boolean, generation: int) {
                        dispatcher.dispatchAndForget(this.prepareRecordingState, countIn, generation)
                    }
                    stopRecording() {dispatcher.dispatchAndForget(this.stopRecording)}
                    queryLoadingComplete(): Promise<boolean> {
                        return dispatcher.dispatchAndReturn(this.queryLoadingComplete)
                    }
                    panic(): void {dispatcher.dispatchAndForget(this.panic)}
                    sleep(): void {dispatcher.dispatchAndForget(this.sleep)}
                    wake(): void {dispatcher.dispatchAndForget(this.wake)}
                    loadClickSound(index: 0 | 1, data: AudioData): void {
                        dispatcher.dispatchAndForget(this.loadClickSound, index, data)
                    }
                    setFrozenAudio(uuid: UUID.Bytes, audioData: Nullable<AudioData>): void {
                        dispatcher.dispatchAndForget(this.setFrozenAudio, uuid, audioData)
                    }
                    noteSignal(signal: NoteSignal): void {dispatcher.dispatchAndForget(this.noteSignal, signal)}
                    ignoreNoteRegion(uuid: UUID.Bytes): void {
                        dispatcher.dispatchAndForget(this.ignoreNoteRegion, uuid)
                    }
                    suspendAutomation(uuid: UUID.Bytes): void {
                        dispatcher.dispatchAndForget(this.suspendAutomation, uuid)
                    }
                    scheduleClipPlay(clipIds: ReadonlyArray<UUID.Bytes>): void {
                        dispatcher.dispatchAndForget(this.scheduleClipPlay, clipIds)
                    }
                    scheduleClipStop(trackIds: ReadonlyArray<UUID.Bytes>): void {
                        dispatcher.dispatchAndForget(this.scheduleClipStop, trackIds)
                    }
                    setupMIDI(port: MessagePort, buffer: SharedArrayBuffer) {
                        dispatcher.dispatchAndForget(this.setupMIDI, port, buffer)
                    }
                    updateMonitoringMap(map: ReadonlyArray<MonitoringMapEntry>): void {
                        dispatcher.dispatchAndForget(this.updateMonitoringMap, map)
                    }
                    wclapOpenGui(uuid: UUID.Bytes): Promise<WclapGuiInfo> {return dispatcher.dispatchAndReturn(this.wclapOpenGui, uuid)}
                    wclapCloseGui(uuid: UUID.Bytes): void {dispatcher.dispatchAndForget(this.wclapCloseGui, uuid)}
                    wclapOpenPanel(uuid: UUID.Bytes, height: number): Promise<WclapPanelInfo> {
                        return dispatcher.dispatchAndReturn(this.wclapOpenPanel, uuid, height)
                    }
                    wclapResizeGui(uuid: UUID.Bytes, width: number, height: number): Promise<WclapGuiSize> {
                        return dispatcher.dispatchAndReturn(this.wclapResizeGui, uuid, width, height)
                    }
                    wclapReceive(uuid: UUID.Bytes, bytes: ArrayBuffer): void {
                        dispatcher.dispatchAndForget(this.wclapReceive, uuid, bytes)
                    }
                    wclapSaveState(uuid: UUID.Bytes): void {dispatcher.dispatchAndForget(this.wclapSaveState, uuid)}
                    wclapDescribe(url: string): Promise<ReadonlyArray<WclapPluginInfo>> {
                        return dispatcher.dispatchAndReturn(this.wclapDescribe, url)
                    }
                    wclapRetry(url: string): void {dispatcher.dispatchAndForget(this.wclapRetry, url)}
                    scriptMessage(uuid: UUID.Bytes, message: unknown): void {dispatcher.dispatchAndForget(this.scriptMessage, uuid, message)}
                    overrideDeviceField(uuid: UUID.Bytes, key: int, value: boolean | number): void {
                        dispatcher.dispatchAndForget(this.overrideDeviceField, uuid, key, value)
                    }
                    querySignalGraph(): Promise<SignalGraph> {return dispatcher.dispatchAndReturn(this.querySignalGraph)}
                    terminate(): void {dispatcher.dispatchAndForget(this.terminate)}
                }))
        this.#frozenAudioWriter = isDefined(variant.connectFrozenAudio)
            ? variant.connectFrozenAudio(messenger) : null
        this.#monitoringRouter = this.#terminator.own(new MonitoringRouter(this, this.#commands))

        const {port, sab} =
            this.#terminator.own(MIDIReceiver.create(
                MIDIReceiver.outputClock(context, () => this.#compensationLatency.getValue() * 1000),
                (deviceId, data, timestamp) => this.#project.sendMIDIFromEngine(deviceId, data, timestamp)))
        this.#commands.setupMIDI(port, sab)
        const streams = this.#terminator.own(new SampleStreamHost(context instanceof AudioContext ? variant.attachment : {}))
        const fetchSample = <T extends AudioInfo>(uuid: UUID.Bytes, fetch: Func<SampleLoader, Promise<T>>): Promise<T> => {
            const record = (event: SampleLoadEvent): void => variant.recordSampleLoad?.(event)
            record({type: "requested", uuid})
            return fetch(project.sampleManager.getOrCreate(uuid)).then(data => {
                const {numberOfFrames, numberOfChannels, sampleRate} = data
                record({type: "delivered", uuid, numberOfFrames, numberOfChannels, sampleRate})
                return data
            }, (reason: unknown) => {
                record({type: "failed", uuid})
                return Promise.reject(reason)
            })
        }
        Communicator.executor<EngineToClient>(messenger.channel("engine-to-client"), {
                log: (message: string): void => console.log("WORKLET", message),
                report: (message: string): void => this.#logEngineReport(message),
                error: (reason: unknown) => this.dispatchEvent(new ErrorEvent("error", {error: reason})),
                notice: (notice: EngineNotice): void => RuntimeNotifier.notify({message: this.#describeNotice(notice)}),
                deviceMessage: (uuid: string, message: string): void => {
                    for (const listener of this.#deviceMessageListeners.get(uuid)) {
                        listener(message)
                    }
                },
                ready: (): void => resolve(),
                fetchAudio: (uuid: UUID.Bytes): Promise<AudioData> =>
                    fetchSample(uuid, loader => SampleLoader.frames(loader)),
                fetchSample: (uuid: UUID.Bytes): Promise<PcmData | SampleStream> =>
                    fetchSample(uuid, loader => streams.fetch(uuid, loader)),
                fetchSoundfont: (uuid: UUID.Bytes): Promise<SoundfontBank.Bank> => {
                    return new Promise((resolve, reject) => {
                        const handler = project.soundfontManager.getOrCreate(uuid)
                        const subscription = handler.subscribe(state => {
                            if (state.type === "error") {
                                reject(new Error(state.reason))
                                subscription.terminate()
                            } else if (state.type === "loaded") {
                                resolve(handler.soundfont.unwrap("handler.soundfont"))
                                subscription.terminate()
                            }
                        })
                    })
                },
                fetchNamWasm: async (): Promise<ArrayBuffer> => {
                    const url = new URL("@opendaw/nam-wasm/nam.wasm", import.meta.url)
                    const response = await fetch(url)
                    return response.arrayBuffer()
                },
                fetchWclapBundle: (url: string): Promise<WclapBundle> => WclapBundles.fetch(url),
                wclapSend: (uuid: string, bytes: ArrayBuffer): void => WclapGuis.deliver(uuid, bytes),
                wclapState: (uuid: string, bytes: ArrayBuffer, url: string, clapId: string, cause: WclapSaveCause): void =>
                    WclapStates.storeFrom(project, uuid, bytes, url, clapId, cause),
                wclapParams: (uuid: string, params: ReadonlyArray<WclapParamInfo>): void =>
                    WclapParameters.reconcile(project, uuid, params),
                wclapParam: (uuid: string, paramId: number, value: number, gesture: WclapParamGesture): void =>
                    WclapParameters.apply(project, uuid, paramId, value, gesture),
                wclapHovered: (uuid: string, paramId: number): void => WclapGuis.hover(uuid, paramId),
                wclapResizeGui: (uuid: string, width: number, height: number): void => WclapGuis.resize(uuid, width, height),
                wclapShowGui: (uuid: string): void => WclapGuis.show(uuid, true),
                wclapHideGui: (uuid: string): void => WclapGuis.show(uuid, false),
                wclapStatus: (uuid: string, status: WclapStatus): void => {
                    WclapFailures.report(project, uuid, this.#wclapStatus.get(uuid), status)
                    this.#wclapStatus.set(uuid, status)
                    for (const listener of this.#wclapStatusListeners.get(uuid)) {listener(status)}
                },
                wclapRequestSave: (uuid: string): void => this.wclapSaveState(UUID.parse(uuid)),
                notifyClipSequenceChanges: (changes: ClipSequencingUpdates): void => {
                    changes.stopped.forEach(uuid => {
                        for (let i = 0; i < this.#playingClips.length; i++) {
                            if (UUID.equals(this.#playingClips[i], uuid)) {
                                this.#playingClips.splice(i, 1)
                                break
                            }
                        }
                    })
                    changes.started.forEach(uuid => this.#playingClips.push(uuid))
                    this.#notifyClipNotification.notify({type: "sequencing", changes})
                },
                switchMarkerState: (state: Nullable<[UUID.Bytes, int]>): void => this.#markerState.setValue(state),
                recordingStarted: (contextTime: number, position: ppqn, generation: int): void => {
                    // a report for an earlier recording, delivered after the next one was prepared
                    if (generation !== this.#recordingGeneration) {return}
                    this.#recordingStart.wrap({contextTime, position})
                },
                transportAnchors: (anchors: ReadonlyArray<TransportAnchor>): void => {
                    // the stop arrives here before the engine state is read on the next animation frame
                    anchors.forEach(({kind, recording, contextTime}) => {
                        if (kind === "stop" && recording) {this.#recordingStop = Option.wrap({contextTime})}
                    })
                    this.#notifyTransportAnchors.notify(anchors)
                }
            } satisfies EngineToClient, SampleStreamHost.transfers
        )
        this.#preferences = this.#terminator.own(new PreferencesHost<EngineSettings>(EngineSettingsSchema.parse({})))
        const clockLease = this.#terminator.own(new Terminator())
        this.#terminator.ownAll(
            this.#preferences.catchupAndSubscribe(measure => {
                clockLease.terminate()
                if (measure && !buffered) {clockLease.own(HRClockWorker.get().lease())}
            }, "debug", "dspLoadMeasurement"),
            AnimationFrame.add(() => reader.tryRead()),
            project.liveStreamReceiver.connect(messenger.channel("engine-live-data")),
            this.#preferences.syncWith(messenger.channel("engine-preferences")),
            variant.connectSync(messenger, project)
        )
    }

    #external: Nullable<Pick<EngineCommands, "play" | "stop" | "setPosition"> & {release: Procedure<string>}> = null

    externalTransport(commands: Pick<EngineCommands, "play" | "stop" | "setPosition"> & {release: Procedure<string>}) {
        if (isDefined(this.#external)) {throw new Error("An external transport is already active")}
        this.sleep()
        this.#external = commands
        return {
            update: (position: number, playing: boolean, tempo: number) => {
                if (this.#external !== commands) {return}
                this.#isPlaying.setValue(playing)
                if (tempo > 0) {this.#bpm.setValue(tempo)}
                this.#position.setValue(position)
            },
            terminate: () => {
                if (this.#external !== commands) {return}
                this.#external = null
                this.#isPlaying.setValue(false)
                this.#commands.setPosition(this.#position.getValue())
                this.wake()
            }
        }
    }
    play(): void {
        if (isDefined(this.#external)) {return this.#external.play()}
        this.#overloadStopRequested = false
        this.renderHealth.primePlayback("play")
        this.wake()
        this.#commands.play()
    }
    stop(reset: boolean = false): void {(this.#external ?? this.#commands).stop(reset)}
    stopOnOverload(): boolean {
        if (this.#overloadStopRequested || !this.#isPlaying.getValue()) {return false}
        this.#overloadStopRequested = true
        this.stop(false)
        return true
    }
    setPosition(position: ppqn): void {(this.#external ?? this.#commands).setPosition(position)}
    prepareRecordingState(countIn: boolean): void {
        this.#external?.release("Recording requires Browser Audio.")
        this.#recordingGeneration++
        this.#recordingStart.clear()
        this.#commands.prepareRecordingState(countIn, this.#recordingGeneration)
    }
    stopRecording(): void {this.#commands.stopRecording()}
    panic(): void {this.#commands.panic()}
    sleep(): void {
        this.#external?.stop(true)
        Atomics.store(this.#controlFlags, 0, 1)
        this.#isPlaying.setValue(false)
        this.#commands.stop(true)
    }
    wake(): void {if (isNull(this.#external)) {Atomics.store(this.#controlFlags, 0, 0)}}
    loadClickSound(index: 0 | 1, data: AudioData): void {this.#commands.loadClickSound(index, data)}
    wclapOpenGui(uuid: UUID.Bytes): Promise<WclapGuiInfo> {return this.#commands.wclapOpenGui(uuid)}
    wclapCloseGui(uuid: UUID.Bytes): void {this.#commands.wclapCloseGui(uuid)}
    wclapOpenPanel(uuid: UUID.Bytes, height: number): Promise<WclapPanelInfo> {return this.#commands.wclapOpenPanel(uuid, height)}
    wclapResizeGui(uuid: UUID.Bytes, width: number, height: number): Promise<WclapGuiSize> {
        return this.#commands.wclapResizeGui(uuid, width, height)
    }
    wclapReceive(uuid: UUID.Bytes, bytes: ArrayBuffer): void {this.#commands.wclapReceive(uuid, bytes)}
    wclapSaveState(uuid: UUID.Bytes): void {this.#commands.wclapSaveState(uuid)}
    wclapDescribe(url: string): Promise<ReadonlyArray<WclapPluginInfo>> {return this.#commands.wclapDescribe(url)}
    wclapRetry(url: string): void {this.#commands.wclapRetry(url)}
    scriptMessage(uuid: UUID.Bytes, message: unknown): void {this.#commands.scriptMessage(uuid, message)}
    overrideDeviceField(uuid: UUID.Bytes, key: int, value: boolean | number): void {
        this.#commands.overrideDeviceField(uuid, key, value)
    }
    querySignalGraph(): Promise<SignalGraph> {return this.#commands.querySignalGraph()}
    setFrozenAudio(uuid: UUID.Bytes, audioData: Nullable<AudioData>): void {
        if (isNull(this.#frozenAudioWriter)) {
            this.#commands.setFrozenAudio(uuid, audioData)
        } else {
            this.#frozenAudioWriter(uuid, audioData)
        }
    }

    get isPlaying(): ObservableValue<boolean> {return this.#isPlaying}
    get isRecording(): ObservableValue<boolean> {return this.#isRecording}
    get isCountingIn(): ObservableValue<boolean> {return this.#isCountingIn}
    get countInBeatsRemaining(): ObservableValue<number> {return this.#countInBeatsRemaining}
    get compensationLatency(): ObservableValue<number> {return this.#compensationLatency}
    get compensationExceeded(): ObservableValue<boolean> {return this.#compensationExceeded}
    get position(): ObservableValue<ppqn> {return this.#position}
    get recordingStart(): ObservableOption<RecordingStart> {return this.#recordingStart}
    get recordingStop(): Option<RecordingStop> {return this.#recordingStop}
    get bpm(): ObservableValue<bpm> {return this.#bpm}
    get playbackTimestamp(): MutableObservableValue<number> {return this.#playbackTimestamp}
    get markerState(): ObservableValue<Nullable<[UUID.Bytes, int]>> {return this.#markerState}
    get project(): Project {return this.#project}

    #describeNotice(notice: EngineNotice): string {
        const device = this.#labelOf(notice.device)
        switch (notice.type) {
            case "sidechain-loop":
                return `${device} listens to ${this.#labelOf(notice.source)}, which it feeds. This sidechain is a feedback loop.`
            case "non-finite":
                return `${device} was reset because its output overflowed in a feedback loop.`
        }
    }

    #labelOf(uuid: string): string {
        const bytes = UUID.parse(uuid)
        const device = this.#project.boxGraph.findBox(bytes).flatMap(box => DeviceBoxUtils.isDeviceBox(box)
            ? Option.wrap(DeviceBoxUtils.lookupLabelField(box).getValue()) : Option.None)
        if (device.nonEmpty()) {return device.unwrap()}
        const find = (outputs: Iterable<LabeledAudioOutput>): Option<string> => {
            for (const output of outputs) {
                if (UUID.equals(output.address.uuid, bytes)) {return Option.wrap(output.label)}
                const nested = output.children().flatMap(children => find(children))
                if (nested.nonEmpty()) {return nested}
            }
            return Option.None
        }
        return find(this.#project.rootBoxAdapter.labeledAudioOutputs()).unwrapOrElse("A device")
    }
    get preferences(): PreferencesHost<EngineSettings> {return this.#preferences}
    get cpuLoad(): ObservableValue<number> {return this.#cpuLoad}
    get renderTiming() {
        const measurementEnabled = this.#preferences.settings.debug.dspLoadMeasurement
        const observedAgeMs = performance.now() - this.#lastTimingObservedAt
        const measurements = this.#measuredBlocks > 0 ? {
            measuredBlocks: this.#measuredBlocks,
            overBudgetBlocks: this.#overBudgetBlocks,
            peakBlockMs: this.#maxMsSinceLastUpdate
        } : this.#previousRenderTiming
        return {
            measurementEnabled,
            budgetMs: (RenderQuantum / this.context.sampleRate) * 1000,
            observedAgeMs: measurementEnabled && Number.isFinite(observedAgeMs) ? observedAgeMs : null,
            measurements: measurementEnabled && observedAgeMs < 2_000 ? measurements : null
        }
    }
    get perfBuffer(): Float32Array {return this.#perfBuffer}
    get perfIndex(): number {return this.#perfIndex}

    isReady(): Promise<void> {return this.#isReady}
    queryLoadingComplete(): Promise<boolean> {return this.#commands.queryLoadingComplete()}
    noteSignal(signal: NoteSignal): void {this.#commands.noteSignal(signal)}
    subscribeNotes(observer: Observer<NoteSignal>): Subscription {return this.#notifyNoteSignals.subscribe(observer)}
    subscribeTransportAnchors(observer: Observer<ReadonlyArray<TransportAnchor>>): Subscription {
        return this.#notifyTransportAnchors.subscribe(observer)
    }
    ignoreNoteRegion(uuid: UUID.Bytes): void {this.#commands.ignoreNoteRegion(uuid)}
    suspendAutomation(uuid: UUID.Bytes): void {this.#commands.suspendAutomation(uuid)}
    scheduleClipPlay(clipIds: ReadonlyArray<UUID.Bytes>): void {
        this.#notifyClipNotification.notify({type: "waiting", clips: clipIds})
        this.#commands.scheduleClipPlay(clipIds)
    }
    scheduleClipStop(trackIds: ReadonlyArray<UUID.Bytes>): void {
        this.#commands.scheduleClipStop(trackIds)
    }
    subscribeClipNotification(observer: Observer<ClipNotification>): Subscription {
        observer({
            type: "sequencing",
            changes: {started: this.#playingClips, stopped: Arrays.empty(), obsolete: Arrays.empty()}
        })
        return this.#notifyClipNotification.subscribe(observer)
    }

    subscribeDeviceMessage(uuid: string, listener: Procedure<string>): Subscription {
        this.#deviceMessageListeners.add(uuid, listener)
        return {terminate: () => this.#deviceMessageListeners.remove(uuid, listener)}
    }

    // The plugin's load status, the last one replayed on subscribe
    subscribeWclapStatus(uuid: string, listener: Procedure<WclapStatus>): Subscription {
        this.#wclapStatusListeners.add(uuid, listener)
        const current = this.#wclapStatus.get(uuid)
        if (isDefined(current)) {listener(current)}
        return {terminate: () => this.#wclapStatusListeners.remove(uuid, listener)}
    }

    registerMonitoringSource(uuid: UUID.Bytes, node: AudioNode, numChannels: 1 | 2, destinationNode: AudioNode): void {
        if (this.renderHealth.buffered) {return}
        this.#monitoringRouter!.registerSource(uuid, node, numChannels, destinationNode)
    }

    unregisterMonitoringSource(uuid: UUID.Bytes): void {
        this.#monitoringRouter!.unregisterSource(uuid)
    }

    #logEngineReport(message: string): void {
        console.warn("[openDAW audio] Engine render report", {
            workletId: this.id,
            message,
            playhead: this.#position.getValue(),
            renderTiming: this.renderTiming
        })
    }

    #updateCpuLoad(budgetMs: number, playhead: ppqn, project: Project): void {
        const now = performance.now()
        const playing = this.#isPlaying.getValue()
        if (!playing) {this.#consecutiveOverloadCount = 0}
        if (this.#lastPerfReadIndex !== this.#perfIndex) {this.#lastTimingObservedAt = now}
        while (this.#lastPerfReadIndex !== this.#perfIndex) {
            const ms = this.#perfBuffer[this.#lastPerfReadIndex]
            const overBudget = ms >= budgetMs
            this.#measuredBlocks++
            if (ms > this.#maxMsSinceLastUpdate) {this.#maxMsSinceLastUpdate = ms}
            if (overBudget) {this.#overBudgetBlocks++}
            this.#consecutiveOverloadCount = playing && overBudget ? this.#consecutiveOverloadCount + 1 : 0
            if (this.#consecutiveOverloadCount === EngineWorklet.#OVERLOAD_BLOCKS) {
                this.#handleRenderOverload(now, budgetMs, playhead, project)
                this.#consecutiveOverloadCount = 0
            }
            this.#lastPerfReadIndex = (this.#lastPerfReadIndex + 1) % PERF_BUFFER_SIZE
        }
        if (now - this.#lastCpuLoadUpdate >= 1000) {
            this.#previousRenderTiming = {
                measuredBlocks: this.#measuredBlocks,
                overBudgetBlocks: this.#overBudgetBlocks,
                peakBlockMs: this.#maxMsSinceLastUpdate
            }
            this.#cpuLoad.setValue(Math.round((this.#maxMsSinceLastUpdate / budgetMs) * 100))
            this.#measuredBlocks = 0
            this.#overBudgetBlocks = 0
            this.#maxMsSinceLastUpdate = 0
            this.#lastCpuLoadUpdate = now
        }
    }

    #handleRenderOverload(now: number, budgetMs: number, playhead: ppqn, project: Project): void {
        const stopEnabled = StudioPreferences.settings.engine["stop-playback-when-overloading"]
        if (now - this.#lastOverloadLogAt >= EngineWorklet.#DIAGNOSTIC_INTERVAL_MS) {
            console.warn("[openDAW audio] Repeated engine render deadline misses", {
                workletId: this.id,
                playhead,
                sampleRate: this.context.sampleRate,
                budgetMs,
                peakBlockMs: this.#maxMsSinceLastUpdate,
                measuredBlocks: this.#measuredBlocks,
                overBudgetBlocks: this.#overBudgetBlocks,
                consecutiveOverBudgetBlocks: EngineWorklet.#OVERLOAD_BLOCKS,
                stopEnabled
            })
            this.#lastOverloadLogAt = now
        }
        if (stopEnabled && !this.#overloadStopRequested) {project.handleCpuOverload()}
    }

    terminate(): void {
        this.#external?.release("Project closed.")
        this.#commands.terminate()
        this.#terminator.terminate()
        this.disconnect()
    }
}
