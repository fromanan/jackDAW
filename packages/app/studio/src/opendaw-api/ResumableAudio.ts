import {isDefined, Option, Procedure, unitValue} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"
import {OpenDAWHeaders} from "./OpenDAWHeaders"

type Prefix = {total: number, validator: string, parts: Array<Blob>, offset: number}

export namespace ResumableAudio {
    const Block = 1024 * 1024
    const cacheName = "studio-audio-partial-v1"
    const partKey = (url: string, index: number): string => `${url}${url.includes("?") ? "&" : "?"}audio-part=${index}`
    const empty = (): Prefix => ({total: 0, validator: "", parts: [], offset: 0})
    const version = (response: Response): string => {
        const tag = response.headers.get("ETag")
        if (isDefined(tag) && /^"[^"]+"$/.test(tag)) {return tag}
        const modified = response.headers.get("Last-Modified")
        return isDefined(modified) && Number.isFinite(Date.parse(modified)) ? modified : ""
    }

    const open = async (): Promise<Option<Cache>> => {
        if (!isDefined(globalThis.caches)) {return Option.None}
        const result = await Promises.tryCatch(caches.open(cacheName))
        if (result.status === "resolved") {return Option.wrap(result.value)}
        console.warn(result.error)
        return Option.None
    }

    const clear = async (cache: Cache, url: string, count: number): Promise<void> => {
        await cache.delete(url)
        for (let index = 0; index < count; index++) {await cache.delete(partKey(url, index))}
    }

    const restore = async (cache: Cache, url: string): Promise<Prefix> => {
        const manifest = await cache.match(url)
        if (!isDefined(manifest)) {return empty()}
        const total = Number(manifest.headers.get("total"))
        const count = Number(manifest.headers.get("parts"))
        const validator = manifest.headers.get("validator") ?? ""
        if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(count) || count < 1
            || count > 65536 || validator.length === 0) {return empty()}
        const prefix: Prefix = {total, validator, offset: 0, parts: []}
        for (let index = 0; index < count; index++) {
            const part = await cache.match(partKey(url, index))
            if (!isDefined(part) || part.headers.get("validator") !== validator
                || Number(part.headers.get("offset")) !== prefix.offset) {
                await clear(cache, url, count)
                return empty()
            }
            const blob = await part.blob()
            prefix.parts.push(blob)
            prefix.offset += blob.size
        }
        if (prefix.offset >= total || prefix.offset !== Number(manifest.headers.get("offset"))) {
            await clear(cache, url, count)
            return empty()
        }
        return prefix
    }

    const save = async (cache: Cache, url: string, prefix: Prefix, blob: Blob): Promise<void> => {
        const {total, validator, parts, offset} = prefix
        await cache.put(partKey(url, parts.length), new Response(blob, {headers: {validator, offset: String(offset)}}))
        await cache.put(url, new Response("", {headers: {
            total: String(total), validator, parts: String(parts.length + 1), offset: String(offset + blob.size)
        }}))
    }

    export const download = async (url: string, progress: Procedure<unitValue>, received: Procedure<number>,
                                   signal: AbortSignal): Promise<ArrayBuffer> => {
        const run = async (): Promise<ArrayBuffer> => {
            const cache = (await open()).unwrapOrNull()
            const prefix = isDefined(cache) ? await restore(cache, url).catch(reason => {
                console.warn(reason)
                return empty()
            }) : empty()
            const persisted = {count: prefix.parts.length}
            const discard = async (): Promise<void> => {
                if (isDefined(cache) && persisted.count > 0) {await clear(cache, url, persisted.count).catch(console.warn)}
                persisted.count = 0
                prefix.parts.length = 0
                prefix.offset = 0
            }
            const fetchAudio = (resume: boolean): Promise<Response> => {
                const headers = new Headers(OpenDAWHeaders.headers)
                if (resume) {
                    headers.set("Range", `bytes=${prefix.offset}-`)
                    headers.set("If-Range", prefix.validator)
                }
                return fetch(url, {...OpenDAWHeaders, headers, signal})
            }
            const resumed = prefix.offset > 0
            const attempt = await Promises.tryCatch(fetchAudio(resumed))
            signal.throwIfAborted()
            if (attempt.status === "rejected" && (!resumed || globalThis.navigator?.onLine === false)) {throw attempt.error}
            const select = async (): Promise<Response> => {
                if (attempt.status === "resolved") {
                    const response = attempt.value
                    if (response.status === 200) {
                        await discard()
                        return response
                    }
                    if (resumed && response.status === 206 && version(response) === prefix.validator
                        && response.headers.get("Content-Range") === `bytes ${prefix.offset}-${prefix.total - 1}/${prefix.total}`) {
                        return response
                    }
                    await response.body?.cancel()
                    if (!resumed || response.status !== 206 && response.status !== 416) {
                        throw new Error(`Audio download failed (${response.status})`)
                    }
                }
                await discard()
                return fetchAudio(false)
            }
            const response = await select()
            if (!isDefined(response.body) || (response.status !== 200 && !(response.status === 206 && prefix.offset > 0))) {
                throw new Error(`Invalid audio response (${response.status})`)
            }
            if (response.status === 200) {
                prefix.total = response.headers.has("Content-Encoding") ? 0 : Number(response.headers.get("Content-Length"))
                prefix.validator = version(response)
            }
            const reader = response.body.getReader()
            const chunks = new Array<Uint8Array<ArrayBuffer>>()
            const state = {size: 0, persist: prefix.validator.length > 0 && prefix.total > 0}
            const flush = async (): Promise<void> => {
                if (state.size === 0) {return}
                const blob = new Blob(chunks)
                chunks.length = 0
                if (state.persist && isDefined(cache) && prefix.offset + blob.size < prefix.total) {
                    persisted.count++
                    await save(cache, url, prefix, blob).catch(reason => {
                        console.warn(reason)
                        state.persist = false
                    })
                }
                prefix.parts.push(blob)
                prefix.offset += blob.size
                state.size = 0
            }
            for (;;) {
                const part = await Promises.tryCatch(reader.read())
                if (part.status === "rejected") {
                    await flush()
                    throw part.error
                }
                if (part.value.done) {break}
                const {value} = part.value
                const {buffer, byteOffset, byteLength} = value
                chunks.push(buffer instanceof ArrayBuffer ? new Uint8Array(buffer, byteOffset, byteLength) : value.slice())
                state.size += byteLength
                received(byteLength)
                if (prefix.total > 0) {progress(Math.min(1, (prefix.offset + state.size) / prefix.total))}
                if (state.size >= Block) {await flush()}
            }
            await flush()
            if (prefix.offset === 0 || prefix.total > 0 && prefix.offset !== prefix.total) {
                if (prefix.offset > prefix.total) {await discard()}
                throw new Error("Incomplete audio download")
            }
            const bytes = await new Blob(prefix.parts).arrayBuffer()
            await discard()
            progress(1)
            return bytes
        }
        if (isDefined(globalThis.navigator?.locks)) {
            return navigator.locks.request(`studio-audio:${url}`, {signal}, run)
        }
        return run()
    }
}
