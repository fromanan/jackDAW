import {isDefined, Optional} from "@opendaw/lib-std"

export class HRClock {
    readonly #now: Float64Array
    readonly #native: Optional<Pick<Performance, "now">>
    #start = NaN

    constructor(
        sab: SharedArrayBuffer,
        native?: Pick<Performance, "now">
    ) {
        this.#now = new Float64Array(sab, 0, 1)
        this.#native = native
    }

    start(): void {
        this.#start = isDefined(this.#native) ? this.#native.now() : this.#now[0] || NaN
    }

    end(): number {
        const end = isDefined(this.#native) ? this.#native.now() : this.#now[0]
        const elapsed = end - this.#start
        return this.#start >= 0 && Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0
    }
}
