import {Messenger, Port} from "@opendaw/lib-runtime"
import {isDefined, Option, Provider} from "@opendaw/lib-std"
import {Workers} from "@opendaw/studio-core"

export namespace DevWorker {
    const state: {url: string, active: Option<Worker>, pending: Set<string>} = {url: "", active: Option.None, pending: new Set()}
    const port: Port = {
        onmessage: null, onmessageerror: null,
        postMessage(message, transfer) {
            state.active.unwrap("active worker").postMessage(message, transfer ?? [])
            if (message.message?.type === "send" && message.message.returnId !== false) {state.pending.add(JSON.stringify([message.channel, message.message.returnId]))}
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
        worker.onerror = event => console.error("Studio worker failed", event.message)
        worker.onmessageerror = event => port.onmessageerror?.(event)
        worker.onmessage = event => {
            const type = event.data.message?.type
            if (type === "resolve" || type === "reject") {
                state.pending.delete(JSON.stringify([event.data.channel, event.data.message.returnId]))
            }
            if (isDefined(port.onmessage)) {port.onmessage(event)}
        }
        state.active.ifSome(previous => previous.terminate())
        state.active = Option.wrap(worker)
    }
}
