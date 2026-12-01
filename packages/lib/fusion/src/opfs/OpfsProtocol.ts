export namespace OpfsProtocol {
    export type WriteEntry = { readonly name: string, readonly bytes: Uint8Array }
    export type Kind = "file" | "directory"
    export type Entry = { name: string, kind: Kind }
    export interface Batched extends OpfsProtocol {
        writeBatch(path: string, entries: ReadonlyArray<WriteEntry>): Promise<void>
    }
}

export interface OpfsProtocol {
    write(path: string, data: Uint8Array): Promise<void>
    read(path: string): Promise<Uint8Array>
    exists(path: string): Promise<boolean>
    delete(path: string): Promise<void>
    list(path: string): Promise<ReadonlyArray<OpfsProtocol.Entry>>
    isAvailable(): Promise<boolean>
}
