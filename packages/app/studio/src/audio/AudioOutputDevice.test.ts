import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"
import {AudioOutputDevice} from "./AudioOutputDevice"
import {AudioOutputDiagnostics} from "./AudioOutputDiagnostics"

vi.mock("@/audio/AudioDevices", () => ({AudioDevices: {}}))

const Output = (deviceId: string): MediaDeviceInfo => ({
    deviceId, kind: "audiooutput", groupId: "", label: deviceId, toJSON: () => ({})
})

describe("Audio output selection", () => {
    const setSinkId = vi.fn<(sinkId: string) => Promise<void>>()
    beforeEach(() => {
        setSinkId.mockReset()
        vi.stubGlobal("AudioContext", class extends EventTarget {
            sinkId = "other-device"
            readonly state = "running"
            readonly sampleRate = 48_000
            readonly baseLatency = 0.004
            readonly outputLatency = 0.032
            setSinkId(sinkId: string): Promise<void> {
                return setSinkId(sinkId).then(() => {this.sinkId = sinkId})
            }
        })
    })
    afterEach(() => {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })
    it("reports separate latency values without exposing the selected device ID", () => {
        const context = new AudioContext()
        expect(AudioOutputDiagnostics.output(context)).toEqual({
            contextState: "running",
            sampleRateHz: 48_000,
            renderBlockMs: 2.667,
            baseLatencyMs: 4,
            outputLatencyMs: 32,
            outputRoute: "selected-device",
            playbackStatsAvailable: false
        })
        expect(AudioOutputDiagnostics.playback(context)).toBeNull()
    })
    it("returns from a selected output to the system default", async () => {
        setSinkId.mockResolvedValue(undefined)
        const context = new AudioContext()
        const output = await AudioOutputDevice.create(context)
        const defaultOutput = Output("default")
        await output.setOutput(defaultOutput)
        expect(setSinkId).toHaveBeenCalledWith("")
        expect(output.value.getValue().contains(defaultOutput)).toBe(true)
    })
    it("reports and propagates a rejected switch to the selector", async () => {
        const error = new DOMException("Device unavailable", "NotFoundError")
        setSinkId.mockRejectedValue(error)
        const context = new AudioContext()
        const output = await AudioOutputDevice.create(context)
        const warning = vi.spyOn(console, "warn").mockImplementation(() => {})
        await expect(output.setOutput(Output("missing"))).rejects.toBe(error)
        expect(context.sinkId).toBe("other-device")
        expect(warning).toHaveBeenCalledWith("[openDAW audio] Output route change failed", expect.objectContaining({
            requestedRoute: "selected-device", errorName: "NotFoundError"
        }))
    })
})

it("restores an authorized output and falls back when that device disappears", async () => {
    const events = new EventTarget()
    const enumerateDevices = vi.fn().mockResolvedValueOnce([Output("saved")]).mockResolvedValue([Output("default")])
    const context = Object.assign(new EventTarget(), {
        sinkId: "", state: "running", setSinkId: vi.fn(async (id: string) => {context.sinkId = id})
    })
    vi.stubGlobal("navigator", {mediaDevices: Object.assign(events, {enumerateDevices})})
    vi.stubGlobal("localStorage", {getItem: () => "saved", setItem: vi.fn()})
    vi.stubGlobal("AudioContext", class {constructor() {return context}})
    const output = await AudioOutputDevice.create(new AudioContext())
    expect(context.sinkId).toBe("saved")
    events.dispatchEvent(new Event("devicechange"))
    await vi.waitFor(() => expect(context.sinkId).toBe(""))
    expect(output.value.getValue().isEmpty()).toBe(true)
    vi.unstubAllGlobals()
})
