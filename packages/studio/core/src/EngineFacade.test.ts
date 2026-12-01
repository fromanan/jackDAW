import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"
import {BufferUnderrunDetector} from "./BufferUnderrunDetector"
import {DefaultObservableValue, isDefined, MutableObservableOption, Terminable, UUID} from "@opendaw/lib-std"
import {AudioContexts} from "./AudioContexts"
import {EngineFacade} from "./EngineFacade"
import type {EngineWorklet} from "./EngineWorklet"

if (!isDefined(Reflect.get(globalThis, "AudioWorkletNode"))) {
    Reflect.set(globalThis, "AudioWorkletNode", class {})
}

// records every transport call the facade forwards to the engine
const createFakeWorklet = () => {
    const calls: Array<string> = []
    const worklet = {
        calls,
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
        subscribeClipNotification: vi.fn(() => Terminable.create(() => calls.push("unsubscribeClip"))),
        preferences: {update: () => {}, subscribeAll: () => Terminable.Empty},
        context: {state: "running"},
        play: () => calls.push("play"),
        dispatchEvent: (event: Event) => calls.push(event.type),
        stop: (reset: boolean) => calls.push(`stop:${reset}`),
        stopOnOverload: () => {
            calls.push("stop:false")
            return true
        },
        setPosition: (position: number) => calls.push(`position:${position}`),
        prepareRecordingState: (countIn: boolean) => calls.push(`record:${countIn}`),
        stopRecording: () => calls.push("stopRecording"),
        scheduleClipPlay: () => calls.push("clipPlay"),
        scheduleClipStop: () => calls.push("clipStop"),
        panic: () => calls.push("panic"),
        registerMonitoringSource: (uuid: UUID.Bytes, _node: AudioNode, numChannels: 1 | 2) =>
            calls.push(`monitor:${UUID.toString(uuid)}:${numChannels}`),
        unregisterMonitoringSource: (uuid: UUID.Bytes) => calls.push(`unmonitor:${UUID.toString(uuid)}`),
        terminate: () => {}
    }
    return worklet
}

const createFacade = (attached: boolean = true) => {
    const facade = new EngineFacade()
    const worklet = createFakeWorklet()
    const attach = () => facade.setWorklet(worklet as unknown as EngineWorklet)
    if (attached) {attach()}
    return {facade, worklet, attach}
}

describe("EngineFacade before worklet startup", () => {
    it("binds clip listeners on attachment and releases them on teardown", () => {
        const {facade, worklet, attach} = createFacade(false)
        const subscription = facade.subscribeClipNotification(() => {})
        expect(worklet.subscribeClipNotification).not.toHaveBeenCalled()
        attach()
        expect(worklet.subscribeClipNotification).toHaveBeenCalledOnce()
        subscription.terminate()
        expect(worklet.calls).toEqual(["unsubscribeClip"])
    })
})

const driveEverything = (facade: EngineFacade) => {
    facade.play()
    facade.stop(true)
    facade.setPosition(960)
    facade.prepareRecordingState(true)
    facade.scheduleClipPlay([UUID.generate()])
    facade.scheduleClipStop([UUID.generate()])
}

describe("EngineFacade transport lock", () => {
    it("forwards every transport call while unlocked", () => {
        const {facade, worklet} = createFacade()
        driveEverything(facade)
        expect(worklet.calls).toEqual(["play", "stop:true", "position:960", "record:true", "clipPlay", "clipStop"])
        expect(facade.transportLocked.getValue()).toBe(false)
    })
    it("ignores every transport call while locked", () => {
        const {facade, worklet} = createFacade()
        const lock = facade.lockTransport()
        expect(facade.transportLocked.getValue()).toBe(true)
        driveEverything(facade)
        expect(worklet.calls).toEqual([])
        lock.terminate()
    })
    it("lets only the lock drive the transport", () => {
        const {facade, worklet} = createFacade()
        const lock = facade.lockTransport()
        lock.setPosition(1920)
        lock.play()
        lock.stop()
        lock.stop(true)
        expect(worklet.calls).toEqual(["position:1920", "play", "stop:false", "stop:true"])
        lock.terminate()
    })
    it("keeps the safety exits open while locked", () => {
        const {facade, worklet} = createFacade()
        const lock = facade.lockTransport()
        facade.stopRecording()
        facade.panic()
        facade.stopOnOverload()
        expect(worklet.calls).toEqual(["stopRecording", "panic", "stop:false"])
        lock.terminate()
    })
    it("gives control back on release and disarms the released lock", () => {
        const {facade, worklet} = createFacade()
        const lock = facade.lockTransport()
        lock.terminate()
        expect(facade.transportLocked.getValue()).toBe(false)
        lock.play()
        expect(worklet.calls).toEqual([])
        facade.play()
        expect(worklet.calls).toEqual(["play"])
    })
    it("notifies observers when the lock changes", () => {
        const {facade} = createFacade()
        const states: Array<boolean> = []
        facade.transportLocked.subscribe(owner => states.push(owner.getValue()))
        const lock = facade.lockTransport()
        lock.terminate()
        lock.terminate()
        expect(states).toEqual([true, false])
    })
    it("refuses a second lock while one is held", () => {
        const {facade} = createFacade()
        const lock = facade.lockTransport()
        expect(() => facade.lockTransport()).toThrow()
        lock.terminate()
        facade.lockTransport().terminate()
    })
    it("survives an engine restart", () => {
        const {facade} = createFacade()
        const lock = facade.lockTransport()
        const next = createFakeWorklet()
        facade.setWorklet(next as unknown as EngineWorklet)
        facade.play()
        lock.play()
        expect(next.calls).toEqual(["play"])
        lock.terminate()
    })
    it("old locks cannot release a newer lock", () => {
        const {facade} = createFacade()
        const first = facade.lockTransport()
        first.terminate()
        const second = facade.lockTransport()
        first.terminate()
        expect(facade.transportLocked.getValue()).toBe(true)
        second.terminate()
    })
})

describe("EngineFacade playback while audio resumes", () => {
    afterEach(() => vi.restoreAllMocks())
    it("escalates a closed context without sending Play", () => {
        const {facade, worklet} = createFacade()
        worklet.context.state = "closed"
        facade.play()
        expect(worklet.calls).toEqual(["error"])
    })
    it("only starts playback for the latest request", async () => {
        const {facade, worklet} = createFacade()
        const resume = Promise.withResolvers<boolean>()
        vi.spyOn(AudioContexts, "resume").mockReturnValue(resume.promise)
        worklet.context.state = "suspended"
        facade.play()
        facade.play()
        resume.resolve(true)
        await resume.promise
        expect(worklet.calls).toEqual(["play"])
    })
    it("cancels pending playback when the overload guard pauses the transport", async () => {
        const {facade, worklet} = createFacade()
        const resume = Promise.withResolvers<boolean>()
        vi.spyOn(AudioContexts, "resume").mockReturnValue(resume.promise)
        worklet.context.state = "suspended"
        facade.play()
        facade.stopOnOverload()
        resume.resolve(true)
        await resume.promise
        expect(worklet.calls).toEqual(["stop:false"])
    })
    it("cancels pending playback when the worklet is released", async () => {
        const {facade, worklet} = createFacade()
        const resume = Promise.withResolvers<boolean>()
        vi.spyOn(AudioContexts, "resume").mockReturnValue(resume.promise)
        worklet.context.state = "suspended"
        facade.play()
        facade.releaseWorklet()
        resume.resolve(true)
        await resume.promise
        expect(worklet.calls).toEqual([])
    })
})

describe("Audio dropout protection", () => {
    const setup = () => {
        const {facade, worklet} = createFacade()
        const stats = {
            underrunEvents: 1_700,
            underrunDuration: 50,
            totalDuration: 3_000,
            averageLatency: 0,
            minimumLatency: 0,
            maximumLatency: 0,
            resetLatency: () => {},
            toJSON: () => ({})
        } satisfies AudioPlaybackStats
        const detector = new BufferUnderrunDetector(stats, facade)
        const sample = (missingSeconds: number, newEvents = 20) => {
            stats.underrunEvents += newEvents
            stats.underrunDuration += missingSeconds
            stats.totalDuration += 1
            vi.advanceTimersByTime(1_000)
        }
        worklet.isPlaying.setValue(true)
        return {facade, worklet, detector, sample}
    }

    beforeEach(() => {
        vi.useFakeTimers()
        vi.spyOn(console, "warn").mockImplementation(() => {})
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it("keeps playback running through frequent brief underruns", () => {
        const {worklet, detector, sample} = setup()
        for (let check = 0; check < 12; check++) {sample(0.02)}
        expect(worklet.calls).toEqual([])
        detector.terminate()
    })

    it("logs missing audio that extends an existing underrun without repeating every poll", () => {
        const {detector, sample} = setup()
        sample(0.02, 1)
        sample(0.03, 0)
        sample(0.04, 0)
        expect(console.warn).toHaveBeenCalledTimes(1)
        vi.advanceTimersByTime(4_000)
        sample(0.05, 0)
        expect(console.warn).toHaveBeenCalledTimes(2)
        expect(console.warn).toHaveBeenLastCalledWith("[openDAW audio] Output underruns detected",
            expect.objectContaining({newUnderruns: 0, totalUnderruns: 1_701, missingRatio: expect.any(Number)}))
        detector.terminate()
    })

    it("does not carry a severe-underrun streak across a stale statistics gap", () => {
        const {worklet, detector, sample} = setup()
        for (let check = 0; check < 9; check++) {sample(0.2)}
        vi.advanceTimersByTime(4_000)
        sample(0.2)
        expect(worklet.calls).toEqual([])
        detector.terminate()
    })

    it("stops for sustained missing audio, then allows a seek and restarts from current stats", () => {
        const {facade, worklet, detector, sample} = setup()
        for (let check = 0; check < 9; check++) {sample(0.2)}
        vi.advanceTimersByTime(1_000)
        expect(worklet.calls).toEqual([])
        sample(0.2)
        expect(worklet.calls).toEqual(["stop:false"])
        worklet.isPlaying.setValue(false)
        facade.setPosition(1920)
        facade.play()
        worklet.isPlaying.setValue(true)
        vi.advanceTimersByTime(10_000)
        for (let check = 0; check < 9; check++) {sample(0.2)}
        expect(worklet.calls).toEqual(["stop:false", "position:1920", "play"])
        detector.terminate()
    })
})

// #576: a restarted engine starts with an empty monitoring router
describe("EngineFacade monitoring sources", () => {
    it("registers the monitored sources again with a new worklet", () => {
        const {facade, worklet} = createFacade()
        const kept = UUID.generate()
        const dropped = UUID.generate()
        const node = {} as AudioNode
        facade.registerMonitoringSource(kept, node, 1, node)
        facade.registerMonitoringSource(dropped, node, 2, node)
        facade.unregisterMonitoringSource(dropped)
        expect(worklet.calls).toEqual([`monitor:${UUID.toString(kept)}:1`, `monitor:${UUID.toString(dropped)}:2`,
            `unmonitor:${UUID.toString(dropped)}`])
        facade.releaseWorklet()
        const restarted = createFakeWorklet()
        facade.setWorklet(restarted as unknown as EngineWorklet)
        expect(restarted.calls).toEqual([`monitor:${UUID.toString(kept)}:1`])
    })
})
