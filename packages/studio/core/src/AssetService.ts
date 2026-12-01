import {
    Arrays,
    Class,
    DefaultObservableValue,
    EmptyExec,
    Errors,
    int,
    isInstanceOf,
    Notifier,
    Observer,
    Predicate,
    Progress,
    Provider,
    RuntimeNotifier,
    Subscription,
    UUID
} from "@opendaw/lib-std"
import {Files} from "@opendaw/lib-dom"
import {Promises} from "@opendaw/lib-runtime"
import {BoxGraph} from "@opendaw/lib-box"
import {Sample, Soundfont} from "@opendaw/studio-adapters"
import {AudioFileBox, SoundfontFileBox} from "@opendaw/studio-boxes"

const noMissingFiles = async (): Promise<void> => EmptyExec()

export namespace AssetService {
    export type ImportArgs = {
        uuid?: UUID.Bytes
        name?: string,
        bpm?: number,
        arrayBuffer: ArrayBuffer,
        progressHandler?: Progress.Handler,
        origin?: "import" | "recording"
    }
    export type SizeEstimate = { readonly bytes: number, readonly exact: boolean }
    export type ImportEstimate = { readonly count: int, readonly bytes: number, readonly exact: boolean }
}

export abstract class AssetService<T extends Sample | Soundfont, RAW = void> {
    protected abstract readonly nameSingular: string
    protected abstract readonly namePlural: string
    protected abstract readonly boxType: Class<AudioFileBox | SoundfontFileBox>
    protected abstract readonly filePickerOptions: FilePickerOptions

    static extensionOf(file: File): string {
        return file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase()
    }

    abstract acceptsFile(file: File): boolean

    protected readonly notifier: Notifier<[T, RAW]> = new Notifier<[T, RAW]>()

    subscribe(observer: Observer<[T, RAW]>): Subscription {return this.notifier.subscribe(observer)}

    async browse(multiple: boolean): Promise<ReadonlyArray<T>> {
        return this.browseFiles(multiple, this.filePickerOptions)
    }

    abstract importFile(args: AssetService.ImportArgs): Promise<T>

    async list(): Promise<ReadonlyArray<T>> {return this.collectAllFiles()}

    protected hasLocalFile(_uuid: UUID.Bytes): Promise<boolean> {return Promise.resolve(false)}

    protected collectFactoryFiles(): Promise<ReadonlyArray<T>> {return this.collectAllFiles()}

    async replaceMissingFiles(boxGraph: BoxGraph, manager: { invalidate: (uuid: UUID.Bytes) => void }): Promise<void> {
        const resolve = await this.prepareMissingFiles(boxGraph, manager)
        await resolve()
    }

    async prepareMissingFiles(
        boxGraph: BoxGraph, manager: { invalidate: (uuid: UUID.Bytes) => void },
        isCurrent: Provider<boolean> = () => true
    ): Promise<Provider<Promise<void>>> {
        // a project without such files needs no catalogue (offline it may never arrive)
        const boxes = boxGraph.boxes().filter(box => isInstanceOf(box, this.boxType))
        if (boxes.length === 0 || !isCurrent()) {return noMissingFiles}
        const local = await Promises.tryCatch(Promise.all(boxes.map(box => this.hasLocalFile(box.address.uuid))))
        if (!isCurrent()) {return noMissingFiles}
        if (local.status === "rejected") {
            console.warn(`Could not check local ${this.namePlural}:`, local.error)
            RuntimeNotifier.notify({
                message: `Could not check local ${this.namePlural}. Missing files were not checked.`,
                icon: "Warning"
            })
            return noMissingFiles
        }
        const unresolved = boxes.filter((_box, index) => !local.value[index])
        if (unresolved.length === 0) {return noMissingFiles}
        const {status, error, value: available} = await Promises.tryCatch(this.collectFactoryFiles())
        if (!isCurrent()) {return noMissingFiles}
        if (status === "rejected") {
            console.warn(`Could not collect ${this.namePlural}:`, error)
            RuntimeNotifier.notify({
                message: `Could not reach the ${this.namePlural} catalog. Missing files were not checked.`,
                icon: "Warning"
            })
            return noMissingFiles
        }
        const availableIds = new Set(available.map(({uuid}) => uuid))
        const missing = unresolved.filter(box => !availableIds.has(UUID.toString(box.address.uuid)))
        return () => this.#replaceMissingFiles(missing, manager,
            box => isCurrent() && boxGraph.findBox(box.address.uuid).contains(box))
    }

    async #replaceMissingFiles(boxes: ReadonlyArray<AudioFileBox | SoundfontFileBox>,
                               manager: { invalidate: (uuid: UUID.Bytes) => void },
                               isCurrent: Predicate<AudioFileBox | SoundfontFileBox>): Promise<void> {
        for (const box of boxes) {
            if (!isCurrent(box)) {continue}
            const uuid = box.address.uuid
            const approved = await RuntimeNotifier.approve({
                headline: "Missing Asset",
                message: `Could not find ${this.nameSingular} '${box.fileName.getValue()}'`,
                cancelText: "Ignore",
                approveText: "Browse"
            })
            if (!approved || !isCurrent(box)) {continue}
            const {error, status, value: files} =
                await Promises.tryCatch(Files.open({...this.filePickerOptions, multiple: false}))
            if (!isCurrent(box)) {continue}
            if (status === "rejected") {
                if (Errors.isAbort(error) || Errors.isNotAllowed(error)) {return}
                console.warn(`File browse failed: ${error}`)
                RuntimeNotifier.notify({message: "File access error.", icon: "Warning"})
                return
            }
            if (files.length === 0) {return}
            const readResult = await Promises.tryCatch(files[0].arrayBuffer())
            if (!isCurrent(box)) {continue}
            if (readResult.status === "rejected") {
                await RuntimeNotifier.info({
                    headline: "File Read Error",
                    message: `'${files[0].name}' could not be read. The file may be on an inaccessible location.`
                })
                continue
            }
            const importResult = await Promises.tryCatch(this.importFile({
                uuid, name: files[0].name, arrayBuffer: readResult.value, progressHandler: Progress.Empty
            }))
            if (importResult.status === "rejected") {
                if (Errors.isAbort(importResult.error)) {continue}
                if (!isCurrent(box)) {
                    console.warn("Asset import failed after the project changed", importResult.error)
                    continue
                }
                await RuntimeNotifier.info({
                    headline: `${this.nameSingular} Import Failed`,
                    message: `'${files[0].name}' could not be imported: ${String(importResult.error)}`
                })
                continue
            }
            manager.invalidate(uuid)
            if (isCurrent(box)) {
                RuntimeNotifier.notify({message: `${importResult.value.name} has been replaced`, icon: "Checkbox"})
            }
        }
    }

    protected async browseFiles(multiple: boolean, filePickerSettings: FilePickerOptions): Promise<ReadonlyArray<T>> {
        const {error, status, value: files} =
            await Promises.tryCatch(Files.open({...filePickerSettings, multiple}))
        if (status === "rejected") {
            if (Errors.isAbort(error) || Errors.isNotAllowed(error)) {return []}
            console.warn(`File browse failed: ${error}`)
            RuntimeNotifier.notify({message: "File access error.", icon: "Warning"})
            return []
        }
        return this.importFiles(files)
    }

    async importFiles(dropped: ReadonlyArray<File>): Promise<ReadonlyArray<T>> {
        return (await this.importGroups([dropped])).flat()
    }

    async estimateImport(files: ReadonlyArray<File>): Promise<AssetService.ImportEstimate> {
        const accepted = files.filter(file => this.acceptsFile(file))
        const total = {bytes: 0, exact: true}
        for (const file of accepted) {
            const {status, value, error} = await Promises.tryCatch(this.estimateFile(file))
            if (status === "rejected") {console.warn(`Could not estimate '${file.name}', using its file size`, error)}
            const {bytes, exact} = status === "resolved" ? value : {bytes: file.size, exact: false}
            total.bytes += bytes
            total.exact &&= exact
        }
        return {count: accepted.length, ...total}
    }

    protected async estimateFile(file: File): Promise<AssetService.SizeEstimate> {
        return {bytes: file.size, exact: true}
    }

    async importGroups(groups: ReadonlyArray<ReadonlyArray<File>>): Promise<ReadonlyArray<ReadonlyArray<T>>> {
        const files = groups.flatMap((group, groupIndex) => group
            .filter(file => this.acceptsFile(file))
            .map(file => ({file, groupIndex})))
        if (files.length === 0) {return groups.map(() => Arrays.empty())}
        const progress = new DefaultObservableValue(0.0)
        const dialog = RuntimeNotifier.progress({
            headline: `Importing ${files.length === 1 ? this.nameSingular : this.namePlural}...`, progress
        })
        const progressHandler = Progress.split(value => progress.setValue(value), files.length)
        const rejected: Array<string> = []
        const imported: ReadonlyArray<Array<T>> = groups.map(() => [])
        for (const [index, {file, groupIndex}] of files.entries()) {
            const readResult = await Promises.tryCatch(file.arrayBuffer())
            if (readResult.status === "rejected") {
                rejected.push(`'${file.name}' could not be read`)
                continue
            }
            const {status, value, error} = await Promises.tryCatch(this.importFile({
                name: file.name,
                arrayBuffer: readResult.value,
                progressHandler: progressHandler[index]
            }))
            if (status === "resolved") {
                imported[groupIndex].push(value)
            } else if (!Errors.isAbort(error)) {
                rejected.push(String(error))
            }
        }
        dialog.terminate()
        if (rejected.length > 0) {
            await RuntimeNotifier.info({
                headline: `${this.nameSingular} Import Issues`,
                message: `${rejected.join(", ")} could not be imported.`
            })
        }
        return imported
    }

    protected abstract collectAllFiles(): Promise<ReadonlyArray<T>>
}
