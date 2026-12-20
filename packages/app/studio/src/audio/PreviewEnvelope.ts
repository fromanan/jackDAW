import {Exec} from "@opendaw/lib-std"

export namespace PreviewEnvelope {
    const Fade = 0.003

    export const schedule = (gain: Pick<AudioParam, "setValueAtTime" | "linearRampToValueAtTime">,
                             start: number, duration: number): number => {
        const edge = Math.min(Fade, duration / 2)
        gain.setValueAtTime(0, start)
        gain.linearRampToValueAtTime(1, start + edge)
        if (Number.isFinite(duration)) {
            gain.setValueAtTime(1, start + (duration - edge))
            gain.linearRampToValueAtTime(0, start + duration)
        }
        return edge
    }

    export const connect = (source: AudioBufferSourceNode, start: number, duration: number): Exec => {
        const context = source.context
        const output = context.createGain()
        const gain = output.gain
        const edge = schedule(gain, start, duration)
        source.connect(output).connect(context.destination)
        source.addEventListener("ended", () => {
            source.disconnect()
            output.disconnect()
        }, {once: true})
        return () => {
            const now = context.currentTime
            if (now + Fade >= start + duration) {return}
            const level = Math.max(0, Math.min(1, (now - start) / edge))
            gain.cancelScheduledValues(now)
            gain.setValueAtTime(level, now)
            gain.linearRampToValueAtTime(0, now + Fade)
            source.stop(now + Fade)
        }
    }
}
