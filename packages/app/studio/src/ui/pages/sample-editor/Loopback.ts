import {Option} from "@opendaw/lib-std"
import {AudioData} from "@opendaw/lib-dsp"

export namespace Loopback {
    export const measure = (audio: AudioData, from: number, to: number): Option<number> => {
        if (audio.numberOfChannels !== 2 || to <= from) {return Option.None}
        const peak = (samples: Float32Array) => {
            const result = {level: 0, position: -1, sum: 0}
            for (let index = from; index < to; index++) {
                const amplitude = Math.abs(samples[index])
                result.sum += amplitude * amplitude
                if (amplitude > result.level) {
                    result.position = index
                    result.level = amplitude
                }
            }
            return result.level >= 0.001 && result.level ** 2 * (to - from) > 25 * result.sum ? result.position : -1
        }
        const reference = peak(audio.frames[0])
        const returned = peak(audio.frames[1])
        if (reference < 0 || returned < reference) {return Option.None}
        return Option.wrap((returned - reference) * 1000 / audio.sampleRate)
    }
}
