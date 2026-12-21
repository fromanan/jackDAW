import {LibraryMemory} from "./LibraryMemory"
import {isDefined, Optional, panic} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"

export namespace LibraryCache {
    const recent = new Map<string, ArrayBuffer>()
    export const stats = {hits: 0, misses: 0, ramBytes: 0}
    const budget = {bytes: 16 * 1024 * 1024}
    export const configure = (megabytes: number): void => {
        budget.bytes = Math.min(256, Math.max(0, megabytes)) * 1024 * 1024
        trim()
    }
    const trim = (): void => {
        const limit = budget.bytes * LibraryMemory.scale()
        while (stats.ramBytes > limit && recent.size > 0) {
            const first = recent.entries().next()
            if (first.done) {return}
            const [url, data] = first.value
            stats.ramBytes -= data.byteLength
            recent.delete(url)
        }
    }
    const remember = (url: string, bytes: ArrayBuffer): void => {
        if (bytes.byteLength > budget.bytes * LibraryMemory.scale()) {return}
        stats.ramBytes -= recent.get(url)?.byteLength ?? 0
        recent.delete(url)
        recent.set(url, bytes.slice(0))
        stats.ramBytes += bytes.byteLength
        trim()
    }
    const name = "studio-library-v1"

    export const read = async (url: string): Promise<Optional<Response>> => {
        if (!isDefined(globalThis.caches)) {return}
        return caches.open(name).then(cache => cache.match(url)).catch(reason => {console.warn(reason); return undefined})
    }

    export const save = async (url: string, bytes: ArrayBuffer | string): Promise<void> => {
        if (!isDefined(globalThis.caches)) {return}
        await caches.open(name).then(cache => cache.put(url, new Response(bytes))).catch(console.warn)
    }

    export const preset = async (url: string): Promise<Optional<ArrayBuffer>> => {
        trim()
        const bytes = recent.get(url)
        if (isDefined(bytes)) {
            stats.hits++
            recent.delete(url)
            recent.set(url, bytes)
            return bytes.slice(0)
        }
        const response = await read(url)
        if (!isDefined(response)) {stats.misses++; return}
        stats.hits++
        const stored = await response.arrayBuffer()
        remember(url, stored)
        return stored
    }

    export const index = async (url: string, headers: RequestInit): Promise<unknown> => {
        const request = async (): Promise<unknown> => {
            const response = await fetch(url, {...headers, cache: "no-cache", signal: AbortSignal.timeout(8000)})
            if (!response.ok) {return panic(response.statusText)}
            return response.json()
        }
        const result = await Promises.tryCatch(request())
        if (result.status === "resolved") {
            await save(url, JSON.stringify(result.value))
            return result.value
        }
        const cached = await read(url)
        if (isDefined(cached)) {return cached.json()}
        throw result.error
    }
}
