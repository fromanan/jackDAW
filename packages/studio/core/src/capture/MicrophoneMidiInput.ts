import {hzToMidi} from "@opendaw/lib-dsp"
import {Option, Procedure, Provider, Terminable, UUID} from "@opendaw/lib-std"
import {NoteSignal} from "@opendaw/studio-adapters"

export namespace MicrophoneMidiInput {
    export const detectPitch = (samples: Float32Array, sampleRate: number): Option<number> => {
        const stride = Math.max(1, Math.floor(sampleRate / 12000))
        const rate = sampleRate / stride
        const minLag = Math.ceil(rate / 1200)
        const maxLag = Math.floor(rate / 65)
        const window = Math.floor(samples.length / stride) - maxLag
        if (window <= 0) {return Option.None}
        const end = samples.length - window * stride
        const mean = {sum: 0, square: 0}
        for (let index = end; index < samples.length; index += stride) {
            const sample = samples[index]
            mean.sum += sample
            mean.square += sample * sample
        }
        if (mean.square / window - (mean.sum / window) ** 2 < 0.000025) {return Option.None}
        const differences = new Float64Array(maxLag + 1)
        differences[0] = 1
        let total = 0
        for (let lag = 1; lag <= maxLag; lag++) {
            let difference = 0
            for (let index = end; index < samples.length; index += stride) {
                const delta = samples[index] - samples[index - lag * stride]
                difference += delta * delta
            }
            total += difference
            differences[lag] = total > 0 ? difference * lag / total : 1
            if (lag > minLag && differences[lag - 1] < 0.15
                && differences[lag - 1] <= differences[lag - 2] && differences[lag - 1] <= differences[lag]) {
                const left = differences[lag - 2]
                const center = differences[lag - 1]
                const right = differences[lag]
                const curvature = left - 2 * center + right
                const offset = curvature > 0 ? 0.5 * (left - right) / curvature : 0
                return Option.wrap(hzToMidi(rate / (lag - 1 + offset)))
            }
        }
        return Option.None
    }

    export const start = (context: AudioContext,
                          stream: MediaStream,
                          uuid: UUID.Bytes,
                          isRecording: Provider<boolean>,
                          emit: Procedure<NoteSignal>,
                          release: Procedure<NoteSignal>): Terminable => {
        const analyser = context.createAnalyser()
        analyser.fftSize = 2 ** Math.ceil(Math.log2(context.sampleRate * 0.04))
        const samples = new Float32Array(analyser.fftSize)
        const source = context.createMediaStreamSource(stream)
        source.connect(analyser)
        const state = {active: -1, candidate: -1, frames: 0, lastTime: -Infinity, frame: 0}
        const pitchOff = (pitch: number, timeStamp: number): NoteSignal => ({type: "note-off", uuid, pitch, timeStamp})
        const analyse = () => {
            state.frame = requestAnimationFrame(analyse)
            const time = context.currentTime
            if (!isRecording() || time - state.lastTime < 0.02) {return}
            state.lastTime = time
            analyser.getFloatTimeDomainData(samples)
            const pitch = detectPitch(samples, context.sampleRate).mapOr(note =>
                Math.abs(note - state.active) < 0.65 ? state.active : Math.round(note), -1)
            if (pitch !== state.candidate) {
                state.candidate = pitch
                state.frames = 1
                return
            }
            if (++state.frames < 2 || pitch === state.active) {return}
            const timeStamp = performance.now()
            if (state.active >= 0) {emit(pitchOff(state.active, timeStamp))}
            state.active = pitch
            if (pitch >= 0) {emit({type: "note-on", uuid, pitch, velocity: 0.8, timeStamp})}
        }
        state.frame = requestAnimationFrame(analyse)
        return Terminable.create(() => {
            cancelAnimationFrame(state.frame)
            source.disconnect()
            if (state.active >= 0) {release(pitchOff(state.active, performance.now()))}
        })
    }
}
