// The WASM engine behind the STUDIO's engine contract: an AudioWorkletProcessor registered next to the TS
// "engine-processor" that consumes the same EngineProcessorAttachment and speaks the same message channels
// (engine-commands, engine-to-client, EngineState SyncStream, engine-live-data, engine-preferences) while
// rendering through the Rust engine + its device side-modules (linked exactly like the wasm app's worklet).
// Box-graph sync arrives pre-serialized over WASM_SYNC_CHANNEL (the main thread owns the source graph).
// Samples/soundfonts/NAM binaries are fetched through the UNCHANGED EngineToClient RPC and written into the
// engine's shared memory here. Recording, note signals, clip launching, monitoring and frozen audio are
// honest no-ops for now — the transport state simply never reports them active.
import "./worklet-scope" // MUST be first: shims `self`/`location` for inlined worker glue
import {PlaybackRing} from "./PlaybackRing"
import {OutputGuard} from "./OutputGuard"
import {BufferedTransport} from "./BufferedTransport"
import {RenderView} from "./RenderView"
import {Exec, int, isDefined, Nullable, panic, SyncStream, Terminable, Terminator, tryCatch, UUID} from "@opendaw/lib-std"
import {AudioData, PcmData, ppqn, QuantumClock, RenderQuantum} from "@opendaw/lib-dsp"
import {Communicator, Messenger} from "@opendaw/lib-runtime"
import {Address} from "@opendaw/lib-box"
import {LiveStreamBroadcaster} from "@opendaw/lib-fusion"
import {
    ClipSequencingUpdates,
    EngineAddresses,
    EngineCommands,
    EngineProcessorAttachment, RenderHealth,
    EngineSettings,
    EngineSettingsSchema,
    EngineStateSchema,
    PERF_BUFFER_SIZE,
    EngineNotice,
    EngineToClient,
    MonitoringMapEntry,
    NoteSignal,
    PreferencesClient,
    SignalGraph,
    SoundfontBank,
    TransportAnchor,
    WclapBundle,
    WclapGuiInfo,
    WclapPanelInfo,
    WclapGuiSize,
    WclapParamGesture,
    WclapParamInfo,
    WclapSaveCause,
    WclapPluginInfo,
    WclapStatus
} from "@opendaw/studio-adapters"
import {HRClock} from "../../core-processors/src/HRClock"
import {SampleStreamReader} from "./SampleStreamReader"
import {EngineExports, FieldKind, readSignalGraph, takeNotices, takeReportMessage} from "./engine-exports"
import {WasmMidiDrain} from "./midi-drain"
import {RecordingStartEdge} from "./recording-start-edge"
import {TransportAnchorEdges, TransportJump} from "./transport-anchor-edges"
import {createWclapBridges, describeEngineTrap, drainResourceRequests, instantiateWasmEngine} from "./boot"
import {ScriptBridges} from "./script-bridge"
import {WclapBridges} from "./wclap/wclap-bridge"
import {
    WASM_ENGINE_PROCESSOR_NAME,
    WASM_SYNC_CHANNEL,
    WasmEngineAttachment,
    WasmSyncProtocol
} from "./protocol"
import {createEngineMemory} from "./engine-modules"

const GONIO_PAIRS = 512
const MonitorChannels = 16 // matches the engine's MONITOR_CHANNELS and MonitoringRouter

class WasmEngineProcessor extends AudioWorkletProcessor {
    readonly #buffered: Nullable<BufferedTransport>
    readonly #terminator: Terminator = new Terminator()
    #stateView = new DataView(new ArrayBuffer(0))
    readonly #jumps: Array<TransportJump> = []
    readonly #outputGuard = new OutputGuard()
    readonly #leftView = new RenderView()
    readonly #rightView = new RenderView()
    readonly #stagingView = new RenderView()
    readonly #monitorViews: ReadonlyArray<RenderView>
    readonly #memory: WebAssembly.Memory
    readonly #fetchSample: boolean
    readonly #engine: EngineExports
    readonly #health: RenderHealth
    readonly #samplers: Array<Float32Array> = []
    #voiceCount = 0
    #slowBlocks = 0
    #cooldown = 0
    #profileBlocks = 0
    #profileRunning = false
    readonly #hrClock: HRClock
    readonly #perfBuffer: Float32Array = new Float32Array(PERF_BUFFER_SIZE)
    readonly #engineToClient: EngineToClient
    readonly #preferences: PreferencesClient<EngineSettings>
    readonly #stateSender: SyncStream.Writer
    readonly #controlFlags: Int32Array<SharedArrayBuffer>
    readonly #broadcaster: LiveStreamBroadcaster
    readonly #scriptBridges: ScriptBridges
    readonly #broadcastSubs: Array<Terminable> = []
    #analysisMask = 0
    readonly #midi: WasmMidiDrain = new WasmMidiDrain()
    readonly #wclap: WclapBridges
    readonly #pendingResources: Set<Promise<unknown>> = new Set()

    #broadcastGeneration: int = -1
    #broadcastBuffer: Nullable<ArrayBufferLike> = null
    #monitoringMap: ReadonlyArray<MonitoringMapEntry> = []
    #bound: boolean = false
    #valid: boolean = true
    #panic: boolean = false
    #transporting: boolean = false
    #nextReportFrame = 0
    #suppressedReports = 0
    #measureLoad: boolean = false // debug.dspLoadMeasurement (TS EngineProcessor.render's measureLoad)
    #perfWriteIndex: int = 0
    #playbackTimestamp: ppqn = 0.0 // this is where we start playing again (after paused)
    readonly #recordingStartEdge: RecordingStartEdge = new RecordingStartEdge()
    readonly #anchorEdges: TransportAnchorEdges = new TransportAnchorEdges()
    readonly #quantumClock: QuantumClock = new QuantumClock()
    #quantumFrame: number = 0
    #recordingStopTime: number = Number.NaN
    #recordingGeneration: int = -1 // the client counts from 1, so a report before any prepare never matches

    constructor({processorOptions, buffered}: AudioNodeOptions & {
        processorOptions: EngineProcessorAttachment, buffered?: BufferedTransport
    }) {
        super()
        this.#buffered = buffered ?? null
        this.#monitorViews = Array.from({length: MonitorChannels}, () => new RenderView())
        const {syncStreamBuffer, controlFlagsBuffer, hrClockBuffer, variant} = processorOptions
        this.#fetchSample = processorOptions.fetchSample === true
        const {engineModule, deviceModules, deviceBoxTypes, composites, effectComposites} = variant as WasmEngineAttachment
        const messenger = Messenger.for(this.port)
        this.#engineToClient = Communicator.sender<EngineToClient>(
            messenger.channel("engine-to-client"),
            dispatcher => new class implements EngineToClient {
                log(message: string): void {dispatcher.dispatchAndForget(this.log, message)}
                error(reason: unknown): void {dispatcher.dispatchAndForget(this.error, reason)}
                report(message: string): void {dispatcher.dispatchAndForget(this.report, message)}
                notice(notice: EngineNotice): void {dispatcher.dispatchAndForget(this.notice, notice)}
                deviceMessage(uuid: string, message: string): void {dispatcher.dispatchAndForget(this.deviceMessage, uuid, message)}
                fetchAudio(uuid: UUID.Bytes): Promise<AudioData> {return dispatcher.dispatchAndReturn(this.fetchAudio, uuid)}
                fetchSample(uuid: UUID.Bytes): Promise<PcmData> {return dispatcher.dispatchAndReturn(this.fetchSample, uuid)}
                fetchSoundfont(uuid: UUID.Bytes): Promise<SoundfontBank.Bank> {return dispatcher.dispatchAndReturn(this.fetchSoundfont, uuid)}
                fetchNamWasm(): Promise<ArrayBuffer> {return dispatcher.dispatchAndReturn(this.fetchNamWasm)}
                fetchWclapBundle(url: string): Promise<WclapBundle> {return dispatcher.dispatchAndReturn(this.fetchWclapBundle, url)}
                wclapSend(uuid: string, bytes: ArrayBuffer): void {dispatcher.dispatchAndForget(this.wclapSend, uuid, bytes)}
                wclapState(uuid: string, bytes: ArrayBuffer, url: string, clapId: string, cause: WclapSaveCause): void {
                    dispatcher.dispatchAndForget(this.wclapState, uuid, bytes, url, clapId, cause)
                }
                wclapParams(uuid: string, params: ReadonlyArray<WclapParamInfo>): void {
                    dispatcher.dispatchAndForget(this.wclapParams, uuid, params)
                }
                wclapParam(uuid: string, paramId: number, value: number, gesture: WclapParamGesture): void {
                    dispatcher.dispatchAndForget(this.wclapParam, uuid, paramId, value, gesture)
                }
                wclapHovered(uuid: string, paramId: number): void {dispatcher.dispatchAndForget(this.wclapHovered, uuid, paramId)}
                wclapResizeGui(uuid: string, width: number, height: number): void {
                    dispatcher.dispatchAndForget(this.wclapResizeGui, uuid, width, height)
                }
                wclapShowGui(uuid: string): void {dispatcher.dispatchAndForget(this.wclapShowGui, uuid)}
                wclapHideGui(uuid: string): void {dispatcher.dispatchAndForget(this.wclapHideGui, uuid)}
                wclapStatus(uuid: string, status: WclapStatus): void {dispatcher.dispatchAndForget(this.wclapStatus, uuid, status)}
                wclapRequestSave(uuid: string): void {dispatcher.dispatchAndForget(this.wclapRequestSave, uuid)}
                notifyClipSequenceChanges(changes: ClipSequencingUpdates): void {
                    dispatcher.dispatchAndForget(this.notifyClipSequenceChanges, changes)
                }
                switchMarkerState(state: Nullable<[UUID.Bytes, int]>): void {
                    dispatcher.dispatchAndForget(this.switchMarkerState, state)
                }
                recordingStarted(contextTime: number, position: ppqn, generation: int): void {
                    dispatcher.dispatchAndForget(this.recordingStarted, contextTime, position, generation)
                }
                transportAnchors(anchors: ReadonlyArray<TransportAnchor>): void {
                    dispatcher.dispatchAndForget(this.transportAnchors, anchors)
                }
                ready() {dispatcher.dispatchAndForget(this.ready)}
            })
        this.#memory = createEngineMemory()
        this.#wclap = createWclapBridges(this.#memory, sampleRate, this.#engineToClient, promise => this.#trackResource(promise))
        const {engine, scriptBridges} = instantiateWasmEngine({engineModule, deviceModules, deviceBoxTypes, composites, effectComposites},
            this.#memory, sampleRate, this.#engineToClient, this.#wclap, () => this.#broadcaster ?? null)
        this.#engine = engine
        this.#scriptBridges = scriptBridges
        this.#controlFlags = new Int32Array<SharedArrayBuffer>(controlFlagsBuffer)
        this.#health = controlFlagsBuffer.byteLength >= RenderHealth.bytes
            ? new RenderHealth(controlFlagsBuffer) : new RenderHealth()
        this.#hrClock = new HRClock(hrClockBuffer)
        this.#stateSender = SyncStream.writer(EngineStateSchema(), syncStreamBuffer, state => {
            const view = this.#readState()
            state.position = view.getFloat32(0)
            state.bpm = view.getFloat32(4)
            state.playbackTimestamp = this.#playbackTimestamp
            state.countInBeatsRemaining = view.getFloat32(12)
            state.isPlaying = view.getUint8(16) === 1
            state.isCountingIn = view.getUint8(17) === 1
            state.isRecording = view.getUint8(18) === 1
            state.recordingStopTime = this.#recordingStopTime
            state.compensationLatency = engine.compensation_latency() / sampleRate
            state.compensationExceeded = engine.compensation_exceeded() !== 0
            if (this.#measureLoad) {
                state.perfBuffer.set(this.#perfBuffer)
                state.perfIndex = this.#perfWriteIndex
            }
        })
        this.#broadcaster = this.#terminator.own(LiveStreamBroadcaster.create(messenger, "engine-live-data"))
        const meter = (address: typeof EngineAddresses.PEAKS, kind: number, size: number) => {
            const values = new Float32Array(size)
            const view = new RenderView()
            return this.#broadcaster.broadcastFloats(address, values, subscribed => {
                if (subscribed && kind === 32 && (this.#analysisMask & kind) === 0) {engine.master_read(64)}
                this.#analysisMask = subscribed ? this.#analysisMask | kind : this.#analysisMask & ~kind
                if (!subscribed) {return}
                const pointer = engine.master_read(kind)
                values.set(view.get(this.#memory.buffer, pointer, size))
            })
        }
        const heap = new Float32Array(3)
        this.#preferences = new PreferencesClient(messenger.channel("engine-preferences"), EngineSettingsSchema.parse({}))
        this.#terminator.ownAll(
            meter(EngineAddresses.PEAKS, 0, 4),
            meter(EngineAddresses.SPECTRUM, 1, 512),
            meter(EngineAddresses.SPECTRUM_LOW, 2, 64),
            meter(EngineAddresses.WAVEFORM, 4, 512),
            meter(EngineAddresses.STEREO, 8, 5),
            meter(EngineAddresses.GONIO, 16, GONIO_PAIRS * 2),
            meter(EngineAddresses.LOUDNESS, 32, 5),
            // [heap_used, heap_claimed, committed memory] in bytes (f32 loses sub-KB precision — irrelevant
            // for display). Subscription-gated like the other telemetry: no subscriber, no export calls.
            this.#broadcaster.broadcastFloats(EngineAddresses.HEAP, heap, (hasSubscribers) => {
                if (!hasSubscribers) {return}
                heap[0] = engine.heap_used()
                heap[1] = engine.heap_claimed()
                heap[2] = this.#memory.buffer.byteLength
            }),
            this.#preferences.catchupAndSubscribe(enabled =>
                engine.set_metronome_enabled(enabled ? 1 : 0), "metronome", "enabled"),
            this.#preferences.catchupAndSubscribe(gain =>
                engine.set_metronome_gain(gain), "metronome", "gain"),
            this.#preferences.catchupAndSubscribe(division =>
                engine.set_metronome_beat_sub_division(division), "metronome", "beatSubDivision"),
            this.#preferences.catchupAndSubscribe(monophonic =>
                engine.set_metronome_monophonic(monophonic ? 1 : 0), "metronome", "monophonic"),
            this.#preferences.catchupAndSubscribe(allowTakes =>
                engine.set_allow_takes(allowTakes ? 1 : 0), "recording", "allowTakes"),
            this.#preferences.catchupAndSubscribe(pauseOnLoopDisabled =>
                engine.set_pause_on_loop_disabled(pauseOnLoopDisabled ? 1 : 0), "playback", "pauseOnLoopDisabled"),
            this.#preferences.catchupAndSubscribe(truncate =>
                engine.set_truncate_notes_at_region_end(truncate ? 1 : 0), "playback", "truncateNotesAtRegionEnd"),
            this.#preferences.catchupAndSubscribe(measure =>
                this.#measureLoad = measure, "debug", "dspLoadMeasurement"),
            Communicator.executor<WasmSyncProtocol>(messenger.channel(WASM_SYNC_CHANNEL), {
                applyUpdates: (bytes: ArrayBuffer): void => this.#guarded(() => this.#applyUpdates(bytes)),
                checksum: (bytes: Int8Array): Promise<void> => this.#verifyChecksum(bytes)
            }),
            Communicator.executor<EngineCommands>(messenger.channel("engine-commands"), {
                play: (): void => this.#guarded(() => this.#play()),
                stop: (reset: boolean): void => this.#guarded(() => this.#stop(reset)),
                setPosition: (position: number): void => this.#guarded(() => {
                    this.#playbackTimestamp = position
                    engine.set_position(position)
                    if (!this.#isTransporting() || !SampleStreamReader.hasStreams(engine)) {this.#buffered?.discard()}
                }),
                prepareRecordingState: (countIn: boolean, generation: int): void => this.#guarded(() => {
                    this.#transporting = true
                    this.#recordingGeneration = generation
                    this.#recordingStopTime = Number.NaN
                    engine.prepare_recording_state(countIn ? 1 : 0,
                        this.#preferences.settings.recording.countInBars)
                }),
                stopRecording: (): void => this.#guarded(() => {
                    this.#transporting = false
                    engine.stop_recording()
                    this.#closeRecordingEdge()
                    this.#closeTransportAnchors()
                }),
                queryLoadingComplete: (): Promise<boolean> =>
                    Promise.all(this.#pendingResources).then(() => true),
                panic: (): void => {this.#panic = true},
                wclapOpenGui: (uuid: UUID.Bytes): Promise<WclapGuiInfo> => Promise.resolve(this.#wclap.openGui(UUID.toString(uuid))),
                wclapCloseGui: (uuid: UUID.Bytes): void => this.#wclap.closeGui(UUID.toString(uuid)),
                wclapOpenPanel: (uuid: UUID.Bytes, height: number): Promise<WclapPanelInfo> =>
                    Promise.resolve(this.#wclap.openPanel(UUID.toString(uuid), height)),
                wclapResizeGui: (uuid: UUID.Bytes, width: number, height: number): Promise<WclapGuiSize> =>
                    Promise.resolve(this.#wclap.resizeGui(UUID.toString(uuid), width, height)),
                wclapReceive: (uuid: UUID.Bytes, bytes: ArrayBuffer): void =>
                    this.#guarded(() => this.#wclap.receive(UUID.toString(uuid), bytes)),
                wclapSaveState: (uuid: UUID.Bytes): void => this.#guarded(() => this.#wclap.saveState(UUID.toString(uuid))),
                wclapDescribe: (url: string): Promise<ReadonlyArray<WclapPluginInfo>> => this.#wclap.describe(url),
                wclapRetry: (url: string): void => this.#wclap.retry(url),
                scriptMessage: (uuid: UUID.Bytes, message: unknown): void => this.#scriptBridges.message(UUID.toString(uuid), message),
                overrideDeviceField: (uuid: UUID.Bytes, key: int, value: boolean | number): void => this.#guarded(() => {
                    const pointer = engine.input_reserve(16)
                    new Uint8Array(this.#memory.buffer, pointer, 16).set(uuid)
                    const [kind, bits] = typeof value === "boolean"
                        ? [FieldKind.Bool, value ? 1 : 0]
                        : [FieldKind.Float, new Uint32Array(Float32Array.of(value).buffer)[0]]
                    engine.override_device_field(pointer, key, kind, bits)
                }),
                querySignalGraph: (): Promise<SignalGraph> => Promise.resolve(readSignalGraph(engine, this.#memory)),
                loadClickSound: (index: 0 | 1, data: AudioData): void => this.#guarded(() => {
                    // Tiny PCM (<1s), so the worklet copies it directly (no main-thread staging like frozen).
                    const {frames, numberOfFrames, numberOfChannels, sampleRate} = data
                    const channels = Math.min(numberOfChannels, 2)
                    const pcm = engine.click_allocate(numberOfFrames, channels)
                    if (pcm === 0) {
                        this.#engineToClient.log(`click sound not loaded: no allocation for ${numberOfFrames} frames`)
                        return
                    }
                    for (let channel = 0; channel < channels; channel++) {
                        new Float32Array(this.#memory.buffer, pcm + channel * numberOfFrames * 4, numberOfFrames)
                            .set(frames[channel])
                    }
                    engine.set_click_sound(index, numberOfFrames, channels, sampleRate)
                }),
                setFrozenAudio: (uuid: UUID.Bytes, audioData: Nullable<AudioData>): void => this.#guarded(() => {
                    if (audioData === null) {
                        this.#writeUuid(uuid)
                        engine.clear_frozen_audio()
                        return
                    }
                    const {frames, numberOfFrames, numberOfChannels, sampleRate} = audioData
                    const channels = Math.min(numberOfChannels, 2)
                    const pcm = engine.frozen_allocate(numberOfFrames, channels)
                    if (pcm === 0) { // no engine instance or no room: writing at 0 would corrupt memory (see boot.ts)
                        this.#engineToClient.log(`frozen audio not loaded: no allocation for ${numberOfFrames} frames`)
                        return
                    }
                    for (let channel = 0; channel < channels; channel++) {
                        new Float32Array(this.#memory.buffer, pcm + channel * numberOfFrames * 4, numberOfFrames)
                            .set(frames[channel])
                    }
                    this.#writeUuid(uuid)
                    engine.set_frozen_audio(numberOfFrames, channels, sampleRate)
                }),
                updateMonitoringMap: (map: ReadonlyArray<MonitoringMapEntry>): void => this.#guarded(() => {
                    // [uuid 16][left i32 LE][right i32 LE] per entry; -1 right = mono source.
                    this.#monitoringMap = map
                    const pointer = engine.input_reserve(map.length * 24)
                    const view = new DataView(this.#memory.buffer, pointer, map.length * 24)
                    map.forEach(({uuid, channels}, index) => {
                        new Uint8Array(this.#memory.buffer, pointer + index * 24, 16).set(uuid)
                        view.setInt32(index * 24 + 16, channels[0], true)
                        view.setInt32(index * 24 + 20, channels.length > 1 ? channels[1] : -1, true)
                    })
                    engine.set_monitoring_map(map.length)
                }),
                noteSignal: (signal: NoteSignal): void => this.#guarded(() => this.#noteSignal(signal)),
                ignoreNoteRegion: (uuid: UUID.Bytes): void => this.#guarded(() => {
                    this.#writeUuid(uuid)
                    engine.ignore_note_region()
                }),
                suspendAutomation: (uuid: UUID.Bytes): void => this.#guarded(() => {
                    this.#writeUuid(uuid)
                    engine.suspend_automation()
                }),
                scheduleClipPlay: (clipIds: ReadonlyArray<UUID.Bytes>): void => this.#guarded(() => {
                    if (!this.#isTransporting() && this.#preferences.settings.playback.timestampEnabled) {
                        engine.set_position(this.#playbackTimestamp)
                    }
                    clipIds.forEach(uuid => {
                        this.#writeUuid(uuid)
                        engine.schedule_clip_play()
                    })
                }),
                scheduleClipStop: (trackIds: ReadonlyArray<UUID.Bytes>): void => this.#guarded(() => trackIds.forEach(uuid => {
                    this.#writeUuid(uuid)
                    engine.schedule_clip_stop()
                })),
                // The TS EngineProcessor contract: the main thread's MIDIReceiver hands over its port +
                // SAB ring; the engine's drained MIDI records feed the same MIDISender transport.
                setupMIDI: (port: MessagePort, buffer: SharedArrayBuffer): void => this.#midi.connect(port, buffer),
                terminate: (): void => {
                    this.#valid = false
                    this.#broadcastSubs.forEach(subscription => subscription.terminate())
                    this.#broadcastSubs.length = 0
                    this.#terminator.terminate()
                }
            })
        )
        this.#engineToClient.ready()
    }

    process(inputs: Array<Array<Float32Array>>, outputs: Array<Array<Float32Array>>): boolean {
        if (!this.#valid) {return false} // will not revive
        this.#quantumFrame = isDefined(this.#buffered) ? currentFrame : this.#quantumClock.advance(currentFrame)
        if (Atomics.load(this.#controlFlags, 0) === 1) {
            if (typeof registerProcessor !== "function") {
                outputs[0][0].fill(0)
                outputs[0][1].fill(0)
            }
            this.#stateSender.tryWrite() // keep the UI in sync (stopped transport) while asleep, no DSP
            return true
        }
        if (typeof registerProcessor !== "function") {
            this.#render(inputs, outputs)
            return true
        }
        const {status, error} = tryCatch(() => this.#render(inputs, outputs))
        if (status === "failure") {
            this.#fail(error)
            return false
        }
        return true
    }

    // A failure in a command handler (usually an engine trap) leaves the wasm instance unusable AND would
    // otherwise escape uncaught in the AudioWorkletGlobalScope: invalidate the processor and escalate through
    // engineToClient.error carries the wasm panic message to the studio.
    #fail(error: unknown): void {
        if (!this.#valid) {return}
        this.#valid = false
        this.#engineToClient.error(describeEngineTrap(this.#engine, this.#memory, error))
        this.#terminator.terminate()
    }

    #trackResource(promise: Promise<unknown>): void {
        const guarded = promise.catch(() => {})
        this.#pendingResources.add(guarded)
        guarded.finally(() => this.#pendingResources.delete(guarded))
    }

    #guarded(exec: Exec): void {
        if (!this.#valid) {return}
        const {status, error} = tryCatch(exec)
        if (status === "failure") {this.#fail(error)}
    }

    // The engine refreshes a rolling 32-byte checksum after every applied transaction; the main thread sends
    // the source graph's checksum through the same ordered channel, so equality proves the mirror still
    // tracks the source. A divergence permanently desyncs playback: escalate so the studio's restart flow
    // reboots from a fresh full dump.
    #verifyChecksum(bytes: Int8Array): Promise<void> {
        const pointer = this.#engine.checksum_ptr() // may compute lazily and grow: call BEFORE reading buffer
        const local = new Int8Array(this.#memory.buffer, pointer, 32)
        if (bytes.length === local.length && bytes.every((byte, index) => byte === local[index])) {
            return Promise.resolve()
        }
        const error = new Error("box-graph checksum mismatch: the engine mirror diverged from the source graph")
        this.#engineToClient.error(error)
        return Promise.reject(error)
    }

    #report(message: string): void {
        if (this.#quantumFrame < this.#nextReportFrame) {
            this.#suppressedReports++
            return
        }
        const suppressed = this.#suppressedReports
        this.#nextReportFrame = this.#quantumFrame + sampleRate
        this.#suppressedReports = 0
        this.#engineToClient.report(suppressed > 0 ? `${message} (${suppressed} additional engine reports suppressed)` : message)
    }

    #render(inputs: Array<Array<Float32Array>>, outputs: Array<Array<Float32Array>>): void {
        const mainOutput = outputs[0]
        const monitorOutput = outputs[1]
        if (this.#panic) {return panic("Manual Panic")}
        if (this.#measureLoad) {this.#hrClock.start()}
        const engine = this.#engine
        // EFFECTS monitoring: stage the live input channels for the in-chain injectors, render, then hand
        // each mapped unit's strip output back on the 2nd worklet output (the MonitoringRouter return).
        const monitoring = this.#monitoringMap
        if (monitoring.length > 0) {
            const input = inputs[0] ?? []
            const inputPtr = engine.monitor_input_ptr()
            const staging = this.#stagingView.get(this.#memory.buffer, inputPtr, MonitorChannels * RenderQuantum)
            staging.fill(0.0)
            for (const {channels} of monitoring) {
                for (const channel of channels) {
                    const source = input[channel]
                    if (source !== undefined && channel < MonitorChannels) {staging.set(source, channel * RenderQuantum)}
                }
            }
        }
        engine.render()
        this.#scriptBridges.afterRender()
        this.#announceEdges(engine)
        if (engine.report_message_len() > 0) {
            takeReportMessage(engine, this.#memory).ifSome(message => this.#report(message))
        }
        if (engine.notice_message_len() > 0) {
            for (const notice of takeNotices(engine, this.#memory)) {this.#engineToClient.notice(notice)}
        }
        if (monitoring.length > 0 && monitorOutput !== undefined) {
            const outputPtr = engine.monitor_output_ptr()
            const memory = this.#memory.buffer
            for (const {channels} of monitoring) {
                for (const channel of channels) {
                    const target = monitorOutput[channel]
                    if (isDefined(target) && channel >= 0 && channel < MonitorChannels) {
                        const offset = outputPtr + channel * RenderQuantum * Float32Array.BYTES_PER_ELEMENT
                        target.set(this.#monitorViews[channel].get(memory, offset, RenderQuantum))
                    }
                }
            }
        }
        const frames = mainOutput[0].length // the render quantum (128)
        const buffer = this.#memory.buffer // re-read each block: talc may have grown the buffer
        const pointer = engine.output_ptr()
        const left = this.#leftView.get(buffer, pointer, frames)
        const right = this.#rightView.get(buffer, pointer + frames * Float32Array.BYTES_PER_ELEMENT, frames)
        const counts = this.#outputGuard.copy(left, right, mainOutput)
        const health = this.#health
        engine.master_process(health.constrained ? this.#analysisMask & 40 : this.#analysisMask)
        this.#syncBroadcasts()
        this.#broadcaster.flush()
        this.#stateSender.tryWrite()
        this.#drainClipChanges()
        this.#drainMarkerChanges()
        if (this.#midi.drain(engine, this.#memory, this.#quantumFrame / sampleRate * 1000)) {
            this.#buffered?.protectBlock()
        }
        const elapsed = this.#measureLoad ? this.#hrClock.end() : 0
        this.#updateHealth(elapsed)
        health.publish(elapsed, this.#memory.buffer.byteLength / 65536, this.#voiceCount, counts.clipped, counts.invalid)
        if (this.#measureLoad) {
            if (elapsed > 0.0) {
                this.#perfBuffer[this.#perfWriteIndex] = elapsed
                this.#perfWriteIndex = (this.#perfWriteIndex + 1) % PERF_BUFFER_SIZE
            }
        }
    }

    #updateHealth(elapsed: number): void {
        const health = this.#health
        const adaptive = health.adaptive
        if (adaptive && elapsed > 0 && elapsed >= RenderQuantum / sampleRate * 900) {
            if (++this.#slowBlocks >= 8) {this.#cooldown = Math.ceil(5 * sampleRate / RenderQuantum)}
        } else {
            this.#slowBlocks = Math.max(0, this.#slowBlocks - 1)
        }
        if (!adaptive) {this.#cooldown = this.#slowBlocks = 0}
        const constrained = adaptive && (this.#cooldown > 0 || health.pressure)
        if (this.#cooldown > 0) {this.#cooldown--}
        if (constrained !== health.constrained || (this.#quantumFrame / RenderQuantum & 31) === 0) {
            health.constrained = constrained
            if (this.#broadcastBuffer === this.#memory.buffer) {
                this.#voiceCount = 0
                for (const sampler of this.#samplers) {
                    this.#voiceCount += sampler[0]
                    sampler[1] = Number(constrained)
                }
            }
        }
        const transporting = this.#transporting || this.#anchorEdges.wasPlaying
        if (!this.#profileRunning && health.profiling === -1 && !transporting) {
            this.#engine.profile_enable()
            this.#profileRunning = true
            health.profiling = -2
        }
        if (!this.#profileRunning) {return}
        if (transporting) {
            this.#profileBlocks++
            return
        }
        if (this.#profileBlocks === 0 && health.profiling !== -3) {return}
        const capacity = health.report.length
        const pointer = this.#engine.input_reserve(capacity)
        const size = this.#engine.profile_report(pointer, capacity)
        health.report.set(new Uint8Array(this.#memory.buffer, pointer, size))
        this.#engine.profile_disable()
        this.#profileRunning = false
        this.#profileBlocks = 0
        health.profiling = size
    }

    // the quantum frame is the quantum start, the state position is post-render: report the quantum end
    #announceEdges(engine: EngineExports): void {
        const view = this.#readState()
        const position = view.getFloat32(0)
        const isPlaying = view.getUint8(16) === 1
        const pauseSample = engine.transport_pause_sample()
        if (pauseSample >= 0) {this.#transporting = false}
        const isRecording = view.getUint8(18) === 1
        if (this.#recordingStartEdge.wasRecording && !isRecording) {
            this.#recordingStopTime = pauseSample >= 0
                ? (this.#quantumFrame + pauseSample) / sampleRate : this.#quantumEndTime()
        }
        if (this.#recordingStartEdge.observe(isRecording)) {
            this.#engineToClient.recordingStarted(this.#quantumEndTime(), position,
                this.#recordingGeneration)
        }
        const jumps = this.#jumps
        jumps.length = 0
        const count = engine.transport_jump_count()
        for (let index = 0; index < count; index++) {
            jumps.push({sample: engine.transport_jump_sample(index), position: engine.transport_jump_position(index)})
        }
        const anchors = this.#anchorEdges.observeBlock(this.#quantumFrame, sampleRate, isPlaying, isRecording,
            position, jumps, pauseSample)
        if (anchors.length > 0) {
            this.#buffered?.protectBlock()
            this.#engineToClient.transportAnchors(anchors)
        }
    }

    // commands run between renders: the last rendered quantum's end is the first frame the stop excludes
    #closeRecordingEdge(): void {
        if (this.#recordingStartEdge.wasRecording) {this.#recordingStopTime = this.#quantumEndTime()}
        this.#recordingStartEdge.reset()
    }

    #quantumEndTime(): number {return (this.#quantumFrame + RenderQuantum) / sampleRate}

    #closeTransportAnchors(contextTime = this.#quantumEndTime()): void {
        this.#anchorEdges.close(contextTime).ifSome(anchor => this.#engineToClient.transportAnchors([anchor]))
    }

    // Forward the engine's queued clip transitions to the client (TS `clipSequencing.changes()` +
    // `notifyClipSequenceChanges`): 20-byte records [uuid 16][kind u32 LE].
    #drainClipChanges(): void {
        const engine = this.#engine
        const count = engine.clip_changes_count()
        if (count === 0) {return}
        const pointer = engine.input_reserve(count * 20)
        const taken = engine.clip_changes_take(pointer)
        const view = new DataView(this.#memory.buffer, pointer, taken * 20)
        const started: Array<UUID.Bytes> = []
        const stopped: Array<UUID.Bytes> = []
        const obsolete: Array<UUID.Bytes> = []
        for (let index = 0; index < taken; index++) {
            const uuid = new Uint8Array(this.#memory.buffer, pointer + index * 20, 16).slice() as UUID.Bytes
            const kind = view.getUint32(index * 20 + 16, true)
            if (kind === 0) {started.push(uuid)} else if (kind === 1) {stopped.push(uuid)} else {obsolete.push(uuid)}
        }
        this.#engineToClient.notifyClipSequenceChanges({started, stopped, obsolete})
    }

    // Forward the engine's queued marker-state changes to the client (TS BlockRenderer's
    // `switchMarkerState([uuid, count] | null)`): 24-byte records [uuid 16][count u32 LE][flag u32 LE].
    #drainMarkerChanges(): void {
        const engine = this.#engine
        const count = engine.marker_changes_count()
        if (count === 0) {return}
        const pointer = engine.input_reserve(count * 24)
        const taken = engine.marker_changes_take(pointer)
        const view = new DataView(this.#memory.buffer, pointer, taken * 24)
        for (let index = 0; index < taken; index++) {
            const active = view.getUint32(index * 24 + 20, true) === 1
            if (active) {
                const uuid = new Uint8Array(this.#memory.buffer, pointer + index * 24, 16).slice() as UUID.Bytes
                this.#engineToClient.switchMarkerState([uuid, view.getUint32(index * 24 + 16, true)])
            } else {
                this.#engineToClient.switchMarkerState(null)
            }
        }
    }

    #writeUuid(uuid: UUID.Bytes): void {
        const pointer = this.#engine.input_reserve(16)
        new Uint8Array(this.#memory.buffer, pointer, 16).set(uuid)
    }

    #noteSignal(signal: NoteSignal): void {
        this.#writeUuid(signal.uuid)
        if (NoteSignal.isOn(signal)) {
            this.#engine.note_signal_on(signal.pitch, signal.velocity)
        } else if (NoteSignal.isOff(signal)) {
            this.#engine.note_signal_off(signal.pitch)
        } else if (NoteSignal.isAudition(signal)) {
            this.#engine.note_signal_audition(signal.pitch, signal.duration, signal.velocity)
        }
    }

    #play(): void {
        if (this.#preferences.settings.playback.timestampEnabled) {
            this.#engine.set_position(this.#playbackTimestamp)
            this.#buffered?.discard()
        }
        this.#transporting = true
        this.#engine.play()
    }

    #stop(reset: boolean): void {
        // The engine can start transporting on its own (a clip launch), so consult ITS state too — the
        // local flag alone would misread a clip-launched playback as "not transporting" and hard-reset.
        const view = this.#readState()
        const wasTransporting = this.#transporting || view.getUint8(16) === 1
        const wasRecording = view.getUint8(17) === 1 || view.getUint8(18) === 1
        this.#transporting = false
        this.#engine.pause()
        this.#closeRecordingEdge()
        const buffered = this.#buffered
        const hardStop = reset || !wasTransporting
        if (hardStop && !wasRecording && isDefined(buffered) && buffered.discard()) {
            this.#closeTransportAnchors(buffered.ring.consumedFrame / sampleRate)
        } else {
            this.#closeTransportAnchors()
        }
        if (wasRecording) {
            // TS `#stop`: leaving a recording returns the playhead to where playback started (or 0).
            this.#engine.set_position(this.#preferences.settings.playback.timestampEnabled ? this.#playbackTimestamp : 0.0)
        }
        if (hardStop) {
            this.#engine.stop_faded() // rewinds to 0, resets every plugin (voices, tails, detectors) after a faded quantum
            this.#playbackTimestamp = 0.0
            this.#engine.master_read(128)
        }
    }

    #readState(): DataView {
        const buffer = this.#memory.buffer
        // ENGINE_STATE is static for this instance, but growth detaches the old view.
        if (this.#stateView.buffer !== buffer) {
            this.#stateView = new DataView(buffer, this.#engine.engine_state_ptr(), this.#engine.engine_state_len())
        }
        return this.#stateView
    }

    #isTransporting(): boolean {
        const view = this.#readState()
        return this.#transporting || view.getUint8(16) === 1
    }

    #applyUpdates(bytes: ArrayBuffer): void {
        if (this.#measureLoad) {this.#hrClock.start()}
        const array = new Uint8Array(bytes)
        const pointer = this.#engine.input_reserve(array.length)
        new Uint8Array(this.#memory.buffer, pointer, array.length).set(array)
        const rejected = this.#engine.apply_updates(array.length)
        if (this.#bound && this.#engine.compensation_pending() !== 0) {this.#outputGuard.transition()}
        if (rejected !== 0) {
            this.#fail(new Error(`apply_updates rejected a transaction (code ${rejected})`))
            return
        }
        if (!this.#bound && this.#engine.bind() === 0) {this.#bound = true}
        // A transaction may have added AudioFileBoxes / SoundfontFileBox targets; dispatch their loads.
        drainResourceRequests(this.#engine, this.#memory, this.#engineToClient, this.#pendingResources,
            sampleRate, error => this.#fail(error), this.#fetchSample)
        if (this.#measureLoad) {
            const elapsed = this.#hrClock.end()
            const budgetMs = RenderQuantum / sampleRate * 1000
            if (elapsed >= budgetMs) {
                this.#report(`Project update took ${elapsed.toFixed(2)} ms (${array.length} bytes, ${budgetMs.toFixed(2)} ms audio block)`)
            }
        }
    }

    // Mirror the engine's broadcast table onto the LiveStreamBroadcaster whenever its generation moved (a
    // reconcile registered or swept telemetry slots): terminate every stale package, then register each entry
    // as a package whose Float32Array view points straight into wasm memory — the broadcaster reads the LIVE
    // values at flush, so the render path never copies. A grow DETACHES those held views (non-shared
    // memory relocates), so a buffer identity change forces re-registration.
    #syncBroadcasts(): void {
        const buffer = this.#memory.buffer
        if (buffer !== this.#broadcastBuffer) {
            this.#broadcastBuffer = buffer
            this.#broadcastGeneration = -1
        }
        const generation = this.#engine.broadcast_generation()
        if (generation === this.#broadcastGeneration) {return}
        this.#broadcastGeneration = generation
        this.#broadcastSubs.forEach(subscription => subscription.terminate())
        this.#broadcastSubs.length = 0
        this.#samplers.length = 0
        const count = this.#engine.broadcast_count()
        for (let index = 0; index < count; index++) {
            const recordPtr = this.#engine.input_reserve(48)
            if (this.#engine.broadcast_entry(index, recordPtr) === 0) {continue}
            // [uuid 16][package_type u32][ptr u32][len u32][keys_count u32][keys u16 x 8], little-endian
            const record = new DataView(this.#memory.buffer, recordPtr, 48)
            const uuid = new Uint8Array(this.#memory.buffer, recordPtr, 16).slice()
            const packageType = record.getUint32(16, true)
            const pointer = record.getUint32(20, true)
            const length = record.getUint32(24, true)
            const keysCount = record.getUint32(28, true)
            const keys: Array<number> = []
            for (let position = 0; position < keysCount; position++) {
                keys.push(record.getUint16(32 + position * 2, true))
            }
            if (packageType === 1 && keysCount === 1 && keys[0] === 61001 && length === 2) {
                const sampler = new Float32Array(this.#memory.buffer, pointer, length)
                sampler[1] = Number(this.#health.constrained)
                this.#samplers.push(sampler)
                continue
            }
            const address = Address.compose(uuid, ...keys)
            if (packageType === 0) { // PackageType.Float
                const values = new Float32Array(this.#memory.buffer, pointer, length)
                this.#broadcastSubs.push(this.#broadcaster.broadcastFloat(address, () => values[0]))
            } else if (packageType === 2) { // INT RING: [0] = the device's write index, [1..] = i32 payloads
                const ints = new Int32Array(this.#memory.buffer, pointer, length)
                const ring = new Int32Array(this.#memory.buffer, pointer + 4, length - 1)
                this.#broadcastSubs.push(this.#broadcaster.broadcastIntegers(address, ring, () => {
                    // Consume-on-read (TS Velocity: sentinel at the write index, then reset).
                    ring[Math.min(ints[0], ring.length - 1)] = 0
                    ints[0] = 0
                }))
            } else if (packageType === 3) { // INT ARRAY: a plain i32 mirror (e.g. the unit's note bits)
                const ints = new Int32Array(this.#memory.buffer, pointer, length)
                this.#broadcastSubs.push(this.#broadcaster.broadcastIntegers(address, ints, () => {}))
            } else { // PackageType.FloatArray
                const values = new Float32Array(this.#memory.buffer, pointer, length)
                this.#broadcastSubs.push(this.#broadcaster.broadcastFloats(address, values,
                    hasSubscribers => this.#engine.broadcast_set_active(index, hasSubscribers ? 1 : 0)))
            }
        }
    }

}

const registration = import.meta.url.match(/[?&]opendawProcessor=(dev-[0-9a-f-]{36})(?:&|$)/)
if (typeof registerProcessor === "function") {
    const name = registration?.[1] ?? WASM_ENGINE_PROCESSOR_NAME
    registerProcessor(name, WasmEngineProcessor)
    registerProcessor(name + "-pcm", class extends AudioWorkletProcessor {
        readonly #ring: PlaybackRing

        constructor({processorOptions}: {processorOptions: SharedArrayBuffer}) {
            super()
            this.#ring = new PlaybackRing(processorOptions)
        }

        process(inputs: Array<Array<Float32Array>>, outputs: Array<Array<Float32Array>>): boolean {
            this.#ring.pull(outputs[0][0], outputs[0][1], currentFrame)
            return true
        }
    })
} else {
    globalThis.onmessage = ({data}: MessageEvent<{
        port: MessagePort, processorOptions: EngineProcessorAttachment, buffer: SharedArrayBuffer, rate: number
    }>) => {
        globalThis.onmessage = null
        const {port, processorOptions, buffer, rate} = data
        const clock = {currentFrame: 0, currentTime: 0}
        Object.assign(globalThis, {playbackPort: port, sampleRate: rate})
        Object.defineProperties(globalThis, {
            currentFrame: {get: () => clock.currentFrame},
            currentTime: {get: () => clock.currentTime}
        })
        const ring = new PlaybackRing(buffer)
        const buffered = new BufferedTransport(ring)
        const processor = new WasmEngineProcessor({processorOptions, buffered})
        const left = new Float32Array(RenderQuantum)
        const right = new Float32Array(RenderQuantum)
        const inputs: Array<Array<Float32Array>> = [[]]
        const outputs = [[left, right]]
        const resume = new MessageChannel()
        const yieldToMessages = () => new Promise<void>(resolve => {
            resume.port1.onmessage = () => resolve()
            resume.port2.postMessage(null)
        })
        const pump = async () => {
            await ring.waitForClock()
            for (;;) {
                for (let block = 0; block < PlaybackRing.capacity && ring.depth < PlaybackRing.capacity; block++) {
                    clock.currentFrame = ring.nextFrame
                    clock.currentTime = clock.currentFrame / rate
                    if (!processor.process(inputs, outputs)) {return}
                    buffered.push(left, right)
                }
                const wait = ring.waitForSpace()
                await (wait === "refill" ? yieldToMessages() : wait)
            }
        }
        pump().finally(() => {
            resume.port1.close()
            resume.port2.close()
        }).catch(error => {setTimeout(() => {throw error}, 0)})
    }
}

export {} // isolate this file's module scope from other worklets
