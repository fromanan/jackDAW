import {isDefined, Option, Provider, RuntimeNotifier, UUID} from "@opendaw/lib-std"
import {Promises} from "@opendaw/lib-runtime"
import type {OpfsProtocol} from "@opendaw/lib-fusion"
import {ProjectPaths} from "./ProjectPaths"
import {ProjectMeta} from "./ProjectMeta"

export namespace ProjectVersions {
    const limit = 50
    const pattern = /^version-(\d+)-(\d+)\.bin$/
    export type Version = {name: string, sequence: number, modified: number}

    export const list = async (disk: OpfsProtocol, folder: string): Promise<ReadonlyArray<Version>> =>
        (await disk.list(folder)).flatMap(({name, kind}) => {
            const match = pattern.exec(name)
            return kind === "file" && isDefined(match)
                ? [{name, sequence: Number(match[1]), modified: Number(match[2])}] : []
        }).sort((left, right) => right.sequence - left.sequence)

    const capture = async (disk: OpfsProtocol, folder: string) => {
        const graph = `${folder}/${ProjectPaths.ProjectFile}`
        if (!await disk.exists(graph)) {return Option.None}
        const metadata = await disk.read(`${folder}/${ProjectPaths.ProjectMetaFile}`)
        const meta = ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(metadata)))
        const project = await disk.read(graph)
        const image = `${folder}/${ProjectPaths.ProjectCoverFile}`
        const cover = await disk.exists(image) ? await disk.read(image) : new Uint8Array()
        const bytes = new Uint8Array(8 + metadata.length + project.length + cover.length)
        const header = new DataView(bytes.buffer)
        header.setUint32(0, metadata.length)
        header.setUint32(4, project.length)
        bytes.set(metadata, 8)
        bytes.set(project, 8 + metadata.length)
        bytes.set(cover, 8 + metadata.length + project.length)
        const versions = await list(disk, folder)
        const sequence = Math.max(Date.now(), (versions[0]?.sequence ?? 0) + 1)
        const date = Date.parse(meta.modified)
        const name = `version-${sequence}-${Number.isFinite(date) && date >= 0 ? date : Date.now()}.bin`
        return Option.wrap({name, bytes, obsolete: versions.slice(limit - 1)})
    }

    export const read = async (disk: OpfsProtocol, folder: string, name: string) => {
        if (!pattern.test(name)) {throw Error("Invalid project version")}
        const bytes = await disk.read(`${folder}/${name}`)
        const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
        const start = 8 + header.getUint32(0)
        const end = start + header.getUint32(4)
        if (start === end || end > bytes.length) {throw Error("Incomplete project version")}
        const meta = ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(bytes.subarray(8, start))))
        return {meta, project: bytes.slice(start, end), cover: bytes.slice(end)}
    }

    const warn = (error: unknown): void => {
        console.warn("Project history update failed", error)
        RuntimeNotifier.notify({message: "Could not update project version history.", icon: "Warning"})
    }

    export const write = async (disk: OpfsProtocol, folder: string, entries: ReadonlyArray<OpfsProtocol.WriteEntry>,
                                commit: Provider<Promise<void>>): Promise<void> => {
        const prefix = ProjectPaths.Folder + "/"
        if (!folder.startsWith(prefix) || folder.slice(prefix.length).includes("/")
            || !entries.some(entry => entry.name === ProjectPaths.ProjectFile)
            || !entries.some(entry => entry.name === ProjectPaths.ProjectMetaFile)) {return commit()}
        const previous = await Promises.tryCatch(capture(disk, folder))
        await commit()
        if (previous.status === "rejected") {return warn(previous.error)}
        if (previous.value.isEmpty()) {return}
        const {name, bytes, obsolete} = previous.value.unwrap("previous version")
        const path = `${folder}/${name}`
        const result = await Promises.tryCatch(disk.write(path, bytes))
        if (result.status === "rejected") {
            warn(result.error)
            await disk.delete(path).catch(warn)
            return
        }
        for (const entry of obsolete) {await disk.delete(`${folder}/${entry.name}`).catch(warn)}
    }
}
