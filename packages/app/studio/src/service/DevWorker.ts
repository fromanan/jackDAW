import {Messenger, Port} from "@opendaw/lib-runtime"
import {isDefined, Option} from "@opendaw/lib-std"
import {Workers} from "@opendaw/studio-core"

export namespace DevWorker {
    const state: {url: string, active: Option<Worker>, pending: number} = {url: "", active: Option.None, pending: 0}
    const port: Port = {
        onmessage: null, onmessageerror: null,
        postMessage(message, transfer) {
            state.active.unwrap("active worker").postMessage(message, transfer ?? [])
            if (message.message?.type === "send" && message.message.returnId !== false) {state.pending++}
        }
    }

    export const install = async (url: string): Promise<void> => {
        state.url = url
        Workers.messenger = Option.wrap(Messenger.for(port))
        await reload()
    }

    export const reload = async (): Promise<void> => {
        const url = new URL(state.url, location.href)
        url.searchParams.set("revision", crypto.randomUUID())
        const worker = new Worker(url, {type: "module"})
        const {promise, resolve, reject} = Promise.withResolvers<void>()
        const timeout = window.setTimeout(() => reject(new Error("Worker startup timed out")), 15000)
        worker.onerror = event => reject(new Error(event.message))
        worker.onmessage = ({data}) => {
            if (data.channel === "initialize" && data.message === "ready") {resolve()}
        }
        await promise.finally(() => clearTimeout(timeout)).catch(error => {
            worker.terminate()
            throw error
        })
        while (state.pending > 0) {await new Promise(resolve => setTimeout(resolve, 50))}
        worker.onerror = null
        worker.onmessageerror = event => port.onmessageerror?.(event)
        worker.onmessage = event => {
            const type = event.data.message?.type
            if (type === "resolve" || type === "reject") {state.pending--}
            if (isDefined(port.onmessage)) {port.onmessage(event)}
        }
        state.active.ifSome(previous => previous.terminate())
        state.active = Option.wrap(worker)
    }
}
