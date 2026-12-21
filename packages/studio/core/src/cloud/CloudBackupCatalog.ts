import {UUID} from "@opendaw/lib-std"
import type {Sample} from "@opendaw/studio-adapters"

export namespace CloudBackupCatalog {
    export const missing = <T extends Pick<Sample, "uuid">>(
        candidates: ReadonlyArray<T>, existing: ReadonlyArray<T>, stock: ReadonlyArray<T>, deleted: ReadonlySet<UUID.String>
    ): Array<T> => {
        const known = new Set<UUID.String>()
        for (const entry of existing) {known.add(entry.uuid)}
        for (const entry of stock) {known.add(entry.uuid)}
        return candidates.filter(({uuid}) => !known.has(uuid) && !deleted.has(uuid))
    }
}
