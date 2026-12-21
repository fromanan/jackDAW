import {
    ArrayMultimap,
    clamp,
    DefaultObservableValue,
    Errors,
    Option,
    Procedure,
    RuntimeNotifier,
    Subscription,
    unitValue,
    UUID
} from "@opendaw/lib-std"
import {SampleStorage} from "@opendaw/studio-core"
import {OpenSampleAPI} from "@/opendaw-api"
import {dbToGain} from "@opendaw/lib-dsp"

export type PlaybackEvent = {
    type: "idle"
} | {
    type: "buffering"
} | {
    type: "playing"
} | {
    type: "error"
    reason: string
}

export class SamplePlayback {
    readonly #audio: HTMLAudioElement
    readonly #notifiers: ArrayMultimap<string, Procedure<PlaybackEvent>>
    readonly #linearVolume: DefaultObservableValue<unitValue>

    #generation = 0
    #buffering = false
    #objectUrl: Option<string> = Option.None
    #current: Option<string> = Option.None
    #errorDialogOpen: boolean = false

    constructor() {
        this.#audio = new Audio()
        this.#audio.crossOrigin = "use-credentials"
        this.#audio.preload = "auto"
        this.#audio.onerror = () => {
            if (this.#current.isEmpty()) {return}
            this.#buffering = false
            this.#current.ifSome(uuid => this.#notify(uuid, {type: "error", reason: "Unsupported format"}))
            if (this.#errorDialogOpen) {return}
            this.#errorDialogOpen = true
            RuntimeNotifier.info({
                headline: "Playback Error",
                message: "Your browser does not support playing this audio format."
            }).finally(() => this.#errorDialogOpen = false)
        }
        this.#notifiers = new ArrayMultimap<string, Procedure<PlaybackEvent>>()
        this.#linearVolume = new DefaultObservableValue<number>(0.0, {
            guard: (value: number): number => clamp(value, -36, 0)
        })
        this.#linearVolume.catchupAndSubscribe(owner => this.#audio.volume = dbToGain(owner.getValue()))
    }

    toggle(uuidAsString: string): void {
        if (this.#current.contains(uuidAsString)) {
            if (this.#buffering) {return this.eject()}
            if (this.#audio.paused) {
                this.#notify(uuidAsString, {type: "buffering"})
                this.#play(uuidAsString, this.#generation)
            } else {
                this.#audio.currentTime = 0.0
                this.#audio.pause()
            }
            return
        }
        this.eject()
        const generation = this.#generation
        this.#current = Option.wrap(uuidAsString)
        this.#buffering = true
        this.#notify(uuidAsString, {type: "buffering"})
        SampleStorage.get().readAudio(UUID.parse(uuidAsString)).then(bytes => {
            if (generation !== this.#generation) {return}
            const wav = bytes.buffer instanceof ArrayBuffer && bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
                ? bytes.buffer : bytes.slice().buffer
            const url = URL.createObjectURL(new Blob([wav], {type: "audio/wav"}))
            this.#objectUrl = Option.wrap(url)
            this.#audio.src = url
        }, reason => {
            if (generation !== this.#generation) {return}
            if (!(reason instanceof DOMException && reason.name === "NotFoundError")) {console.warn(reason)}
            this.#audio.src = `${OpenSampleAPI.FileRoot}/${uuidAsString}`
        }).then(() => {
            if (generation !== this.#generation) {return}
            this.#watchAudio(uuidAsString)
            this.#play(uuidAsString, generation)
        }).catch(reason => this.#failed(uuidAsString, generation, reason))
    }

    eject(): void {
        this.#generation++
        this.#buffering = false
        this.#current.ifSome(uuid => this.#notify(uuid, {type: "idle"}))
        this.#current = Option.None
        this.#unwatchAudio()
        this.#audio.pause()
        if (this.#audio.src.length > 0) {
            this.#audio.removeAttribute("src")
            this.#audio.load()
        }
        this.#objectUrl.ifSome(url => URL.revokeObjectURL(url))
        this.#objectUrl = Option.None
    }

    #play(uuid: string, generation: number): void {
        this.#buffering = true
        this.#audio.play().then(() => {
            if (generation !== this.#generation) {return}
            this.#buffering = false
            this.#notify(uuid, {type: "playing"})
        }, reason => this.#failed(uuid, generation, reason))
    }

    #failed(uuid: string, generation: number, reason: unknown): void {
        if (generation !== this.#generation) {return}
        this.#buffering = false
        if (Errors.isAbort(reason)) {return this.eject()}
        console.warn(reason)
        this.#current = Option.None
        this.#notify(uuid, {type: "error", reason: String(reason)})
    }

    subscribe(uuidAsString: string, procedure: Procedure<PlaybackEvent>): Subscription {
        this.#notifiers.add(uuidAsString, procedure)
        return {terminate: () => this.#notifiers.remove(uuidAsString, procedure)}
    }

    get linearVolume(): DefaultObservableValue<number> {return this.#linearVolume}

    #notify(uuidAsString: string, event: PlaybackEvent): void {
        this.#notifiers.get(uuidAsString).forEach(procedure => procedure(event))
    }

    #watchAudio(uuidAsString: string): void {
        this.#audio.onended = () => this.#notify(uuidAsString, {type: "idle"})
        this.#audio.ontimeupdate = () => {
            if (!this.#audio.paused && this.#audio.duration > 0.0) {this.#notify(uuidAsString, {type: "playing"})}
        }
        this.#audio.onpause = () => this.#notify(uuidAsString, {type: "idle"})
        this.#audio.onstalled = () => this.#notify(uuidAsString, {type: "buffering"})
    }

    #unwatchAudio(): void {
        this.#audio.onended = null
        this.#audio.onplay = null
        this.#audio.onpause = null
        this.#audio.onstalled = null
        this.#audio.ontimeupdate = null
    }
}