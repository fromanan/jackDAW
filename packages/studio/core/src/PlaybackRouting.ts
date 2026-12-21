import {isDefined, Optional, Provider, Terminable} from "@opendaw/lib-std"

export class PlaybackRouting {
    static supported(search: string): boolean {
        return new URLSearchParams(search).get("bufferedPlayback") !== "0" && typeof Atomics.waitAsync === "function"
    }

    #supported = false
    #users = 0
    #buffered = false
    #switch: Optional<Provider<Promise<void>>>
    #pending = Promise.resolve()
    #busy = false

    select(supported: boolean): boolean {
        this.#supported = supported
        return supported && !this.direct
    }

    get supported(): boolean {return this.#supported}
    get direct(): boolean {return this.#users > 0}

    bind(buffered: boolean, change: Provider<Promise<void>>): Terminable {
        this.#buffered = buffered
        this.#switch = change
        return Terminable.create(() => {
            if (this.#switch === change) {this.#switch = undefined}
        })
    }

    acquire(): Terminable {
        this.#users++
        if (this.#users === 1) {this.#schedule()}
        const state = {active: true}
        return Terminable.create(() => {
            if (!state.active) {return}
            state.active = false
            if (--this.#users === 0) {this.#schedule()}
        })
    }

    busy(value: boolean): void {
        if (this.#busy === value) {return}
        this.#busy = value
        if (!value && !this.direct) {this.#schedule()}
    }

    ready(): Promise<void> {return this.#pending}

    #schedule(): void {
        const reconcile = async () => {
            const change = this.#switch
            if (!isDefined(change) || this.direct !== this.#buffered || (!this.direct && this.#busy)) {return}
            await change()
        }
        this.#pending = this.#pending.then(reconcile, reconcile)
        this.#pending.catch(error => console.error("Audio route switch failed", error))
    }
}
