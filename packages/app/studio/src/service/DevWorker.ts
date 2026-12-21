import {Messenger, Port} from "@opendaw/lib-runtime"
import {isDefined, Option, Procedure, Provider} from "@opendaw/lib-std"
import {Workers} from "@opendaw/studio-core"

export namespace DevWorker {
    const state: {url: string, active: Option<Worker>, pending: Map<string, Procedure<Error>>} = {
        url: "", active: Option.None, pending: new Map()
    }
    const port: Port = {
        onmessage: null, onmessageerror: null,
        postMessage(message, transfer) {
            state.active.unwrap("active worker").postMessage(message, transfer ?? [])
            if (message.message?.type !== "send" || message.message.returnId === false) {return}
            const {channel, __id__, message: {returnId}} = message
            state.pending.set(JSON.stringify([channel, returnId]), reject => {
                const data = {__id__, channel, message: {type: "reject", returnId, reject}}
                port.onmessage?.(new MessageEvent("message", {data}))
            })
        }
    }

    export const install = async (url: string): Promise<void> => {
        state.url = url
        Workers.messenger = Option.wrap(Messenger.for(port))
        await reload()
    }

    export const reload = async (valid: Provider<boolean> = () => true): Promise<void> => {
        const url = new URL(state.url, location.href)
        url.searchParams.set("revision", crypto.randomUUID())
        const worker = new Worker(url, {type: "module"})
        const {promise, resolve, reject} = Promise.withResolvers<void>()
        const timeout = window.setTimeout(() => reject(new Error("Worker startup timed out")), 15000)
        const status = {failed: false}
        worker.onerror = event => {
            status.failed = true
            reject(new Error(event.message))
        }
        worker.onmessage = ({data}) => {
            if (data.channel === "initialize" && data.message === "ready") {resolve()}
        }
        await promise.then(async () => {
            const deadline = Date.now() + 15000
            while (state.pending.size > 0 && valid() && !status.failed) {
                if (Date.now() >= deadline) {throw new Error("Worker drain timed out with outstanding requests")}
                await new Promise(resolve => setTimeout(resolve, 50))
            }
            if (status.failed) {throw new Error("Replacement worker failed during drain")}
        }).finally(() => clearTimeout(timeout)).catch(error => {
            worker.terminate()
            throw error
        })
        if (!valid() || state.pending.size > 0 || status.failed) {
            worker.terminate()
            throw new Error("Worker handoff interrupted")
        }
        const fail = (error: Error): void => {
            if (!state.active.contains(worker)) {return}
            console.error("Studio worker failed", error)
            const pending = Array.from(state.pending.values())
            state.pending.clear()
            pending.forEach(reject => reject(error))
        }
        worker.onerror = event => {
            event.preventDefault()
            fail(new Error(event.message))
        }
        worker.onmessageerror = () => fail(new Error("Cannot deserialize the Studio worker reply"))
        worker.onmessage = event => {
            if (!state.active.contains(worker)) {return}
            const type = event.data.message?.type
            if (type === "resolve" || type === "reject") {
                if (!state.pending.delete(JSON.stringify([event.data.channel, event.data.message.returnId]))) {return}
            }
            if (isDefined(port.onmessage)) {port.onmessage(event)}
        }
        state.active.ifSome(previous => previous.terminate())
        state.active = Option.wrap(worker)
    }
}
