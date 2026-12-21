import {isDefined, isNotNull, Nullable, Option, RuntimeNotifier, Terminator, tryCatch} from "@opendaw/lib-std"
import {MenuItem} from "@opendaw/studio-core"
import type {StudioService} from "@/service/StudioService"
import {Dialogs} from "@/ui/components/dialogs"
import {AudioHealth} from "./AudioHealth"
import tapSource from "./NativeTap.js?raw"

export namespace NativeOutput {
    type Backend = "WASAPI" | "ASIO"
    type Device = {label: string, rate: number}
    type Stats = {
        type: "stats", underruns: number, lostFrames: number, overflows: number, late: number,
        driverErrors: number, playbackUs: number, timestamps: number,
        blocks: number, active: number, queueUs: number, frames: number, callbacks: number
    }
    type Reply = {type: "devices", devices: Array<Device>} | {type: "ready"} | {type: "error", message: string} | Stats
    const installed = new WeakMap<AudioContext, Promise<void>>()
    const install = (context: AudioContext) => {
        const existing = installed.get(context)
        if (isDefined(existing)) {return existing}
        const url = URL.createObjectURL(new Blob([tapSource], {type: "text/javascript"}))
        const pending = context.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url))
        installed.set(context, pending)
        pending.catch(() => installed.delete(context))
        return pending
    }
    type Status = {label: string, details: string, underruns: Nullable<number>}
    const outputs = new WeakMap<StudioService, Status>()
    export const status = (service: StudioService) => Option.wrap(outputs.get(service))
    const menus = new WeakMap<StudioService, MenuItem>()
    export const menu = (service: StudioService): MenuItem => {
        const previous = menus.get(service)
        if (isDefined(previous)) {return previous}
        const {engine, audioContext} = service
        const state: Status & {session: Nullable<Terminator>} =
            {session: null, underruns: null, label: "Browser Audio", details: ""}
        const browser = () => {
            state.session?.terminate()
            outputs.delete(service)
            state.underruns = null
            state.session = null
            state.label = "Browser Audio"
            state.details = ""
        }
        const connect = (backend: Backend) => {
            if (engine.isRecording.getValue()) {return RuntimeNotifier.notify({message: "Stop recording before switching outputs.", icon: "Info"})}
            if (isNotNull(state.session)) {browser()}
            if (!["localhost", "127.0.0.1"].includes(location.hostname) || location.port !== "8082" || location.protocol !== "http:") {
                return RuntimeNotifier.notify({message: "Native audio requires local Studio on port 8082.", icon: "Info"})
            }
            if (!crossOriginIsolated || typeof Atomics.waitAsync !== "function") {
                return RuntimeNotifier.notify({message: "Native audio requires an isolated browser with Atomics.waitAsync.", icon: "Info"})
            }
            const buffer = new SharedArrayBuffer(16 + 32 * 1024)
            const header = new Int32Array(buffer, 0, 4)
            const worker = new Worker(new URL("./NativeSender.worker.ts", import.meta.url), {type: "module"})
            const session = new Terminator()
            state.session = session
            const fail = (message: string) => {
                if (state.session !== session) {return}
                browser()
                RuntimeNotifier.notify({message: message + " Browser Audio is active.", icon: "Warning"})
            }
            const timeout = {id: setTimeout(() => fail("Native audio host unavailable."), 20000)}
            session.own({terminate: () => {
                clearTimeout(timeout.id)
                Atomics.store(header, 3, 1)
                worker.terminate()
            }})
            const route = async () => {
                await install(audioContext)
                if (state.session !== session) {return}
                const tap = new AudioWorkletNode(audioContext, "jackdaw-native-tap", {
                    processorOptions: buffer, channelCount: 2, channelCountMode: "explicit", outputChannelCount: [2]
                })
                tap.onprocessorerror = () => fail("Native output processor failed.")
                tap.connect(audioContext.destination)
                const source = new Terminator()
                const attach = () => {
                    source.terminate()
                    engine.worklet.ifSome(node => {
                        node.connect(tap, 0)
                        node.disconnect(audioContext.destination, 0)
                        source.own({terminate: () => {
                            if (!engine.worklet.contains(node)) {return}
                            node.connect(audioContext.destination, 0)
                            const result = tryCatch(() => node.disconnect(tap, 0))
                            if (result.status === "failure") {console.warn("Native output cleanup", result.error)}
                        }})
                    })
                }
                session.ownAll(engine.subscribeWorkletChanged(() => {
                    const result = tryCatch(attach)
                    if (result.status === "failure") {fail(String(result.error))}
                }), source, {terminate: () => tap.disconnect()})
                attach()
                state.label = backend
                outputs.set(service, state)
                RuntimeNotifier.notify({message: backend + " · " + state.details, icon: "Info"})
            }
            const receive = async (reply: Reply) => {
                if (state.session !== session) {return}
                clearTimeout(timeout.id)
                if (reply.type === "error") {return fail(reply.message)}
                if (reply.type === "devices") {
                    if (reply.devices.length === 0) {return fail("No compatible " + backend + " driver found.")}
                    const choices = reply.devices.map((device, index) => ({text: device.label, value: index}))
                        .filter(choice => reply.devices[choice.value].rate === audioContext.sampleRate)
                    if (choices.length === 0) {return fail("No stereo outputs match the Studio sample rate.")}
                    const selected = await Dialogs.select({headline: backend + " output", choices, okText: "Connect",
                        message: "Choose a project output. Only devices matching the current sample rate are shown."})
                    if (state.session !== session) {return}
                    if (selected.isEmpty()) {return browser()}
                    const index = selected.unwrap("output device")
                    state.details = choices.find(choice => choice.value === index)?.text ?? backend
                    timeout.id = setTimeout(() => fail("Output device did not start."), 15000)
                    worker.postMessage({type: "select", index, rate: audioContext.sampleRate, ms: AudioHealth.active().ms})
                    return
                }
                if (reply.type === "ready") {return route()}
                state.underruns = reply.underruns
                const queue = reply.queueUs / Math.max(1, reply.blocks) / 1000
                const period = reply.frames / Math.max(1, reply.callbacks) * 1000 / audioContext.sampleRate
                const delay = reply.timestamps > 0 ? (reply.playbackUs / reply.timestamps / 1000).toFixed(2) + " ms" : "N/A"
                const drops = reply.overflows + Atomics.load(header, 2)
                state.details = state.details.split("\n")[0] + "\nDriver callback " + period.toFixed(2) +
                    " ms · Mean queue " + queue.toFixed(2) + " ms\nUnderruns " + reply.underruns + " · Dropped blocks " +
                    drops + " · Late callbacks " + reply.late + "\nDriver estimate " + delay + " · Driver errors " +
                    reply.driverErrors + "\nNon-silent blocks " + reply.active
            }
            worker.onmessage = ({data}: MessageEvent<Reply>) => {void receive(data).catch(error => fail(String(error)))}
            worker.onerror = event => fail(event.message || "Audio worker failed.")
            worker.postMessage({type: "start", backend, buffer})
        }
        const item = MenuItem.default({label: "Audio Backend"}).setRuntimeChildrenProcedure(parent => {
            const selectable = !engine.isRecording.getValue() && !engine.isPlaying.getValue()
            const label = (name: string) => name + (state.label === name ? " · active" : "")
            parent.addMenuItem(
                MenuItem.default({selectable, label: label("Browser Audio")}).setTriggerProcedure(browser),
                MenuItem.default({selectable, label: label("WASAPI")}).setTriggerProcedure(() => connect("WASAPI")),
                MenuItem.default({selectable, label: label("ASIO")}).setTriggerProcedure(() => connect("ASIO")),
                MenuItem.default({label: "Output details...", separatorBefore: true}).setTriggerProcedure(() =>
                    Dialogs.info({headline: state.label, message: state.details || "Project audio uses the browser output."})))
        })
        menus.set(service, item)
        window.addEventListener("pagehide", browser)
        return item
    }
}
