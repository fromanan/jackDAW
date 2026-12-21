import {Func, Lifecycle, Maps, Provider, Terminator} from "@opendaw/lib-std"
import {JsxValue} from "@opendaw/lib-jsx"
import {PanelType} from "@/ui/workspace/PanelType.ts"
import {PanelContent} from "@/ui/workspace/PanelContent.tsx"
import {Workspace} from "./Workspace"

export type LazyPanel = Provider<Promise<Func<Lifecycle, JsxValue>>>

export interface PanelContentFactory {
    create(lifecycle: Lifecycle, type: PanelType): JsxValue | LazyPanel
}

export class PanelContents {
    readonly #factory: PanelContentFactory
    readonly #contents: Map<PanelType, PanelContent>

    constructor(factory: PanelContentFactory) {
        this.#factory = factory
        this.#contents = new Map()
    }

    isClosed(content: Workspace.Content): boolean {
        return content.type === "panel" && (content.isMinimized || this.getByType(content.panelType).isPopout)
    }

    getByType(panelType: PanelType): PanelContent {
        return Maps.createIfAbsent(this.#contents, panelType, panelType => new PanelContent(this.#factory, panelType))
    }

    showIfAvailable(panelType: PanelType): void {
        const content: PanelContent = this.getByType(panelType)
        content.panelState.ifSome(state => {
            if (content.isPopout) {
                content.focusPopout()
            } else if (state.isMinimized) {
                content.toggleMinimize()
            }
        })
    }

    releasePopouts(): void {this.#contents.forEach(content => content.releasePopout())}

    async refresh(factory: PanelContentFactory, types: ReadonlySet<PanelType>, valid: Provider<boolean>): Promise<void> {
        const scope = new Terminator()
        const selected = Array.from(this.#contents).filter(([type]) => types.size === 0 || types.has(type))
        const results = await Promise.allSettled(selected.map(([, content]) => content.prepare(factory, scope, valid)))
        const failed = results.find(result => result.status === "rejected")
        if (failed?.status === "rejected" || !valid()) {
            scope.terminate()
            if (failed?.status === "rejected") {throw failed.reason}
            return
        }
        this.#factory.create = factory.create
        results.forEach(result => {if (result.status === "fulfilled") {result.value()}})
    }

    get factory(): PanelContentFactory {return this.#factory}
}
