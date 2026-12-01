import {Promises} from "@opendaw/lib-runtime"
import {RuntimeNotifier, tryCatch} from "@opendaw/lib-std"

export class AudioContexts {
    static #failureNotified: boolean = false

    static async resume(context: AudioContext): Promise<boolean> {
        if (context.state === "closed") {return false}
        const isRunning = () => context.state === "running"
        if (isRunning()) {return true}
        const {status, error} = await Promises.tryCatch(context.resume())
        if (status === "resolved") {
            const running = isRunning()
            if (!running) {console.warn("[openDAW audio] Audio context stayed inactive after resume", context.state)}
            return running
        }
        console.warn("AudioContext.resume rejected", error, {
            state: context.state,
            sampleRate: context.sampleRate,
            hardwareSampleRate: await this.#probeHardwareSampleRate()
        })
        if (!this.#failureNotified) {
            this.#failureNotified = true
            RuntimeNotifier.info({
                headline: "Audio Device Unavailable",
                message: "Your browser could not start the audio device. Check your audio output settings and try again."
            }).then(() => {this.#failureNotified = false})
        }
        return false
    }

    // The rate the browser would pick on its own, to tell a device failure from our 48kHz request being refused.
    static async #probeHardwareSampleRate(): Promise<number> {
        const {status, value: context, error} = tryCatch(() => new AudioContext())
        if (status === "failure") {
            console.debug("[openDAW audio] Could not probe the default sample rate", error)
            return NaN
        }
        const {sampleRate} = context
        await Promises.tryCatch(context.close())
        return sampleRate
    }
}
