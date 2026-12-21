import {AudioEffectDeviceAdapter, DeviceBoxAdapter, DeviceHost, MidiEffectDeviceAdapter} from "@opendaw/studio-adapters"
import {dynamicImportWithRetry} from "@/ui/components/dynamicImportWithRetry"
import {Exec, Option, Subscription, Terminable, Terminator, UUID} from "@opendaw/lib-std"
import {JsxValue} from "@opendaw/lib-jsx"
import {StudioService} from "@/service/StudioService"

type Editors = typeof import("@/ui/devices/DeviceEditorFactory").DeviceEditorFactory
const loadEditors = dynamicImportWithRetry(() => import("@/ui/devices/DeviceEditorFactory"))
const editors: {loaded: Option<Editors>} = {loaded: Option.None}

export class DeviceMount implements Terminable {
    static forMidiEffect(service: StudioService,
                         adapter: MidiEffectDeviceAdapter,
                         deviceHost: DeviceHost,
                         invalidateSignal: Exec): DeviceMount {
        return new DeviceMount(service, adapter, deviceHost, "toMidiEffectDeviceEditor", invalidateSignal)
    }

    static forInstrument(service: StudioService,
                         adapter: DeviceBoxAdapter,
                         deviceHost: DeviceHost,
                         invalidateSignal: Exec): DeviceMount {
        return new DeviceMount(service, adapter, deviceHost, "toInstrumentDeviceEditor", invalidateSignal)
    }

    static forAudioEffect(service: StudioService,
                          adapter: AudioEffectDeviceAdapter,
                          deviceHost: DeviceHost,
                          invalidateSignal: Exec): DeviceMount {
        return new DeviceMount(service, adapter, deviceHost, "toAudioEffectDeviceEditor", invalidateSignal)
    }

    readonly #terminator: Terminator = new Terminator()

    readonly #service: StudioService
    readonly #adapter: DeviceBoxAdapter
    readonly #deviceHost: DeviceHost
    readonly #factory: keyof Editors
    readonly #invalidateSignal: Exec

    readonly #subscription: Subscription

    #optEditor: Option<JsxValue> = Option.None

    private constructor(
        service: StudioService,
        adapter: DeviceBoxAdapter,
        deviceHost: DeviceHost,
        factory: keyof Editors,
        invalidateSignal: Exec
    ) {
        this.#service = service
        this.#adapter = adapter
        this.#deviceHost = deviceHost
        this.#factory = factory
        this.#invalidateSignal = invalidateSignal
        this.#subscription = adapter.minimizedField.subscribe(() => {
            this.#terminator.terminate()
            this.#optEditor = Option.None
            this.#invalidateSignal()
        })
    }

    editor(): JsxValue {
        return this.#optEditor.match({
            none: () => {
                if (editors.loaded.isEmpty()) {
                    const pending = document.createElement("span")
                    pending.textContent = "Loading editor…"
                    this.#optEditor = Option.wrap(pending)
                    loadEditors().then(({DeviceEditorFactory}) => {
                        editors.loaded = Option.wrap(DeviceEditorFactory)
                        if (!this.#optEditor.contains(pending)) {return}
                        this.#optEditor = Option.None
                        this.#invalidateSignal()
                    }).catch(error => {
                        console.error("Could not load device editors", error)
                        pending.textContent = "Could not load editor"
                    })
                    return pending
                }
                const factory = editors.loaded.unwrap("editors.loaded")[this.#factory]
                const editor = factory(this.#service, this.#terminator, this.#adapter.box, this.#deviceHost)
                this.#optEditor = Option.wrap(editor)
                return editor
            },
            some: editor => editor
        })
    }

    get uuid(): UUID.Bytes {return this.#adapter.uuid}

    terminate(): void {
        this.#optEditor = Option.None
        this.#subscription.terminate()
        this.#terminator.terminate()
        this.#invalidateSignal()
    }
}
