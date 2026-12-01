import {createElement, PageFactory, replaceChildren} from "@opendaw/lib-jsx"
import {Html} from "@opendaw/lib-dom"
import {isDefined, Notifier, RuntimeNotifier, Terminator} from "@opendaw/lib-std"
import {DevUpdateProtocol} from "./DevUpdateProtocol"
import {WclapNames} from "./WclapNames"
import type {StudioService} from "./StudioService"
import css from "./DevScopedUpdates.sass?inline"

const className = Html.adoptStyleSheet(css, "DevScopedUpdates")

export namespace DevScopedUpdates {
    const changes = new Notifier<DevUpdateProtocol.Page>()
    const attempted = new Map<DevUpdateProtocol.Scope, number>()
    const factories = new Map<DevUpdateProtocol.Page, PageFactory<StudioService>>()

    export const apply = async (entries: DevUpdateProtocol.Snapshot["changed"], baseline: number): Promise<void> => {
        for (const [scope, revision] of entries) {
            if (revision <= baseline || revision <= (attempted.get(scope) ?? 0)) {continue}
            attempted.set(scope, revision)
            const [source] = DevUpdateProtocol.Scopes[scope]
            const url = `${source}?${DevUpdateProtocol.RevisionQuery}=${revision}`
            await import(/* @vite-ignore */ url).then(module => {
                if (scope === "WclapNames") {
                    const {distinct} = module.WclapNames
                    if (typeof distinct !== "function") {throw new Error("Missing WclapNames.distinct export")}
                    WclapNames.replaceDistinct(distinct)
                } else {
                    const factory: PageFactory<StudioService> = module[scope]
                    if (typeof factory !== "function") {throw new Error(`Missing ${scope} export`)}
                    factories.set(scope, factory)
                    changes.notify(scope)
                }
            }).catch(error => {
                console.error(`[openDAW dev] Could not update ${scope}`, error)
                RuntimeNotifier.notify({message: `Could not apply the update to ${scope}.`, icon: "Warning"})
            })
        }
    }

    export const page = (scope: DevUpdateProtocol.Page, initial: PageFactory<StudioService>): PageFactory<StudioService> =>
        !import.meta.env.DEV ? initial : context => {
            const container: HTMLElement = <div className={className}/>
            const lifetime = context.lifecycle.own(new Terminator())
            const state = {active: true, displayed: new Terminator(), pending: new Terminator()}
            const render = async (): Promise<void> => {
                state.pending.terminate()
                const lifecycle = state.pending = new Terminator()
                const factory = factories.get(scope) ?? initial
                const content = await Promise.resolve().then(() => factory({...context, lifecycle})).catch(error => {
                    lifecycle.terminate()
                    if (state.active && state.pending === lifecycle) {
                        console.error(`[openDAW dev] Could not render ${scope}`, error)
                    }
                    return undefined
                })
                if (!state.active || state.pending !== lifecycle || !isDefined(content)) {return}
                state.displayed.terminate()
                state.displayed = lifecycle
                state.pending = new Terminator()
                replaceChildren(container, content)
            }
            lifetime.own({terminate: () => {
                state.active = false
                state.pending.terminate()
                state.displayed.terminate()
            }})
            lifetime.own(changes.subscribe(updated => {if (updated === scope) {void render()}}))
            return render().then(() => container)
        }
}
