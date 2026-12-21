import {isAbsent, isNull, Nullable, Optional} from "@opendaw/lib-std"

export namespace AudioHealth {
    export const buildReserve = (busy: boolean, single: boolean, recovering: boolean): boolean =>
        recovering || (busy && !single)
    export const profiles = [
        {name: "Low latency", ms: 8},
        {name: "Balanced", ms: 20},
        {name: "Stable", ms: 40}
    ] as const
    export const recovery = () => {
        const state = {last: -Infinity}
        return (time: number, automatic: boolean, busy: boolean) => {
            if (!automatic || busy) {return "manual"}
            if (time - state.last < 60000) {return "safe"}
            state.last = time
            return "restart"
        }
    }
    export const modeKey = "opendaw.audio.automaticStability"
    export const rateKey = "opendaw.audio.sampleRate"
    export const rate = (fallback: Optional<number>): Optional<number> => {
        const value = localStorage.getItem(rateKey)
        if (value === "device") {return undefined}
        return value === "44100" || value === "48000" || value === "96000" ? Number(value) : fallback
    }
    export const key = "opendaw.audio.bufferMs"
    export const profile = (value: Nullable<string>) =>
        isNull(value) ? profiles[0] : profiles.find(entry => String(entry.ms) === value) ?? profiles[1]
    export const selected = () => profile(localStorage.getItem(key) ??
        (import.meta.url.includes("/__jackdaw/") ? "40" : null))
    const context = {profile: profile(null)}
    export const active = () => context.profile
    export const start = (): number => {
        context.profile = selected()
        return context.profile.ms / 1000
    }
    export const heapPressure = (active: boolean, used: number, limit: number): boolean =>
        Number.isFinite(used) && Number.isFinite(limit) && limit > 0 && used / limit >= (active ? 0.6 : 0.7)
    export const latencyMonitor = () => {
        const state = {samples: 0, last: -1}
        return (ms: Nullable<number>, threshold: number, time: number, running: boolean): boolean => {
            const elapsed = time - state.last
            state.last = time
            if (!running || isNull(ms) || !Number.isFinite(ms) || ms <= 0 || ms <= threshold) {
                state.samples = 0
                return false
            }
            state.samples = elapsed > 0 && elapsed <= 3000 ? state.samples + 1 : 1
            return state.samples >= 3
        }
    }
    const burst = (before: Nullable<number>, after: Nullable<number>): boolean =>
        !isNull(before) && !isNull(after) && Number.isSafeInteger(before) && Number.isSafeInteger(after)
        && before >= 0 && after - before >= 3
    export const pressureSpike = (elapsed: number, previousUnderruns: Nullable<number>, underruns: Nullable<number>,
                                  previousGaps: Nullable<number>, gaps: Nullable<number>): boolean =>
        elapsed >= 0 && elapsed < 3000 && (burst(previousUnderruns, underruns) || burst(previousGaps, gaps))
    export const monitor = () => {
        const events: Array<number> = []
        const state = {last: -1, time: -1, playing: false, warned: false}
        return (count: number, time: number, playing: boolean): boolean => {
            if (!Number.isSafeInteger(count) || count < 0) {
                state.playing = false
                events.length = 0
                return false
            }
            const delta = count - state.last
            const elapsed = time - state.time
            const reset = !playing || !state.playing || state.last < 0 || delta < 0 || elapsed < 0 || elapsed > 3000
            state.playing = playing
            state.last = count
            state.time = time
            if (reset) {
                events.length = 0
                return false
            }
            if (delta > 0) {events.push(time)}
            while (events.length > 0 && time - events[0] > 30000) {events.shift()}
            if (state.warned || events.length < 3) {return false}
            state.warned = true
            return true
        }
    }
    export const recommendation = (): string => {
        const next = profiles.find(entry => entry.ms > active().ms)
        return isAbsent(next) ? "Check the output device and DSP load in Audio Diagnostics."
            : "Try " + next.name + " in Audio Buffer."
    }
}
