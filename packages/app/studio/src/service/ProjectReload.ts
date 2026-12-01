import {isNull, Nullable, Option, tryCatch, UUID} from "@opendaw/lib-std"

export namespace ProjectReload {
    const Key = "opendaw.open-project"

    export const remember = (uuid: Nullable<UUID.Bytes>): void => {
        const result = tryCatch(() => isNull(uuid)
            ? sessionStorage.removeItem(Key) : sessionStorage.setItem(Key, UUID.toString(uuid)))
        if (result.status === "failure") {console.warn("Could not remember the open project", result.error)}
    }

    export const read = (): Option<UUID.Bytes> => {
        const result = tryCatch(() => {
            const id = sessionStorage.getItem(Key)
            return isNull(id) ? Option.None : Option.wrap(UUID.parse(id))
        })
        if (result.status === "success") {return result.value}
        console.warn("Could not read the last open project", result.error)
        return Option.None
    }
}
