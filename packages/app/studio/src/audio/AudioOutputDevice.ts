import {isNull, isAbsent, asDefined, DefaultObservableValue, isDefined, Option, Strings} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"
import {AudioDevices} from "@/audio/AudioDevices"
import {AudioOutputDiagnostics} from "@/audio/AudioOutputDiagnostics"

export class AudioOutputDevice {
    static async create(context: AudioContext): Promise<AudioOutputDevice> {
        const output = new AudioOutputDevice(context)
        const devices = globalThis.navigator?.mediaDevices
        if (output.switchable && isDefined(devices)) {
            await output.#restore(devices)
            devices.addEventListener("devicechange", () => {
                output.#recover(devices).catch(error => console.warn("Output fallback failed", error))
            })
        }
        return output
    }

    static readonly #key = "opendaw.audio.output"
    #switching = 0
    readonly #context: AudioContext
    readonly #switchable: boolean
    readonly #value: DefaultObservableValue<Option<MediaDeviceInfo>>

    private constructor(context: AudioContext) {
        this.#context = context
        this.#switchable = typeof context.setSinkId === "function" && isDefined(context.sinkId)
        this.#value = new DefaultObservableValue<Option<MediaDeviceInfo>>(Option.None)
        context.addEventListener("sinkchange", async () => {
            const devices = navigator.mediaDevices
            if (!isDefined(devices)) {return}
            const sinkId = this.#resolveSinkId()
            const {status, value, error} = await Promises.tryCatch(devices.enumerateDevices())
            if (status === "rejected") {
                console.debug("[openDAW audio] Output label unavailable", error instanceof Error ? error.name : "UnknownError")
                return
            }
            if (this.#resolveSinkId() === sinkId) {
                this.#value.setValue(Option.wrap(value.find(device => device.kind === "audiooutput" && device.deviceId === sinkId)))
            }
        })
    }

    async #restore(devices: MediaDevices): Promise<void> {
        const id = localStorage.getItem(AudioOutputDevice.#key)
        if (isNull(id) || id === "") {return}
        const result = await Promises.tryCatch(devices.enumerateDevices())
        if (result.status === "rejected") {
            console.warn("Could not check saved output", result.error)
            return
        }
        const output = result.value.find(device => device.kind === "audiooutput" && device.deviceId === id)
        if (isAbsent(output)) {return}
        const restored = await Promises.tryCatch(this.setOutput(output))
        if (restored.status === "rejected") {console.warn("Using default audio output", restored.error)}
    }

    async #recover(devices: MediaDevices): Promise<void> {
        const id = this.#resolveSinkId()
        if (id === "default" || this.#switching > 0 || this.#context.state === "closed") {return}
        const outputs = (await devices.enumerateDevices()).filter(device => device.kind === "audiooutput")
        if (this.#switching > 0 || id !== this.#resolveSinkId() || outputs.some(device => device.deviceId === id)) {return}
        if (!outputs.some(device => device.deviceId.length > 0)) {return}
        await this.#context.setSinkId("")
        if (this.#resolveSinkId() === "default") {this.#value.setValue(Option.None)}
    }

    get value(): DefaultObservableValue<Option<MediaDeviceInfo>> {return this.#value}

    get switchable(): boolean {return this.#switchable}

    async setOutput(device: MediaDeviceInfo): Promise<void> {
        if (!this.#switchable) {return}
        const sinkId = device.deviceId === "default" ? "" : device.deviceId
        this.#switching++
        const {status, error} = await Promises.tryCatch(this.#context.setSinkId(sinkId))
        this.#switching--
        if (status === "rejected") {
            console.warn("[openDAW audio] Output route change failed", {
                atPerformanceMs: Math.round(performance.now()),
                requestedRoute: AudioOutputDiagnostics.sinkKind(sinkId),
                errorName: error instanceof Error ? error.name : "UnknownError",
                ...AudioOutputDiagnostics.output(this.#context)
            })
            throw error
        }
        if (this.#resolveSinkId() === (sinkId || "default")) {
            this.#value.setValue(Option.wrap(device))
            if (isDefined(globalThis.localStorage)) {
                if (sinkId === "") {localStorage.removeItem(AudioOutputDevice.#key)}
                else {localStorage.setItem(AudioOutputDevice.#key, sinkId)}
            }
        }
    }

    async resolveOutput(): Promise<MediaDeviceInfo> {
        const sinkId = this.#resolveSinkId()
        return AudioDevices.queryListOutputDevices()
            .then(devices => asDefined(devices
                    .find(device => device.deviceId === sinkId),
                "Could not resolve the current audio output device"))
    }

    #resolveSinkId(): string {
        const sinkId = this.#context.sinkId
        return typeof sinkId === "string" ? Strings.fallback(sinkId, "default") : "default"
    }
}