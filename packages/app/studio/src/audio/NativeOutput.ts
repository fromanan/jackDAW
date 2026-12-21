import {isDefined, isNotNull, Nullable, Option, RuntimeNotifier, Terminator} from "@opendaw/lib-std"
import {NativeAssets} from "./NativeAssets"
import {SampleLoader} from "@opendaw/studio-adapters"
import {MenuItem, WclapBundles} from "@opendaw/studio-core"
import type {StudioService} from "@/service/StudioService"
import {Dialogs} from "@/ui/components/dialogs"
import {AudioHealth} from "./AudioHealth"
import {NativeProject} from "@opendaw/studio-core-wasm"

export namespace NativeOutput {
    type Backend = "WASAPI" | "WASAPI Exclusive" | "ASIO"
    type Device = {label: string, rate: number}
    type Stats = {
        periodFrames: number, offsetFrames: number, streamUs: number, clockGaps: number,
        blocks: number, dspNs: number, queueUs: number, samples: number, revisions: number, underruns: number
        type: "stats", position: number, playing: boolean, tempo: number, late: number, intervals: number,
        driverErrors: number, playbackUs: number, timestamps: number, active: number, renderNs: number, callbacks: number
    }
    type Reply = {type: "devices", devices: Array<Device>} | {type: "ready"} | {type: "error", message: string} | Stats
    type Status = {label: string, details: string}
    const outputs = new WeakMap<StudioService, Status>()
    export const status = (service: StudioService) => Option.wrap(outputs.get(service))
    const menus = new WeakMap<StudioService, MenuItem>()
    export const menu = (service: StudioService): MenuItem => {
        const previous = menus.get(service)
        if (isDefined(previous)) {return previous}
        const {engine, audioContext} = service
        const state: Status & {session: Nullable<Terminator>} =
            {session: null, label: "Browser Audio", details: ""}
        const browser = () => {
            state.session?.terminate()
            outputs.delete(service)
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
            const profile = service.projectProfileService.getValue()
            if (profile.isEmpty() || engine.worklet.isEmpty()) {
                return RuntimeNotifier.notify({message: "Open a project before selecting native playback.", icon: "Info"})
            }
            const project = profile.unwrap("native project").project
            const node = engine.worklet.unwrap("native transport")
            const socket = new WebSocket("ws://127.0.0.1:8792/jackdaw/v3")
            const session = new Terminator()
            state.session = session
            const fail = (message: string) => {
                if (state.session !== session) {return}
                browser()
                RuntimeNotifier.notify({message: message + " Browser Audio is active.", icon: "Warning"})
            }
            const timeout = {id: setTimeout(() => fail("Native audio host unavailable."), 10000)}
            const route: {transport: Nullable<ReturnType<typeof node.externalTransport>>, waiting: boolean} =
                {transport: null, waiting: false}
            const command = (code: number, position = 0) => {
                if (socket.readyState !== WebSocket.OPEN) {return fail("Native audio disconnected.")}
                socket.send(JSON.stringify([code, position]))
            }
            session.ownAll({terminate: () => {
                clearTimeout(timeout.id)
                socket.close()
            }}, engine.subscribeWorkletChanged(() => fail("Project engine changed.")),
            service.projectProfileService.subscribe(() => fail("Project changed.")))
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
                        message: backend === "WASAPI Exclusive"
                            ? "Takes exclusive control of this output until disconnected. Other apps may go silent. " +
                            "The 8, 20 and 40 ms profiles request 4, 5 and 6 ms respectively, subject to driver limits."
                            : "Choose a project output. Only devices matching the current sample rate are shown."})
                    if (state.session !== session) {return}
                    if (selected.isEmpty()) {return browser()}
                    const index = selected.unwrap("output device")
                    state.details = choices.find(choice => choice.value === index)?.text ?? backend
                    timeout.id = setTimeout(() => fail("Native graph did not start."), 90000)
                    socket.send(JSON.stringify([index, audioContext.sampleRate, AudioHealth.active().ms]))
                    const write = NativeAssets.writer(project.boxGraph,
                        uuid => SampleLoader.frames(project.sampleManager.getOrCreate(uuid)), WclapBundles.fetch,
                        packet => {
                            if (state.session !== session) {throw new Error("Native session ended")}
                            socket.send(packet)
                        })
                    session.own(NativeProject.observe(project.boxGraph, bytes => {
                        void write(bytes).catch(error => fail(String(error)))
                    }))
                    return
                }
                if (reply.type === "ready") {
                    if (engine.isRecording.getValue() || engine.isPlaying.getValue()) {return fail("Transport already running.")}
                    const position = node.position.getValue()
                    const transport = node.externalTransport({
                        play: () => command(1, node.position.getValue()),
                        stop: reset => command(reset ? 0 : 2),
                        setPosition: value => command(3, value),
                        release: fail
                    })
                    session.own(transport)
                    route.transport = transport
                    command(3, position)
                    state.label = backend
                    outputs.set(service, state)
                    const poll = () => {
                        if (route.waiting || socket.readyState !== WebSocket.OPEN) {return}
                        route.waiting = true
                        socket.send("poll")
                        timeout.id = setTimeout(() => fail("Native host stopped responding."), 10000)
                    }
                    const timer = setInterval(poll, 50)
                    session.own({terminate: () => clearInterval(timer)})
                    poll()
                    RuntimeNotifier.notify({message: backend + " · " + state.details, icon: "Info"})
                    return
                }
                route.waiting = false
                route.transport?.update(reply.position, reply.playing, reply.tempo)
                const delay = reply.timestamps > 0 ? (reply.playbackUs / reply.timestamps / 1000).toFixed(2) + " ms" : "N/A"
                const render = reply.renderNs / Math.max(1, reply.callbacks) / 1e6
                const offset = reply.offsetFrames * 1000 / Math.max(1, reply.blocks) / audioContext.sampleRate
                const timing = backend === "WASAPI Exclusive"
                    ? "Endpoint clock lead " + delay + " · Stream latency " + (reply.streamUs / 1000).toFixed(2) +
                    " ms · Clock gaps " + reply.clockGaps + "\nMean block offset " + offset.toFixed(2) + " ms"
                    : "Driver estimate " + delay
                state.details = state.details.split("\n")[0] + "\n" + timing + " · " + (reply.periodFrames ?? "N/A") + " frames" +
                    " · Mean render " + render.toFixed(3) + " ms\nDriver errors " + reply.driverErrors +
                    " · Late callbacks " + reply.late + " · Long intervals " + reply.intervals +
                    "\nQueue " + (reply.queueUs / Math.max(1, reply.blocks) / 1000).toFixed(2) + " ms · Underruns " + reply.underruns +
                    "\nDSP " + (reply.dspNs / Math.max(1, reply.blocks) / 1e6).toFixed(3) + " ms/block · Samples " +
                    reply.samples + " · Revisions " + reply.revisions + "\nNon-silent blocks " + reply.active + " · Hardware underrun count unavailable"
            }
            socket.onopen = () => socket.send(backend)
            socket.onmessage = event => {
                void Promise.resolve().then(() => receive(JSON.parse(event.data))).catch(error => fail(String(error)))
            }
            socket.onclose = () => fail("Native audio disconnected. Start the JackDAW audio host and try again.")
        }
        const item = MenuItem.default({label: "Audio Backend"}).setRuntimeChildrenProcedure(parent => {
            const selectable = !engine.isRecording.getValue() && !engine.isPlaying.getValue()
            const label = (name: string) => name + (state.label === name ? " · active" : "")
            parent.addMenuItem(
                MenuItem.default({selectable, label: label("Browser Audio")}).setTriggerProcedure(browser),
                MenuItem.default({selectable, label: label("WASAPI")}).setTriggerProcedure(() => connect("WASAPI")),
                MenuItem.default({selectable, label: label("WASAPI Exclusive")})
                    .setTriggerProcedure(() => connect("WASAPI Exclusive")),
                MenuItem.default({selectable, label: label("ASIO")}).setTriggerProcedure(() => connect("ASIO")),
                MenuItem.default({label: "Output details...", separatorBefore: true}).setTriggerProcedure(() =>
                    Dialogs.info({headline: state.label, message: state.details || "Project audio uses the browser output."})))
        })
        menus.set(service, item)
        window.addEventListener("pagehide", browser)
        return item
    }
}
