import {AssetQueue} from "@/ui/browse/AssetQueue"
import {AudioData, WavFile} from "@opendaw/lib-dsp"
import {isDefined, Procedure, unitValue} from "@opendaw/lib-std"
import {Workers} from "@opendaw/studio-core"
import {Promises} from "@opendaw/lib-runtime"
import {OpenDAWHeaders} from "./OpenDAWHeaders"

export namespace LibraryAudio {
    const network = new AssetQueue(Math.min(6, Math.max(2, Math.floor((globalThis.navigator?.hardwareConcurrency ?? 4) / 2))))
    const transfers = new Map<string, Promise<ArrayBuffer>>()
    const decodeQueue = new AssetQueue(2)
    const sequence = {id: 0}
    export const stats = {bytes: 0, retries: 0, decodeMs: 0, networkMs: 0}

    const request = async (url: string, progress: Procedure<unitValue>): Promise<ArrayBuffer> => {
        const response = await fetch(url, {...OpenDAWHeaders, signal: AbortSignal.timeout(90000)})
        if (!response.ok || !isDefined(response.body)) {throw new Error(`Audio download failed (${response.status})`)}
        const size = Number(response.headers.get("Content-Length"))
        const reader = response.body.getReader()
        const chunks = new Array<Uint8Array<ArrayBuffer>>()
        const state = {bytes: 0}
        for (;;) {
            const chunk = await reader.read()
            if (chunk.done) {break}
            const {buffer, byteOffset, byteLength} = chunk.value
            chunks.push(buffer instanceof ArrayBuffer ? new Uint8Array(buffer, byteOffset, byteLength) : chunk.value.slice())
            state.bytes += chunk.value.byteLength
            if (size > 0) {progress(Math.min(1, state.bytes / size))}
        }
        if (state.bytes === 0) {throw new Error("Empty audio download")}
        if (size > 0 && response.type === "basic" && !response.headers.has("Content-Encoding") && state.bytes !== size) {
            throw new Error("Incomplete audio download")
        }
        stats.bytes += state.bytes
        progress(1)
        return new Blob(chunks).arrayBuffer()
    }

    const fetchWithRetry = async (url: string, progress: Procedure<unitValue>): Promise<ArrayBuffer> => {
        const start = performance.now()
        const first = await Promises.tryCatch(request(url, progress))
        if (first.status === "resolved") {
            stats.networkMs += performance.now() - start
            return first.value
        }
        if (navigator.onLine === false) {throw first.error}
        stats.retries++
        await new Promise(resolve => setTimeout(resolve, 500))
        const bytes = await request(url, progress)
        stats.networkMs += performance.now() - start
        return bytes
    }

    export const fetchBytes = async (url: string, progress: Procedure<unitValue>): Promise<ArrayBuffer> => {
        const shared = transfers.get(url)
        if (isDefined(shared)) {return (await shared).slice(0)}
        const result = Promise.withResolvers<ArrayBuffer>()
        transfers.set(url, result.promise)
        network.enqueue(url, 0, new AbortController().signal, async () => {
            result.resolve(await fetchWithRetry(url, progress))
        }).catch(result.reject).finally(() => transfers.delete(url))
        return result.promise
    }

    export const decode = (bytes: ArrayBuffer): Promise<AudioData> => {
        const result = Promise.withResolvers<AudioData>()
        decodeQueue.enqueue(String(++sequence.id), 0, new AbortController().signal, async () => {
            result.resolve(await decodeFile(bytes))
        }).catch(result.reject)
        return result.promise
    }

    const decodeFile = async (bytes: ArrayBuffer): Promise<AudioData> => {
        if (bytes.byteLength < 262144 || typeof Worker === "undefined") {return WavFile.decodeFloats(bytes)}
        const start = performance.now()
        const result = await Promises.tryCatch(Promise.resolve().then(() => Workers.SampleEffect.decodeWav(bytes.slice(0))))
        stats.decodeMs += performance.now() - start
        if (result.status === "resolved") {return result.value}
        console.warn("Library WAV worker unavailable", result.error)
        return WavFile.decodeFloats(bytes)
    }
}
