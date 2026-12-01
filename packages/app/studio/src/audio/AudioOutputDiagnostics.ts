import {isAbsent, isDefined, Nullable, Optional} from "@opendaw/lib-std"
import {RenderQuantum} from "@opendaw/lib-dsp"

export namespace AudioOutputDiagnostics {
    export const milliseconds = (seconds: Optional<number>): Nullable<number> =>
        isDefined(seconds) && Number.isFinite(seconds) ? Math.round(seconds * 1_000_000) / 1000 : null

    export const sinkKind = (sinkId: Optional<AudioSinkInfo>): "system-default" | "selected-device" | "silent" | "unavailable" => {
        if (isAbsent(sinkId)) {return "unavailable"}
        if (typeof sinkId !== "string") {return "silent"}
        return sinkId === "" || sinkId === "default" ? "system-default" : "selected-device"
    }

    export const output = (context: AudioContext) => ({
        contextState: context.state,
        sampleRateHz: context.sampleRate,
        renderBlockMs: milliseconds(RenderQuantum / context.sampleRate),
        baseLatencyMs: milliseconds(context.baseLatency),
        outputLatencyMs: milliseconds(context.outputLatency),
        outputRoute: sinkKind(context.sinkId),
        playbackStatsAvailable: isDefined(context.playbackStats)
    })

    export const playback = (context: AudioContext) => {
        const stats = context.playbackStats
        return isAbsent(stats) ? null : {
            underrunEvents: stats.underrunEvents,
            underrunDurationMs: milliseconds(stats.underrunDuration),
            totalDurationMs: milliseconds(stats.totalDuration),
            averageLatencyMs: milliseconds(stats.averageLatency),
            minimumLatencyMs: milliseconds(stats.minimumLatency),
            maximumLatencyMs: milliseconds(stats.maximumLatency)
        }
    }

    export const observe = (context: AudioContext, options: AudioContextOptions): void => {
        const log = (event: string) => console.debug("[openDAW audio]", event, {
            atPerformanceMs: Math.round(performance.now()),
            visibility: document.visibilityState,
            ...output(context)
        })
        console.debug("[openDAW audio] Context created", {
            requestedSampleRateHz: options.sampleRate ?? "device-default",
            requestedLatencyHint: options.latencyHint,
            ...output(context)
        })
        const mediaDevices = navigator.mediaDevices
        const deviceChange = () => log("Media device list changed")
        mediaDevices?.addEventListener("devicechange", deviceChange)
        context.addEventListener("statechange", () => {
            log("Context state changed")
            if (context.state === "closed") {mediaDevices?.removeEventListener("devicechange", deviceChange)}
        })
        context.addEventListener("sinkchange", () => log("Output route changed"))
        context.addEventListener("error", () => console.warn("[openDAW audio] Output device error", {
            atPerformanceMs: Math.round(performance.now()),
            visibility: document.visibilityState,
            ...output(context),
            playback: playback(context)
        }))
    }
}
