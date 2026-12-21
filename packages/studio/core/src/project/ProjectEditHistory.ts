import {Arrays, Editing, Option, RuntimeNotifier, tryCatch} from "@opendaw/lib-std"
import {BoxEditing} from "@opendaw/lib-box"
import {Workers} from "../Workers"

export namespace ProjectEditHistory {
    const path = (folder: string): string => `${folder}/edit-history.bin`

    export const warn = (error: unknown): void => {
        console.warn("Project edit history", error)
        RuntimeNotifier.notify({message: "Could not preserve Undo and Redo history.", icon: "Warning"})
    }

    export const capture = (editing: Editing): Option<Uint8Array> => {
        if (!(editing instanceof BoxEditing) || editing.hasNoChanges()) {return Option.None}
        const result = tryCatch(() => editing.encodeHistory())
        if (result.status === "success") {return Option.wrap(result.value)}
        warn(result.error)
        return Option.None
    }

    const digest = async (bytes: Uint8Array) =>
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice()))

    export const write = async (folder: string, graph: Uint8Array, history: Option<Uint8Array>): Promise<void> => {
        const file = path(folder)
        if (history.isEmpty()) {
            if (await Workers.Opfs.exists(file)) {await Workers.Opfs.delete(file)}
            return
        }
        const data = history.unwrap("history")
        const bytes = new Uint8Array(64 + data.byteLength)
        bytes.set(await digest(graph))
        bytes.set(await digest(data), 32)
        bytes.set(data, 64)
        await Workers.Opfs.write(file, bytes)
    }

    export const restore = async (folder: string, graph: Uint8Array, editing: Editing, saved: boolean): Promise<void> => {
        const file = path(folder)
        if (!(editing instanceof BoxEditing) || !await Workers.Opfs.exists(file)) {return}
        const bytes = await Workers.Opfs.read(file)
        const data = bytes.subarray(64)
        if (!Arrays.equals(bytes.subarray(0, 32), await digest(graph))
            || !Arrays.equals(bytes.subarray(32, 64), await digest(data))) {
            throw Error("Edit history does not match the project or is incomplete")
        }
        editing.restoreHistory(data, saved)
    }
}
