import {createElement, PageFactory, replaceChildren} from "@opendaw/lib-jsx"
import {Html} from "@opendaw/lib-dom"
import {isDefined, Notifier, RuntimeNotifier, Terminator} from "@opendaw/lib-std"
import {DevUpdateProtocol} from "./DevUpdateProtocol"
import {DevDiagnostics} from "./DevDiagnostics"
import {WclapNames} from "./WclapNames"
import type {StudioService} from "./StudioService"
import css from "./DevScopedUpdates.sass?inline"

const className = Html.adoptStyleSheet(css, "DevScopedUpdates")

export namespace DevScopedUpdates {
    const changes = new Notifier<DevUpdateProtocol.Page>()
    const attempted = new Map<DevUpdateProtocol.Scope, number>()
    const retries = new Map<DevUpdateProtocol.Scope, {revision: number, next: number, count: number}>()
    const factories = new Map<DevUpdateProtocol.Page, PageFactory<StudioService>>()

    export const pending = (): Array<string> => Array.from(retries, ([scope, job]) =>
        scope + " r" + job.revision + " · failures " + job.count)

    export const retry = (): void => {
        retries.forEach(job => {job.next = 0})
        void apply(Array.from(retries, ([scope, job]) => [scope, job.revision]), 0).catch(console.error)
    }

    export const apply = async (entries: DevUpdateProtocol.Snapshot["changed"], baseline: number): Promise<void> => {
        for (const [scope, revision] of entries) {
            if (revision <= baseline || revision <= (attempted.get(scope) ?? 0)) {continue}
            const last = retries.get(scope)
            const attempt = last?.revision === revision ? last : {revision, next: 0, count: 0}
            if (attempt.next > Date.now()) {continue}
            attempt.next = Infinity
            retries.set(scope, attempt)
            const [source] = DevUpdateProtocol.Scopes[scope]
            const url = `${source}?${DevUpdateProtocol.RevisionQuery}=${revision}&attempt=${attempt.count}`
            await import(/* @vite-ignore */ url).then(module => {
                if (retries.get(scope) !== attempt) {return}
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
                attempted.set(scope, revision)
                retries.delete(scope)
                DevDiagnostics.record(scope + " r" + revision + " applied")
            }).catch(error => {
                if (retries.get(scope) !== attempt) {return}
                attempt.next = Date.now() + Math.min(60000, 1000 * 2 ** attempt.count++)
                retries.set(scope, attempt)
                DevDiagnostics.record(scope + " failed · " + String(error))
                console.error(`[openDAW dev] Could not update ${scope}`, error)
                if (attempt.count !== 4) {return}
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
