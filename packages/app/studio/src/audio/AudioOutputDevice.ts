import {asDefined, DefaultObservableValue, isDefined, Option, Strings} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"
import {AudioDevices} from "@/audio/AudioDevices"
import {AudioOutputDiagnostics} from "@/audio/AudioOutputDiagnostics"

export class AudioOutputDevice {
    static async create(context: AudioContext): Promise<AudioOutputDevice> {
        return new AudioOutputDevice(context)
    }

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

    get value(): DefaultObservableValue<Option<MediaDeviceInfo>> {return this.#value}

    get switchable(): boolean {return this.#switchable}

    async setOutput(device: MediaDeviceInfo): Promise<void> {
        if (!this.#switchable) {return}
        const sinkId = device.deviceId === "default" ? "" : device.deviceId
        const {status, error} = await Promises.tryCatch(this.#context.setSinkId(sinkId))
        if (status === "rejected") {
            console.warn("[openDAW audio] Output route change failed", {
                atPerformanceMs: Math.round(performance.now()),
                requestedRoute: AudioOutputDiagnostics.sinkKind(sinkId),
                errorName: error instanceof Error ? error.name : "UnknownError",
                ...AudioOutputDiagnostics.output(this.#context)
            })
            throw error
        }
        if (this.#resolveSinkId() === device.deviceId) {this.#value.setValue(Option.wrap(device))}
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