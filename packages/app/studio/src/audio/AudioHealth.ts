import {isAbsent, Nullable} from "@opendaw/lib-std"

export namespace AudioHealth {
    export const profiles = [
        {name: "Low latency", ms: 8},
        {name: "Balanced", ms: 20},
        {name: "Stable", ms: 40}
    ] as const
    export const key = "opendaw.audio.bufferMs"
    export const profile = (value: Nullable<string>) =>
        profiles.find(entry => String(entry.ms) === value) ?? profiles[1]
    export const selected = () => profile(localStorage.getItem(key))
    const context = {profile: profile(null)}
    export const active = () => context.profile
    export const start = (): number => {
        context.profile = selected()
        return context.profile.ms / 1000
    }
    export const monitor = () => {
        const events: Array<number> = []
        const state = {last: -1, time: -1, playing: false, warned: false}
        return (count: number, time: number, playing: boolean): boolean => {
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
