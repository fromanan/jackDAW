import css from "./PanelContent.sass?inline"
import type {PanelContentFactory} from "@/ui/workspace/PanelContents.tsx"
import {createElement, DomElement, JsxValue, replaceChildren} from "@opendaw/lib-jsx"
import {DevView} from "@/service/DevView"
import {Exec, Provider, assert, isDefined, Lifecycle, Option, Terminable, Terminator, UUID, VitalSigns} from "@opendaw/lib-std"
import {PanelType} from "@/ui/workspace/PanelType.ts"
import {PanelState} from "@/ui/workspace/PanelState.ts"
import {Surface} from "../surface/Surface"
import {Button} from "@/ui/components/Button"
import {Dialogs} from "@/ui/components/dialogs.tsx"
import {Html} from "@opendaw/lib-dom"
import {Promises} from "@opendaw/lib-runtime"
import {TourAnchor} from "@/ui/tour/TourAnchor"
import {TourAnchors} from "@/ui/tour/TourAnchors"

const loadingClass = Html.adoptStyleSheet(css, "PanelContent")

export type PlaceHolder = {
    panelState: PanelState
    container: DomElement
    listener: PanelContentListener
}

export interface PanelContentListener {
    onEmbed(): void
    onPopout(): void
    onMinimized(): void
}

export interface PanelContentHandler extends Terminable {
    togglePopout(): void
    toggleMinimize(): void
    isPopout(): boolean
}

const PanelAnchors: Partial<Record<PanelType, ReadonlyArray<TourAnchor>>> = {
    [PanelType.DevicePanel]: ["devices"],
    [PanelType.Analysis]: ["analysis"],
    [PanelType.Modulation]: ["modulation"]
}

export class PanelContent {
    readonly #factory: PanelContentFactory
    readonly #panelType: PanelType

    readonly #terminator: Terminator
    readonly #id: string

    #placeholder: Option<PlaceHolder> = Option.None
    #popoutBuilt: boolean = false
    #opening: boolean = false
    #mounted: Option<DomElement> = Option.None

    constructor(factory: PanelContentFactory, panelType: PanelType) {
        this.#factory = factory
        this.#panelType = panelType

        this.#terminator = new Terminator()
        this.#id = UUID.toString(UUID.generate())
    }

    bind(panelState: PanelState, container: DomElement, listener: PanelContentListener): PanelContentHandler {
        assert(this.#placeholder.isEmpty(),
            `Cannot have panel open in multiple location (${this.#placeholder.unwrapOrNull()?.panelState})`)
        this.#placeholder = Option.wrap({panelState, container, listener})
        if (this.isPopout) {
            this.#restorePopout()
            listener.onPopout()
        } else if (panelState.isMinimized) {
            listener.onMinimized()
        } else {
            this.#mountContent(container)
            listener.onEmbed()
        }
        return {
            togglePopout: this.togglePopout.bind(this),
            toggleMinimize: this.toggleMinimize.bind(this),
            terminate: this.#onPlaceholderLeaves.bind(this),
            isPopout: (): boolean => this.isPopout
        } satisfies PanelContentHandler
    }

    get isPopout(): boolean {return Surface.getById(this.#id).nonEmpty()}

    releasePopout(): void {
        if (!this.#popoutBuilt) {return}
        this.#terminator.terminate()
        Surface.getById(this.#id).ifSome(surface => Html.empty(surface.ground))
        this.#popoutBuilt = false
    }
    get panelState(): Option<PanelState> {return this.#placeholder.map(placeholder => placeholder.panelState)}
    // True when the panel is popped-out in its own window, or embedded and
    // not minimized.
    get isVisible(): boolean {
        if (this.isPopout) {return true}
        return this.panelState.mapOr(state => !state.isMinimized, false)
    }

    togglePopout(): void {
        if (this.#placeholder.isEmpty()) {
            console.debug("Cannot togglePopout. No Placeholder available.")
            return
        }
        const placeholder = this.#placeholder.unwrap()
        const {panelState, container, listener} = placeholder
        if (!panelState.popoutable) {return}
        if (this.isPopout) {
            this.#closePopout()
        } else {
            if (this.#opening) {return}
            this.#opening = true
            Surface.get()
                .new(640, 480, this.#id, panelState.name)
                .then(result => result.match({
                    none: () => {
                        this.#opening = false
                        Dialogs.info({message: "Could not open window. Check popup blocker?"}).finally()
                    },
                    some: surface => {
                        this.#opening = false
                        if (!this.#placeholder.contains(placeholder)) {
                            surface.close()
                            return
                        }
                        this.#terminator.terminate()
                        Html.empty(container)
                        this.#mountContent(surface.ground)
                        this.#popoutBuilt = true
                        listener.onPopout()
                        surface.own({
                            terminate: () => {
                                this.#terminator.terminate()
                                Html.empty(surface.ground)
                                this.#popoutBuilt = false
                                this.#onSurfaceCloses()
                            }
                        })
                    }
                }))
        }
    }

    focusPopout(): void {Surface.getById(this.#id).ifSome(surface => surface.owner.focus())}

    toggleMinimize(): void {
        if (this.#placeholder.isEmpty()) {
            console.debug("Cannot toggleMinimize. No Placeholder available.")
            return
        }
        const {panelState, container, listener} = this.#placeholder.unwrap()
        if (!panelState.minimizable) {return}
        if (this.isPopout) {
            this.#closePopout()
        } else if (panelState.isMinimized) {
            this.#mountContent(container)
            panelState.isMinimized = false
            listener.onEmbed()
        } else {
            this.#terminator.terminate()
            Html.empty(container)
            panelState.isMinimized = true
            listener.onMinimized()
        }
    }

    #onPlaceholderLeaves(): void {
        const {container} = this.#placeholder.unwrap("Illegal State Error (no placeholder)")
        this.#placeholder = Option.None
        if (!this.isPopout) {
            this.#terminator.terminate()
            Html.empty(container)
        }
    }

    #onSurfaceCloses(): void {
        if (this.#placeholder.isEmpty()) {
            // No placeholder available, so we do not care
            return
        }
        const {panelState, container, listener} = this.#placeholder.unwrap()
        if (panelState.isMinimized) {
            listener.onMinimized()
        } else {
            this.#mountContent(container)
            panelState.isMinimized = false
            listener.onEmbed()
        }
    }

    #restorePopout(): void {
        if (this.#popoutBuilt) {return}
        Surface.getById(this.#id).ifSome(surface => {
            this.#mountContent(surface.ground)
            this.#popoutBuilt = true
        })
    }

    #closePopout(): void {Surface.getById(this.#id).ifSome(surface => surface.close())}

    async prepare(factory: PanelContentFactory, scope: Terminator, valid: Provider<boolean>): Promise<Exec> {
        const mounted = this.#mounted
        if (mounted.isEmpty()) {return () => {}}
        const container = mounted.unwrap()
        const owner = container.ownerDocument.defaultView ?? window
        const lifecycle = scope.own(new Terminator())
        const content = factory.create(lifecycle, this.#panelType)
        const render = typeof content === "function" ? await content() : content
        if (!valid() || mounted !== this.#mounted || !DevView.idle(owner)) {throw new Error("Panel changed during reload")}
        const value = typeof render === "function" ? render(lifecycle) : render
        const staged = container.ownerDocument.createElement("div")
        replaceChildren(staged, value)
        return () => {
            if (mounted !== this.#mounted || !DevView.idle(owner)) {throw new Error("Panel is busy")}
            const restore = DevView.capture(container)
            this.#terminator.terminate()
            this.#mounted = Option.wrap(container)
            this.#terminator.own(lifecycle)
            this.#terminator.own({terminate: () => {this.#mounted = Option.None}})
            container.replaceChildren(...Array.from(staged.childNodes))
            const anchors = PanelAnchors[this.#panelType]
            if (isDefined(anchors) && value instanceof Element) {TourAnchors.register(lifecycle, value, ...anchors)}
            restore(container)
        }
    }

    #mountContent(container: DomElement): void {
        if (import.meta.env.DEV) {
            DevView.install(container.ownerDocument.defaultView ?? window)
            this.#mounted = Option.wrap(container)
            this.#terminator.own({terminate: () => {this.#mounted = Option.None}})
        }
        const register = (lifecycle: Lifecycle, content: JsxValue): JsxValue => {
            const anchors = PanelAnchors[this.#panelType]
            if (isDefined(anchors) && content instanceof Element) {TourAnchors.register(lifecycle, content, ...anchors)}
            return content
        }
        const content = this.#factory.create(this.#terminator, this.#panelType)
        if (typeof content !== "function") {
            replaceChildren(container, register(this.#terminator, content))
            return
        }
        const lifetime = this.#terminator.own(new VitalSigns())
        const scope = this.#terminator.own(new Terminator())
        const load = async (): Promise<void> => {
            scope.terminate()
            const name = this.panelState.map(state => state.name).unwrapOrElse(() => PanelType[this.#panelType])
            const status: HTMLElement = <span role="status">{`Loading ${name}…`}</span>
            const refresh = <Button lifecycle={scope} onClick={() => location.reload()}>Refresh page</Button>
            const placeholder: HTMLElement = <div className={loadingClass}>{status}</div>
            replaceChildren(container, placeholder)
            const timeout = window.setTimeout(() => {
                status.textContent = `${name} is taking longer than expected.`
                replaceChildren(placeholder, status, refresh)
            }, 15000)
            scope.own({terminate: () => clearTimeout(timeout)})
            const result = await Promises.tryCatch(content().then(async render => {
                await new Promise<void>(resolve => window.setTimeout(resolve, 0))
                if (lifetime.isTerminated) {return}
                return register(scope, render(scope))
            }))
            clearTimeout(timeout)
            if (lifetime.isTerminated) {return}
            if (result.status === "resolved") {
                replaceChildren(container, result.value)
            } else {
                scope.terminate()
                console.warn("Could not load panel", PanelType[this.#panelType], result.error)
                replaceChildren(container, <div className={loadingClass}>
                    <span role="status">{`Could not load ${name}.`}</span>
                    <Button lifecycle={scope} onClick={() => load().catch(console.error)}>Retry</Button>
                    <Button lifecycle={scope} onClick={() => location.reload()}>Refresh page</Button>
                </div>)
            }
        }
        load().catch(console.error)
    }
}
