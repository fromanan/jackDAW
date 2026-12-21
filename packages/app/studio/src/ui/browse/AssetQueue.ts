import {LibraryMemory} from "../../opendaw-api/LibraryMemory"
import {isDefined, Procedure, Provider} from "@opendaw/lib-std"

type Job = {
    priority: number
    readonly key: string
    readonly run: Provider<Promise<void>>
    readonly listeners: Set<Procedure<Promise<void>>>
}

export class AssetQueue {
    readonly #waiting = new Array<Job>()
    readonly #jobs = new Map<string, Job>()
    readonly #limit: number
    #active = 0
    #failed = 0
    #completed = 0
    #shared = 0

    constructor(limit: number) {
        this.#limit = Math.max(1, Math.floor(limit))
    }

    get stats() {
        return {active: this.#active, queued: this.#waiting.length, failed: this.#failed,
            completed: this.#completed, shared: this.#shared}
    }

    enqueue(key: string, priority: number, signal: AbortSignal, run: Provider<Promise<void>>): Promise<void> {
        if (signal.aborted) {return Promise.reject(signal.reason)}
        const existing = this.#jobs.get(key)
        const job = existing ?? {key, priority, run, listeners: new Set<Procedure<Promise<void>>>()}
        if (isDefined(existing)) {
            this.#shared++
            job.priority = Math.min(priority, job.priority)
        } else {
            this.#jobs.set(key, job)
            this.#waiting.push(job)
        }
        return new Promise<void>((resolve, reject) => {
            const complete: Procedure<Promise<void>> = result => {
                signal.removeEventListener("abort", cancel)
                resolve(result)
            }
            const cancel = (): void => {
                job.listeners.delete(complete)
                const index = this.#waiting.indexOf(job)
                if (job.listeners.size === 0 && index >= 0) {
                    this.#waiting.splice(index, 1)
                    this.#jobs.delete(key)
                }
                reject(signal.reason)
            }
            signal.addEventListener("abort", cancel, {once: true})
            job.listeners.add(complete)
            this.#pump()
        })
    }

    #pump(): void {
        const limit = Math.max(1, Math.floor(this.#limit * LibraryMemory.scale()))
        if (this.#active >= limit) {return}
        this.#waiting.sort((left, right) => left.priority - right.priority)
        while (this.#active < limit && this.#waiting.length > 0) {
            const job = this.#waiting[0]
            if (job.priority > 0 && this.#active >= Math.max(1, limit - 1)) {return}
            this.#waiting.shift()
            this.#active++
            const result = Promise.resolve().then(job.run)
            const finish = (): void => {
                this.#active--
                this.#jobs.delete(job.key)
                job.listeners.forEach(complete => complete(result))
                this.#pump()
            }
            result.then(() => {
                this.#completed++
                finish()
            }, () => {
                this.#failed++
                finish()
            })
        }
    }
}
