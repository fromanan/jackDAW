import {describe, expect, it} from "vitest"
import {DefaultObservableValue, isDefined, MutableObservableOption, Option, Terminable, UUID} from "@opendaw/lib-std"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import type {ProjectEnv} from "./ProjectEnv"
import type {RestartWorklet} from "./Project"
import type {EngineWorklet} from "../EngineWorklet"

// Reproduces live error 1083 (No profile available). Project.startAudioWorklet's error handler awaits
// restart.unload (the "Restart Engine" dialog) and then restarted unconditionally. When the project was closed
// while the dialog was open (closing the profile terminates the project), the chain resurrected an engine for a
// dead project and restart.load switched back to a project screen without a profile, panicking in
// StudioService.get profile. The handler must bail after unload once the project is terminated.

if (!isDefined(Reflect.get(globalThis, "AudioWorkletNode"))) {
    Reflect.set(globalThis, "AudioWorkletNode", class {})
}

const createSampleManager = () => ({
    getOrCreate: (uuid: UUID.Bytes) => ({
        get data() {return Option.None},
        get peaks() {return Option.None},
        get uuid() {return uuid},
        get state() {return {type: "idle"} as const},
        invalidate() {},
        subscribe: () => Terminable.Empty
    }),
    record: () => {}, invalidate: () => {}, remove: () => {}, register: () => Terminable.Empty
})

const createFakeWorklet = (routing = false, buffered = false) => {
    const listeners = new Map<string, Set<(event: unknown) => void>>()
    return {
        playbackTimestamp: new DefaultObservableValue(0),
        countInBeatsRemaining: new DefaultObservableValue(0),
        compensationLatency: new DefaultObservableValue(0),
        compensationExceeded: new DefaultObservableValue(false),
        position: new DefaultObservableValue(0),
        bpm: new DefaultObservableValue(120),
        isPlaying: new DefaultObservableValue(false),
        isRecording: new DefaultObservableValue(false),
        isCountingIn: new DefaultObservableValue(false),
        markerState: new DefaultObservableValue(null),
        cpuLoad: new DefaultObservableValue(0),
        recordingStart: new MutableObservableOption(),
        subscribeTransportAnchors: () => Terminable.Empty,
        preferences: {update: () => {}, subscribeAll: () => Terminable.Empty},
        renderHealth: {buffered},
        setPosition(value: number) {this.position.setValue(value)},
        play() {this.isPlaying.setValue(true)},
        prepareRecordingState() {this.isRecording.setValue(true)},
        stopRecording() {this.isRecording.setValue(false)},
        context: {destination: {}, state: "running"},
        addEventListener: (type: string, listener: (event: unknown) => void) => {
            if (!listeners.has(type)) {listeners.set(type, new Set())}
            listeners.get(type)?.add(listener)
        },
        removeEventListener: (type: string, listener: (event: unknown) => void) => {
            listeners.get(type)?.delete(listener)
        },
        dispatch: (type: string, event: unknown) => listeners.get(type)?.forEach(listener => listener(event)),
        connect: () => {},
        isReady: () => routing ? Promise.resolve() : new Promise(() => {}),
        terminate: () => {}
    }
}

type FakeWorklet = ReturnType<typeof createFakeWorklet>

const createEnv = (worklets: Array<FakeWorklet>, routing = false): ProjectEnv => ({
    audioContext: undefined,
    audioWorklets: {
        createEngine: ({project}: {project: import("./Project").Project}) => {
            const worklet = createFakeWorklet(routing, project.engine.routing.select(routing))
            worklets.push(worklet)
            return worklet
        }
    },
    sampleManager: createSampleManager(),
    soundfontManager: undefined, sampleService: undefined, soundfontService: undefined
}) as unknown as ProjectEnv

const flushRestartChain = () => new Promise(resolve => setTimeout(resolve, 0))

describe("Worklet restart chain on a terminated project (live error 1083)", () => {
    it("does not restart the engine when the project was terminated during unload", async () => {
        const {Project} = await import("./Project")
        const worklets: Array<FakeWorklet> = []
        const project = Project.fromSkeleton(createEnv(worklets),
            ProjectSkeleton.empty({createDefaultUser: true, createOutputMaximizer: false}))
        const loads: Array<EngineWorklet> = []
        const restart: RestartWorklet = {
            unload: async () => project.terminate(),
            load: (engine: EngineWorklet) => loads.push(engine)
        }
        project.startAudioWorklet(restart, {})
        expect(worklets.length).toBe(1)
        worklets[0].dispatch("processorerror", {type: "processorerror"})
        await flushRestartChain()
        expect(worklets.length, "no engine resurrected for a terminated project").toBe(1)
        expect(loads.length, "restart.load must not fire after termination").toBe(0)
    })
    it("unloads without recreating the processor when recovery requires a page refresh", async () => {
        const {Project} = await import("./Project")
        const worklets: Array<FakeWorklet> = []
        const project = Project.fromSkeleton(createEnv(worklets),
            ProjectSkeleton.empty({createDefaultUser: true, createOutputMaximizer: false}))
        const unloaded: Array<unknown> = []
        const event = {type: "processorerror"}
        const loaded: Array<EngineWorklet> = []
        project.startAudioWorklet({
            unload: async error => {
                unloaded.push(error)
                return false
            },
            load: worklet => loaded.push(worklet)
        }, {})
        worklets[0].dispatch("processorerror", event)
        await flushRestartChain()
        expect(unloaded).toEqual([event])
        expect(loaded).toEqual([])
        expect(project.engine.worklet.isEmpty()).toBe(true)
        expect(worklets.length).toBe(1)
        project.terminate()
    })
    it("permits a manual restart before the processor is ready", async () => {
        const {EngineFacade} = await import("../EngineFacade")
        const {Project} = await import("./Project")
        const worklets: Array<FakeWorklet> = []
        const project = Project.fromSkeleton(createEnv(worklets),
            ProjectSkeleton.empty({createDefaultUser: true, createOutputMaximizer: false}))
        const loaded: Array<EngineWorklet> = []
        const failed: Array<unknown> = []
        project.startAudioWorklet({
            unload: async () => {},
            load: worklet => loaded.push(worklet),
            failedToStart: event => failed.push(event)
        }, {})
        worklets[0].dispatch(EngineFacade.RestartEvent, new Event(EngineFacade.RestartEvent))
        await flushRestartChain()
        expect(failed).toEqual([])
        expect(loaded).toEqual([worklets[1]])
        expect(worklets.length).toBe(2)
        project.terminate()
    })
    it("still restarts the engine when the project is alive", async () => {
        const {Project} = await import("./Project")
        const worklets: Array<FakeWorklet> = []
        const project = Project.fromSkeleton(createEnv(worklets),
            ProjectSkeleton.empty({createDefaultUser: true, createOutputMaximizer: false}))
        const loads: Array<EngineWorklet> = []
        const restart: RestartWorklet = {
            unload: async () => {},
            load: (engine: EngineWorklet) => loads.push(engine)
        }
        project.startAudioWorklet(restart, {})
        worklets[0].dispatch("processorerror", {type: "processorerror"})
        await flushRestartChain()
        expect(worklets.length, "a fresh engine was booted").toBe(2)
        expect(loads.length).toBe(1)
        expect(loads[0], "load receives the fresh engine").toBe(worklets[1])
        project.terminate()
    })
})

describe("Engine that cannot start (live errors 1240 to 1264, 1310 to 1315)", () => {
    const start = async (ready: boolean) => {
        const {Project} = await import("./Project")
        const worklets: Array<FakeWorklet> = []
        const env = createEnv(worklets)
        const createEngine = env.audioWorklets.createEngine
        Reflect.set(env.audioWorklets, "createEngine", (...args: Parameters<typeof createEngine>) => {
            const worklet = createEngine(...args)
            if (ready) {Reflect.set(worklet, "isReady", () => Promise.resolve())}
            return worklet
        })
        const project = Project.fromSkeleton(env, ProjectSkeleton.empty({createDefaultUser: true, createOutputMaximizer: false}))
        const failed: Array<unknown> = []
        const unloaded: Array<unknown> = []
        const restart: RestartWorklet = {
            unload: async event => {unloaded.push(event)},
            load: () => {},
            failedToStart: event => {failed.push(event)}
        }
        project.startAudioWorklet(restart, {})
        await flushRestartChain()
        return {project, worklets, failed, unloaded}
    }
    it("an error before the processor is ready calls failedToStart and does not restart", async () => {
        const {project, worklets, failed, unloaded} = await start(false)
        const event = {type: "processorerror"}
        worklets[0].dispatch("processorerror", event)
        await flushRestartChain()
        expect(failed).toEqual([event])
        expect(unloaded.length).toBe(0)
        expect(worklets.length, "no restart").toBe(1)
        project.terminate()
    })
    it("an error after the processor is ready still restarts", async () => {
        const {project, worklets, failed, unloaded} = await start(true)
        worklets[0].dispatch("processorerror", {type: "processorerror"})
        await flushRestartChain()
        expect(failed.length).toBe(0)
        expect(unloaded.length).toBe(1)
        expect(worklets.length).toBe(2)
        project.terminate()
    })
})

it("switches for a take, keeps direct for a monitor and returns to buffering after stop", async () => {
    const {Project} = await import("./Project")
    const worklets: Array<FakeWorklet> = []
    const project = Project.fromSkeleton(createEnv(worklets, true),
        ProjectSkeleton.empty({createDefaultUser: true, createOutputMaximizer: false}))
    project.startAudioWorklet({unload: async () => true, load: () => {}}, {})
    expect(worklets[0].renderHealth.buffered).toBe(true)
    worklets[0].position.setValue(1920)
    await project.recordingSession.start(false)
    expect(worklets).toHaveLength(2)
    expect(worklets[1].renderHealth.buffered).toBe(false)
    expect(worklets[1].isRecording.getValue()).toBe(true)
    expect(worklets[1].position.getValue()).toBe(1920)
    const monitor = project.engine.acquireDirectPlayback()
    worklets[1].isPlaying.setValue(true)
    project.stopRecording()
    await project.engine.routing.ready()
    expect(worklets).toHaveLength(2)
    monitor.terminate()
    await project.engine.routing.ready()
    expect(worklets).toHaveLength(2)
    worklets[1].isPlaying.setValue(false)
    await project.engine.routing.ready()
    expect(worklets).toHaveLength(3)
    expect(worklets[2].renderHealth.buffered).toBe(true)
    project.terminate()
})
