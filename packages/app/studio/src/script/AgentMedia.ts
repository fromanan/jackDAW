import {isDefined, UUID} from "@opendaw/lib-std"
import {AudioFileBox, SoundfontFileBox} from "@opendaw/studio-boxes"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {SampleStorage, SoundfontStorage, WclapBoxes, WclapStorage, Workers} from "@opendaw/studio-core"
import {AgentLibraryProtocol as Protocol} from "./AgentLibraryProtocol"

export namespace AgentMedia {
    const digest = async (bytes: Uint8Array): Promise<string> => {
        const hash = await crypto.subtle.digest("SHA-256", bytes.slice())
        return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("")
    }
    const transfer = async (action: "read" | "write" | "exists", hash: string, data?: Uint8Array) => {
        const response = await fetch(Protocol.path, {
            method: "POST", headers: {"Content-Type": "application/octet-stream",
                "X-Jackdaw-Blob": hash, "X-Jackdaw-Action": action},
            body: data?.slice(), signal: AbortSignal.timeout(90000)
        })
        if (!response.ok && !(action === "exists" && response.status === 404)) {
            throw Error("Media " + action + " failed: " + response.status)
        }
        return response
    }
    const references = ({boxGraph}: ProjectSkeleton) => {
        const groups = new Map<string, ReadonlyArray<string>>()
        for (const box of boxGraph.boxes()) {
            const id = UUID.toString(box.address.uuid)
            if (box instanceof AudioFileBox) {
                groups.set(SampleStorage.Folder + "/" + id, ["audio.wav", "peaks.bin", "meta.json"])
            } else if (box instanceof SoundfontFileBox) {
                groups.set(SoundfontStorage.Folder + "/" + id, ["soundfont.sf2", "meta.json"])
            } else if (WclapBoxes.is(box) && WclapStorage.isLocal(box.url.getValue())) {
                const key = WclapStorage.idOf(box.url.getValue())
                if (!/^[0-9a-f-]{36}$/i.test(key)) {throw Error("Invalid local WebCLAP ID.")}
                groups.set(WclapStorage.Folder + "/" + key, [WclapStorage.FileName])
            }
        }
        return groups
    }
    export const capture = async (skeleton: ProjectSkeleton): Promise<Protocol.Media> => {
        const media: Protocol.Media = {files: {}, missing: []}
        for (const [folder, names] of references(skeleton)) {
            for (const name of names) {
                const path = folder + "/" + name
                if (!await Workers.Opfs.exists(path)) {
                    media.missing.push(path)
                    continue
                }
                const bytes = name === "audio.wav"
                    ? await SampleStorage.get().readAudio(UUID.parse(folder.slice(folder.lastIndexOf("/") + 1)))
                    : await Workers.Opfs.read(path)
                const hash = await digest(bytes)
                if (!(await transfer("exists", hash)).ok) {await transfer("write", hash, bytes)}
                media.files[path] = hash
            }
        }
        return media
    }
    export const restore = async (skeleton: ProjectSkeleton, media: Protocol.Media, background: boolean) => {
        for (const [folder, names] of references(skeleton)) {
            const entries: Array<{name: string, bytes: Uint8Array}> = []
            for (const name of names) {
                const path = folder + "/" + name
                const hash = media.files[path]
                if (!isDefined(hash)) {continue}
                if (await Workers.Opfs.exists(path)) {
                    if (await digest(await Workers.Opfs.read(path)) === hash) {continue}
                    throw Error("Local media differs. Preserved " + path)
                }
                if (name === WclapStorage.FileName && !background) {
                    throw Error("Install the missing WebCLAP in Studio before syncing.")
                }
                const bytes = new Uint8Array(await (await transfer("read", hash)).arrayBuffer())
                if (await digest(bytes) !== hash) {throw Error("Damaged media: " + path)}
                if (name === WclapStorage.FileName && WclapStorage.pathOf(WclapStorage.idOf(
                    await WclapStorage.urlFor(bytes.buffer))) !== path) {throw Error("WebCLAP ID mismatch.")}
                entries.push({name, bytes})
            }
            if (entries.length > 0) {await Workers.Opfs.writeBatch(folder, entries)}
        }
    }
}
