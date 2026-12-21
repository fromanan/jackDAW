import {BoxGraph, Update} from "@opendaw/lib-box"
import {Arrays, ByteArrayInput, ByteArrayOutput, isDefined, UUID} from "@opendaw/lib-std"
import {ProjectMetaBox, UserInterfaceBox} from "@opendaw/studio-boxes"
import {ProjectEditorState} from "./ProjectEditorState"

export class ProjectContentChanges {
    readonly #current = new Map<string, Uint8Array>()
    readonly #pending = UUID.newSet<UUID.Bytes>(uuid => uuid)
    readonly #dirty = new Set<string>()
    #saved: ReadonlyMap<string, Uint8Array>

    constructor(readonly graph: BoxGraph) {
        for (const box of graph.boxes()) {
            if (!ProjectEditorState.isEditorBox(box) && !(box instanceof UserInterfaceBox)) {
                this.#capture(box.address.uuid)
            }
        }
        this.#saved = this.snapshot()
    }

    record(update: Update): boolean {
        if (update.type === "new" || update.type === "delete") {
            if (update.name === "UserInterfaceBox" || ProjectEditorState.isEditorBoxName(update.name)) {return false}
            this.#pending.add(update.uuid)
        } else {
            const material = this.graph.findVertex(update.address).mapOr(vertex => {
                if (!vertex.isField()) {return false}
                const {box} = vertex
                return !ProjectEditorState.isEditorField(vertex) && !(box instanceof UserInterfaceBox)
                    && !(box instanceof ProjectMetaBox && vertex === box.modified) && !vertex.deprecated
            }, false)
            if (!material) {return false}
            this.#pending.add(update.address.uuid)
        }
        return true
    }

    finish(rolledBack: boolean): boolean {
        let changed = false
        if (!rolledBack) {
            for (const uuid of this.#pending.values()) {
                if (this.#capture(uuid)) {
                    changed = true
                    this.#compare(UUID.toString(uuid))
                }
            }
        }
        this.#pending.clear()
        return changed
    }

    hasChanges(): boolean {return this.#dirty.size > 0}
    hasSavedBox(uuid: UUID.Bytes): boolean {return this.#saved.has(UUID.toString(uuid))}

    snapshot(): ReadonlyMap<string, Uint8Array> {return new Map(this.#current)}

    writeBaseline(output: ByteArrayOutput): void {
        output.writeInt(this.#dirty.size)
        for (const key of this.#dirty) {
            output.writeString(key)
            const saved = this.#saved.get(key)
            output.writeInt(saved?.length ?? -1)
            if (isDefined(saved)) {output.writeBytes(new Int8Array(saved.buffer, saved.byteOffset, saved.byteLength))}
        }
    }

    restoreBaseline(input: ByteArrayInput): void {
        const saved = new Map(this.#current)
        const count = input.readInt()
        if (count < 0) {throw new Error("Invalid draft change count")}
        for (let index = 0; index < count; index++) {
            const key = input.readString()
            const length = input.readInt()
            if (length === -1) {
                saved.delete(key)
            } else {
                if (length < 0 || !input.available(length)) {throw new Error("Invalid draft box length")}
                const bytes = new Uint8Array(length)
                input.readBytes(new Int8Array(bytes.buffer))
                saved.set(key, bytes)
            }
        }
        if (input.remaining() !== 0) {throw new Error("Unexpected draft data")}
        this.markSaved(saved)
    }

    markSaved(snapshot: ReadonlyMap<string, Uint8Array>): void {
        this.#saved = snapshot
        this.#dirty.clear()
        for (const key of snapshot.keys()) {this.#compare(key)}
        for (const key of this.#current.keys()) {this.#compare(key)}
    }

    #capture(uuid: UUID.Bytes): boolean {
        const key = UUID.toString(uuid)
        return this.graph.findBox(uuid).match({
            none: () => this.#current.delete(key),
            some: box => {
                if (ProjectEditorState.isEditorBox(box) || box instanceof UserInterfaceBox) {
                    return this.#current.delete(key)
                }
                const output = ByteArrayOutput.create()
                output.writeString(box.name)
                box.write(output, field => !ProjectEditorState.isEditorField(field)
                    && !(box instanceof ProjectMetaBox && field === box.modified))
                const bytes = new Uint8Array(output.toArrayBuffer())
                const previous = this.#current.get(key)
                if (isDefined(previous) && Arrays.equals(previous, bytes)) {return false}
                this.#current.set(key, bytes)
                return true
            }
        })
    }

    #compare(key: string): void {
        const saved = this.#saved.get(key)
        const current = this.#current.get(key)
        if (saved === current || isDefined(saved) && isDefined(current) && Arrays.equals(saved, current)) {
            this.#dirty.delete(key)
        } else {
            this.#dirty.add(key)
        }
    }
}
