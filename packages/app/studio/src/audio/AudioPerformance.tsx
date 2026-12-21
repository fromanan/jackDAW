import css from "./AudioPerformance.sass?inline"
import {createElement} from "@opendaw/lib-jsx"
import {Html} from "@opendaw/lib-dom"
import {isDefined, isNotNull, isNull, Nullable, RuntimeNotifier, Terminator} from "@opendaw/lib-std"
import {RenderHealth} from "@opendaw/studio-adapters"
import {RenderQuantum} from "@opendaw/lib-dsp"
import {Runtime} from "@opendaw/lib-runtime"
import type {StudioService} from "@/service/StudioService"
import {Button} from "@/ui/components/Button"
import {AudioOutputDiagnostics} from "./AudioOutputDiagnostics"
import {AudioHealth} from "./AudioHealth"

const className = Html.adoptStyleSheet(css, "AudioPerformance")

export namespace AudioPerformance {
    const bundled = import.meta.url.includes("/__jackdaw/") && location.hostname === "localhost"
    const lease = {next: 0, generation: 0, id: bundled ? crypto.randomUUID() : ""}
    type Stats = ReturnType<typeof AudioOutputDiagnostics.playback>
    type Entry = ReturnType<typeof capture>
    const history: Array<Entry> = []
    const state: {panel: Nullable<HTMLElement>, health: Nullable<RenderHealth>, until: number} =
        {panel: null, health: null, until: 0}
    const reserve = {build: false, single: false, until: 0}
    const updateReserve = (health: RenderHealth) => {
        health.buildPressure = reserve.build
        const recovering = performance.now() < reserve.until
        health.playbackProtection = AudioHealth.buildReserve(reserve.build, reserve.single, recovering)
    }
    const enabled = () => localStorage.getItem(AudioHealth.modeKey) === "on"
    const capture = (service: StudioService, stats: Stats, health: Nullable<RenderHealth>) => {
        const {audioContext, engine} = service
        const budget = RenderQuantum * 1000 / audioContext.sampleRate
        const render = health?.read(budget) ?? null
        return {
            timeMs: Math.round(performance.now()), position: engine.position.getValue(),
            playing: engine.isPlaying.getValue(), recording: engine.isRecording.getValue(),
            ...AudioOutputDiagnostics.output(audioContext), stats, render,
            load: isNotNull(render) && isNotNull(render.meanMs) ? render.meanMs / budget * 100 : null,
            constrained: health?.constrained ?? false
        }
    }
    export const sample = (service: StudioService, stats: Stats): void => {
        const health = service.engine.worklet.map(worklet => worklet.renderHealth).unwrapOrNull()
        if (health !== state.health) {
            state.health = health
            state.until = 0
            reserve.build = false
            reserve.until = 0
            history.length = 0
        }
        const entry = capture(service, stats, health)
        const recording = entry.recording || service.screenRecorder.recording.getValue()
        if ((import.meta.env.DEV || bundled) && (entry.playing || recording) && navigator.onLine) {
            if (performance.now() >= lease.next) {
                lease.next = performance.now() + 950
                const generation = ++lease.generation
                const headers = new Headers()
                if (bundled && !recording) {
                    headers.set("X-Jackdaw", "bundled")
                    headers.set("X-Jackdaw-Tab", lease.id)
                }
                void fetch("/__opendaw-playing", {method: "POST", headers, signal: AbortSignal.timeout(3000)}).then(response => {
                    if (!response.ok) {console.warn("Playback lease unavailable", response.status)}
                    if (isNotNull(health) && generation === lease.generation && health === state.health) {
                        reserve.build = response.headers.get("X-Jackdaw-Build") === "busy"
                        reserve.single = response.headers.get("X-Jackdaw-Playback") === "single"
                        updateReserve(health)
                    }
                }).catch(console.warn)
            }
        } else if (isNotNull(health)) {
            lease.generation++
            reserve.build = false
        }
        const previous = history.at(-1)
        if (isNotNull(health)) {
            const automatic = enabled() && !entry.recording && !service.screenRecorder.recording.getValue()
            const memory = Reflect.get(performance, "memory")
            health.heapPressure = entry.playing && !recording && health.buffered && (automatic || AudioHealth.active().ms >= 40)
                && isDefined(memory) && AudioHealth.heapPressure(health.heapPressure, memory.usedJSHeapSize, memory.jsHeapSizeLimit)
            if (!entry.playing || recording) {
                reserve.until = 0
            } else if (previous?.playing && (entry.render?.pcmGaps ?? 0) > (previous.render?.pcmGaps ?? 0)) {
                reserve.until = performance.now() + 5000
            }
            updateReserve(health)
            health.adaptive = automatic
            if (automatic && entry.playing && previous?.playing && AudioHealth.pressureSpike(
                entry.timeMs - previous.timeMs, previous.stats?.underrunEvents ?? null, stats?.underrunEvents ?? null,
                previous.render?.pcmGaps ?? null, entry.render?.pcmGaps ?? null)) {
                state.until = entry.timeMs + 5000
            }
            health.pressure = entry.playing && automatic && entry.timeMs < state.until
        }
        history.push(entry)
        while (history.length > 61 || entry.timeMs - history[0].timeMs > 60000) {history.shift()}
    }
    const download = () => {
        const payload = {profile: AudioHealth.active(), history}
        const link = document.createElement("a")
        link.download = "audio-performance.json"
        link.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], {type: "application/json"}))
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    }
    const format = (value: Nullable<number>, suffix = "") => isNull(value) ? "—" : value.toFixed(2) + suffix
    export const show = (service: StudioService): void => {
        if (isNotNull(state.panel)) {state.panel.focus(); return}
        const lifecycle = new Terminator()
        const close = () => {
            lifecycle.terminate()
            state.panel?.remove()
            state.panel = null
        }
        const metrics: HTMLPreElement = <pre/>
        const profile: HTMLPreElement = <pre/>
        const mode: HTMLSpanElement = <span/>
        const timing: HTMLSpanElement = <span/>
        const graph = document.createElementNS("http://www.w3.org/2000/svg", "svg")
        graph.setAttribute("viewBox", "0 0 480 80")
        graph.setAttribute("aria-label", "Mean DSP load over the last 60 seconds, 100 percent at the top")
        const line = document.createElementNS(graph.namespaceURI, "path")
        line.setAttribute("fill", "none")
        line.setAttribute("stroke", "currentColor")
        line.setAttribute("stroke-width", "2")
        graph.append(line)
        const debug = () => service.engine.preferences.settings.debug
        const toggle = () => localStorage.setItem(AudioHealth.modeKey, enabled() ? "off" : "on")
        const arm = () => {
            const health = state.health
            if (isNull(health) || service.engine.isPlaying.getValue() || service.engine.isRecording.getValue()) {
                RuntimeNotifier.notify({message: "Stop playback and recording before profiling.", icon: "Info"})
                return
            }
            if (health.profiling < 0) {health.profiling = health.profiling === -1 ? 0 : -3}
            else {health.requestProfile()}
        }
        const update = () => {
            mode.textContent = enabled() ? "Stability on" : "Stability off"
            timing.textContent = debug().dspLoadMeasurement ? "DSP timing on" : "DSP timing off"
            const entry = history.at(-1)
            if (!isDefined(entry)) {return}
            const {render, stats} = entry
            const baseline = history[0].stats
            const seconds = (entry.timeMs - history[0].timeMs) / 1000
            const events = isNotNull(stats) && isNotNull(baseline) ? stats.underrunEvents - baseline.underrunEvents : -1
            const perMinute = events >= 0 && seconds >= 1 ? events * 60 / seconds : null
            const label = service.audioDevices.value.getValue().mapOr(device => device.label, "")
            const routeWarning = /bluetooth|hands.free|virtual|cable|voicemeeter/i.test(label)
            const requested = localStorage.getItem(AudioHealth.rateKey)
            const mismatch = requested !== "device" && isNotNull(requested) && Number(requested) !== entry.sampleRateHz
            metrics.textContent = [
                AudioHealth.active().name + " · " + entry.sampleRateHz + " Hz · output " + format(entry.outputLatencyMs, " ms"),
                "Route " + (label || entry.outputRoute) + (routeWarning ? " · check device buffering" : ""),
                "Dropouts " + (stats?.underrunEvents ?? "—") + " · " + format(perMinute, "/min") +
                    " · lost " + format(stats?.underrunDurationMs ?? null, " ms"),
                "DSP " + format(entry.load, "%") + " · mean " + format(render?.meanMs ?? null, " ms") +
                    " · peak " + format(render?.peakMs ?? null, " ms"),
                "Missed " + (render?.missed ?? "—") + " · budget " + format(entry.renderBlockMs, " ms") +
                    " · sampler voices " + (render?.voices ?? "—"),
                "WASM " + format(render?.memoryMiB ?? null, " MiB") + " · growths " + (render?.growths ?? "—"),
                "Over full scale " + (render?.clipped ?? "—") + " · invalid samples " + (render?.invalid ?? "—"),
                mismatch ? "Requested rate differs from the running context." : "",
                entry.constrained ? "Protection active · reduced analysis and sampler polyphony" : ""
            ].filter(value => value.length > 0).join("\n")
            const path: Array<string> = []
            history.forEach((point, index) => {
                if (isNull(point.load)) {return}
                const join = index > 0 && isNotNull(history[index - 1].load) && point.timeMs - history[index - 1].timeMs < 2500
                path.push((join ? "L" : "M") + (480 - (entry.timeMs - point.timeMs) * 0.008) + " " +
                    (79 - Math.min(100, point.load) * 0.78))
            })
            line.setAttribute("d", path.join(" "))
            const health = state.health
            const size = health?.profiling ?? 0
            profile.textContent = isNotNull(health) && size > 0
                ? "Device totals in microseconds\n" + new TextDecoder().decode(health.report.slice(0, size)).split("\n").slice(0, 12).join("\n")
                : size < 0 ? "Armed · play a passage, then stop for the report." : "Arm while stopped to profile individual devices."
        }
        const panel: HTMLElement = (
            <section className={className} tabIndex={-1}>
                <header>Audio Performance<Button lifecycle={lifecycle} onClick={close}>Close</Button></header>
                {metrics}
                <div>Mean DSP load · 60 seconds<span>100%</span></div>
                {graph}
                <div>
                    <Button lifecycle={lifecycle} onClick={() => {debug().dspLoadMeasurement = !debug().dspLoadMeasurement; update()}}>{timing}</Button>
                    <Button lifecycle={lifecycle} onClick={() => {toggle(); update()}}>{mode}</Button>
                    <Button lifecycle={lifecycle} onClick={download}>Save last 60 s</Button>
                </div>
                <div><Button lifecycle={lifecycle} onClick={arm}>Arm / cancel profile</Button></div>
                {profile}
            </section>
        )
        state.panel = panel
        document.body.append(panel)
        update()
        lifecycle.own(Runtime.scheduleInterval(update, 500))
    }
}
