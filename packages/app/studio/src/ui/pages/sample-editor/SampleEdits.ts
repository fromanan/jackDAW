import {Option} from "@opendaw/lib-std"
import {AudioData, AudioSplice} from "@opendaw/lib-dsp"
import {SampleDocument} from "./SampleDocument"

export namespace SampleEdits {
    const crossing = (audio: AudioData, edge: number, lower: number, upper: number): number => {
        const radius = Math.round(audio.sampleRate * 0.005)
        const best = {frame: edge, score: Infinity}
        const start = Math.max(1, lower, edge - radius)
        const end = Math.min(audio.numberOfFrames - 1, upper, edge + radius)
        for (let frame = start; frame <= end; frame++) {
            const candidate = {peak: 0, crosses: false}
            for (const channel of audio.frames) {
                const before = channel[frame - 1]
                const after = channel[frame]
                if (before * after <= 0 && before !== after) {candidate.crosses = true}
                candidate.peak = Math.max(candidate.peak, Math.abs(before), Math.abs(after))
            }
            const score = candidate.peak + Math.abs(edge - frame) / radius * 0.01
            if (candidate.crosses && score < best.score) {
                best.frame = frame
                best.score = score
            }
        }
        return best.frame
    }

    export const snap = (document: SampleDocument): void => {
        if (!document.hasSelection) {return}
        const {from, to} = document.selection.getValue()
        const {audio} = document
        const middle = Math.floor((from + to - 1) / 2)
        document.select(from === 0 ? 0 : crossing(audio, from, 1, middle),
            to === audio.numberOfFrames ? to : crossing(audio, to, middle + 1, audio.numberOfFrames - 1))
    }

    export const removeOffset = (document: SampleDocument): void => {
        if (!document.hasSelection) {return}
        const {from, to} = document.selection.getValue()
        const audio = AudioSplice.slice(document.audio, from, to)
        for (const channel of audio.frames) {
            const mean = channel.reduce((sum, sample) => sum + sample, 0) / channel.length
            if (!Number.isFinite(mean)) {throw new Error("Non-finite sample in selection")}
            for (let index = 0; index < channel.length; index++) {channel[index] -= mean}
        }
        document.replace(from, to - from, audio, {from, to})
    }

    export const copy = (document: SampleDocument): Option<AudioData> => {
        if (!document.hasSelection) {return Option.None}
        const {from, to} = document.selection.getValue()
        return Option.wrap(AudioSplice.slice(document.audio, from, to))
    }

    export const cut = (document: SampleDocument): Option<AudioData> => {
        const clip = copy(document)
        remove(document)
        return clip
    }

    export const remove = (document: SampleDocument): void => {
        if (!document.hasSelection) {return}
        const {from, to} = document.selection.getValue()
        document.replace(from, to - from, AudioSplice.empty(document.audio), {from, to: from})
    }

    export const canPaste = (document: SampleDocument, clip: AudioData): boolean =>
        clip.sampleRate === document.audio.sampleRate && clip.numberOfFrames > 0

    export const paste = (document: SampleDocument, clip: AudioData): void => {
        if (!canPaste(document, clip)) {return}
        const {from, to} = document.selection.getValue()
        const insert = AudioSplice.matchChannels(clip, document.audio.numberOfChannels)
        document.replace(from, to - from, insert, {from, to: from + insert.numberOfFrames})
    }

    export const crop = (document: SampleDocument): void => {
        if (!document.hasSelection) {return}
        const {from, to} = document.selection.getValue()
        const {numberOfFrames} = document.audio
        if (from === 0 && to === numberOfFrames) {return}
        document.replace(0, numberOfFrames, AudioSplice.slice(document.audio, from, to), {from: 0, to: to - from})
    }

    export const silence = (document: SampleDocument): void => {
        if (!document.hasSelection) {return}
        const {from, to} = document.selection.getValue()
        document.replace(from, to - from, AudioSplice.silence(document.audio, to - from), {from, to})
    }
}
