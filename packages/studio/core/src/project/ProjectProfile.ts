import {
    asInstanceOf,
    Arrays,
    ByteArrayInput,
    ByteArrayOutput,
    Errors,
    EmptyExec,
    isDefined,
    isNull,
    Notifier,
    Observer,
    Option,
    Provider,
    Subscription,
    tryCatch,
    UUID
} from "@opendaw/lib-std"
import type {OpfsProtocol} from "@opendaw/lib-fusion"
import {BoxEditing, Update} from "@opendaw/lib-box"
import {ProjectEditHistory} from "./ProjectEditHistory"
import {ProjectMetaBox} from "@opendaw/studio-boxes"
import {ProjectMeta} from "./ProjectMeta"
import {Project} from "./Project"
import {Workers} from "../Workers"
import {OpfsQuota} from "../OpfsQuota"
import {ProjectPaths} from "./ProjectPaths"
import {ProjectContentChanges} from "./ProjectContentChanges"
import {ProjectEditorState} from "./ProjectEditorState"
import {ProjectStorage} from "./ProjectStorage"

export class ProjectProfile {
    readonly #uuid: UUID.Bytes
    readonly #project: Project
    readonly #meta: ProjectMeta

    #cover: Option<ArrayBuffer>

    readonly #metaUpdated: Notifier<ProjectMeta>
    readonly #coverUpdated: Notifier<Option<ArrayBuffer>>
    readonly #coverIdUpdated: Notifier<string>
    readonly #metaBox: ProjectMetaBox
    readonly #content: ProjectContentChanges

    #saved: boolean
    #lastSavedModified: string
    #restoredDraft: boolean
    #hasUnsavedDraft: boolean
    #revision = 0
    #savedCover: Option<ArrayBuffer>
    #savedCoverId: string
    #savedRadioToken: ProjectMeta["radioToken"]
    #historyRevision = 0
    #savedHistoryRevision = 0
    #editorRevision = 0
    #savedEditorRevision = 0
    #lastEditTime = performance.now()
    #saveQueue: Promise<unknown> = Promise.resolve()
    #applyingLocal: boolean = false

    constructor(uuid: UUID.Bytes,
                project: Project,
                meta: ProjectMeta,
                cover: Option<ArrayBuffer>,
                hasBeenSaved: boolean = false,
                draftSavedModified: Option<string> = Option.None,
                hasUnsavedDraft: boolean = draftSavedModified.nonEmpty()) {
        this.#uuid = uuid
        this.#project = project
        this.#meta = meta
        this.#cover = cover
        this.#savedCover = cover
        this.#saved = hasBeenSaved
        this.#lastSavedModified = draftSavedModified.unwrapOrElse(meta.modified)
        this.#restoredDraft = draftSavedModified.nonEmpty()
        this.#hasUnsavedDraft = hasUnsavedDraft
        this.#savedRadioToken = meta.radioToken
        this.#metaUpdated = new Notifier<ProjectMeta>()
        this.#coverUpdated = new Notifier<Option<ArrayBuffer>>()
        this.#coverIdUpdated = new Notifier<string>()
        const existing = project.rootBox.projectMeta.targetVertex
        if (existing.nonEmpty()) {
            this.#metaBox = asInstanceOf(existing.unwrap(), ProjectMetaBox)
            this.#readMeta()
        } else {
            this.#metaBox = this.#createMetaBox()
        }
        this.#savedCoverId = this.coverId
        this.#content = new ProjectContentChanges(project.boxGraph)
        project.own(project.editing.subscribe(() => this.#historyRevision++))
        project.own(project.boxGraph.subscribeToAllUpdates({onUpdate: update => {
            if (!this.#content.record(update) && !this.#applyingLocal) {this.#editorRevision++}
            this.#onBoxUpdate(update)
        }}))
        project.own(project.boxGraph.subscribeTransaction({
            onBeginTransaction: EmptyExec,
            onEndTransaction: rolledBack => {
                if (this.#content.finish(rolledBack)) {this.#recordEdit()}
            }
        }))
    }

    get uuid(): UUID.Bytes {return this.#uuid}
    get project(): Project {return this.#project}
    get meta(): ProjectMeta {return this.#meta}
    get cover(): Option<ArrayBuffer> {return this.#cover}
    get coverId(): string {return this.#metaBox.coverId.getValue()}
    get lastSavedModified(): string {return this.#lastSavedModified}
    get contentRevision(): number {return this.#revision}
    get editorRevision(): number {return this.#editorRevision}

    hasUncachedEditorState(): boolean {return this.#saved && this.#editorRevision !== this.#savedEditorRevision}

    async restoreEditHistory(graph: Uint8Array, folder = ProjectPaths.projectFolder(this.#uuid)): Promise<void> {
        await ProjectEditHistory.restore(folder, graph, this.project.editing, !this.hasUnsavedChanges())
            .catch(ProjectEditHistory.warn)
        this.#savedHistoryRevision = this.#historyRevision
    }

    #canCacheHistory(): boolean {
        return this.#saved && this.#historyRevision !== this.#savedHistoryRevision && !this.hasUnsavedChanges()
    }

    cacheEditorState(): Promise<void> {
        if (!this.#canCacheEditorState()) {return Promise.resolve()}
        return this.#queueSave(async () => {
            if (!this.#canCacheEditorState()) {return}
            if (!await Workers.Opfs.exists(ProjectPaths.projectMeta(this.#uuid))) {
                this.#savedEditorRevision = this.#editorRevision
                return
            }
            const bytes = await Workers.Opfs.read(ProjectPaths.projectMeta(this.#uuid))
            const diskMeta = ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(bytes)))
            if (diskMeta.modified !== this.#lastSavedModified) {
                this.#savedEditorRevision = this.#editorRevision
                return
            }
            if (!this.#canCacheEditorState()) {return}
            if (this.#canCacheHistory()) {
                const graph = await Workers.Opfs.read(ProjectPaths.projectFile(this.#uuid))
                if (this.#canCacheHistory() && !this.#project.boxGraph.inTransaction()) {
                    await this.#writeHistory(graph, ProjectEditHistory.capture(this.project.editing), this.#historyRevision)
                }
            }
            if (this.hasUncachedEditorState()) {await this.#writeEditorState()}
        })
    }

    async #writeEditorState(): Promise<void> {
        const revision = this.#editorRevision
        const bytes = ProjectEditorState.encode(this.#project.boxGraph, this.#lastSavedModified,
            uuid => this.#content.hasSavedBox(uuid))
        await Workers.Opfs.write(ProjectPaths.projectEditor(this.#uuid), bytes)
        this.#savedEditorRevision = revision
    }

    #canCacheEditorState(): boolean {
        return (this.hasUncachedEditorState() || this.#canCacheHistory()) && !this.#project.boxGraph.inTransaction()
    }

    save(): Promise<void> {
        return this.#queueSave(async () => {
            if (this.#restoredDraft) {
                this.#verifyStoredVersion(await Workers.Opfs.read(ProjectPaths.projectMeta(this.#uuid)))
            }
            await this.#save()
        })
    }

    autosave(isActive: Provider<boolean>): Promise<boolean> {
        const ready = () => isActive() && this.saved() && this.hasUnsavedChanges() && !this.#project.isRecording()
            && !this.#project.engine.isPlaying.getValue() && !this.#project.boxGraph.inTransaction()
            && performance.now() - this.#lastEditTime >= 5_000
        if (!ready()) {return Promise.resolve(false)}
        return this.#queueSave(async () => {
            if (!ready()) {return false}
            const storedVersion = await Workers.Opfs.read(ProjectPaths.projectMeta(this.#uuid))
            if (!ready()) {return false}
            this.#verifyStoredVersion(storedVersion)
            await this.#save()
            return true
        })
    }

    #verifyStoredVersion(bytes: Uint8Array): void {
        const diskMeta = ProjectMeta.fromJSON(JSON.parse(new TextDecoder().decode(bytes)))
        if (diskMeta.modified !== this.#lastSavedModified) {
            throw new Errors.Warning("Project was saved in another tab. Use Save As to keep your edits.")
        }
    }

    #queueSave<R>(operation: Provider<Promise<R>>): Promise<R> {
        const write = (): Promise<R> => ProjectStorage.withWriteLock(this.#uuid, operation)
        const pending = this.#saveQueue.then(write, write)
        this.#saveQueue = pending
        return pending
    }

    #recordEdit(): void {
        this.#revision++
        this.#lastEditTime = performance.now()
    }

    async #writeHistory(graph: Uint8Array, history: Option<Uint8Array>, revision: number): Promise<void> {
        await ProjectEditHistory.write(ProjectPaths.projectFolder(this.#uuid), graph, history)
            .then(() => this.#savedHistoryRevision = revision).catch(ProjectEditHistory.warn)
    }

    async #writeSnapshot(): Promise<void> {
        const content = this.#content.snapshot()
        const cover = this.#cover
        const coverId = this.coverId
        const radioToken = this.meta.radioToken
        const modified = this.meta.modified
        const revision = this.#historyRevision
        const history = ProjectEditHistory.capture(this.project.editing)
        const graph = await ProjectProfile.#writeFiles(this)
        await this.#writeHistory(graph, history, revision)
        this.#content.markSaved(content)
        this.#lastSavedModified = modified
        this.#restoredDraft = false
        this.#hasUnsavedDraft = false
        this.#savedCover = cover
        this.#savedCoverId = coverId
        this.#savedRadioToken = radioToken
        this.#savedEditorRevision = -1
        if (!this.hasUnsavedChanges()) {this.#project.editing.markSaved()}
        await this.#writeEditorState().catch(console.warn)
    }

    async #save(): Promise<void> {
        this.updateModifyDate()
        this.#project.editing.mark()
        return this.#saved
            ? this.#writeSnapshot()
            : Promise.reject("Project has not been saved")
    }

    saveAs(meta: ProjectMeta): Promise<Option<ProjectProfile>> {
        const snapshot = ProjectMeta.copy(meta)
        return this.#queueSave(() => this.#saveAs(snapshot))
    }

    async #saveAs(meta: ProjectMeta): Promise<Option<ProjectProfile>> {
        Object.assign(this.meta, meta)
        this.updateModifyDate()
        this.#runLocal(() => this.#writeMetaFields(this.#metaBox))
        if (this.#saved) {
            // Copy project
            const uuid = UUID.generate()
            const project = this.project.copy()
            const meta = ProjectMeta.copy(this.meta)
            const profile = new ProjectProfile(uuid, project, meta, this.#cover, true)
            const editing = project.editing
            if (editing instanceof BoxEditing) {
                ProjectEditHistory.capture(this.project.editing).ifSome(bytes => editing.restoreHistory(bytes, true))
            }
            await profile.#writeSnapshot()
            return Option.wrap(profile)
        } else {
            this.#project.editing.mark()
            return this.#writeSnapshot().then(() => {
                this.#saved = true
                this.#metaUpdated.notify(this.meta)
                return Option.None
            })
        }
    }

    saved(): boolean {return this.#saved}

    draftBaseline(): Option<Uint8Array> {
        if (this.#hasUnsavedDraft) {return Option.None}
        const output = ByteArrayOutput.create()
        output.writeString(this.#savedCoverId)
        output.writeBoolean(isDefined(this.#savedRadioToken))
        if (isDefined(this.#savedRadioToken)) {output.writeString(this.#savedRadioToken)}
        const changedCover = !this.#sameCover(this.#cover, this.#savedCover)
        output.writeBoolean(changedCover)
        if (changedCover) {
            output.writeInt(this.#savedCover.mapOr(bytes => bytes.byteLength, -1))
            this.#savedCover.ifSome(bytes => output.writeBytes(new Int8Array(bytes)))
        }
        this.#content.writeBaseline(output)
        return Option.wrap(new Uint8Array(output.toArrayBuffer()))
    }

    restoreDraftBaseline(bytes: Uint8Array): void {
        const input = new ByteArrayInput(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        const coverId = input.readString()
        const token = input.readBoolean() ? input.readString() : undefined
        const readCover = (): Option<ArrayBuffer> => {
            const length = input.readInt()
            if (length === -1) {return Option.None}
            if (length < 0 || !input.available(length)) {throw new Error("Invalid draft cover length")}
            const cover = new ArrayBuffer(length)
            input.readBytes(new Int8Array(cover))
            return Option.wrap(cover)
        }
        const cover = input.readBoolean() ? readCover() : this.#cover
        this.#content.restoreBaseline(input)
        this.#savedCoverId = coverId
        this.#savedRadioToken = token
        this.#savedCover = cover
        this.#hasUnsavedDraft = false
    }

    hasUnsavedChanges(): boolean {
        return this.#content.hasChanges() || this.#hasUnsavedDraft || !this.#sameCover(this.#cover, this.#savedCover)
            || this.meta.radioToken !== this.#savedRadioToken
    }

    subscribeMetaData(observer: Observer<ProjectMeta>): Subscription {
        return this.#metaUpdated.subscribe(observer)
    }

    subscribeCover(observer: Observer<Option<ArrayBuffer>>): Subscription {
        return this.#coverUpdated.subscribe(observer)
    }

    /** Notifies whenever the shared cover-id changes (a peer set a different cover). */
    subscribeCoverId(observer: Observer<string>): Subscription {
        return this.#coverIdUpdated.subscribe(observer)
    }

    #sameCover(left: Option<ArrayBuffer>, right: Option<ArrayBuffer>): boolean {
        const first = left.unwrapOrNull()
        const second = right.unwrapOrNull()
        return first === second || !isNull(first) && !isNull(second)
            && Arrays.equals(new Uint8Array(first), new Uint8Array(second))
    }

    updateCover(cover: Option<ArrayBuffer>): void {
        if (this.#sameCover(cover, this.#cover)) {return}
        const restored = this.#sameCover(cover, this.#savedCover)
        this.#cover = restored ? this.#savedCover : cover
        const coverId = restored ? this.#savedCoverId : cover.isEmpty() ? "" : UUID.toString(UUID.generate())
        this.#runLocal(() => this.#metaBox.coverId.setValue(coverId))
        this.#coverUpdated.notify(this.#cover)
    }

    /** Stores cover bytes fetched over P2P for the current cover-id (does not change the shared id). */
    setFetchedCover(cover: ArrayBuffer): void {
        if (this.#sameCover(Option.wrap(cover), this.#cover)) {return}
        this.#cover = Option.wrap(cover)
        this.#recordEdit()
        this.#coverUpdated.notify(this.#cover)
    }

    updateMetaData<KEY extends keyof ProjectMeta>(key: KEY, value: ProjectMeta[KEY]): void {
        if (this.meta[key] === value) {return}
        this.meta[key] = value
        if (key === "radioToken") {this.#recordEdit()}
        else {this.#runLocal(() => this.#writeMetaField(this.#metaBox, key))}
        this.#metaUpdated.notify(this.meta)
    }

    updateModifyDate(): void {
        this.meta.modified = new Date().toISOString()
        this.#runLocal(() => this.#metaBox.modified.setValue(this.meta.modified))
    }

    copyForUpload(): ProjectProfile {
        const meta = ProjectMeta.copy(this.meta)
        delete meta.radioToken // we do not expose this
        return new ProjectProfile(this.uuid, this.project, meta, this.cover)
    }

    toString(): string {
        return `{uuid: ${UUID.toString(this.uuid)}, meta: ${JSON.stringify(this.meta)}}`
    }

    #createMetaBox(): ProjectMetaBox {
        const {rootBox, boxGraph} = this.#project
        return this.#runLocal(() => {
            const box = ProjectMetaBox.create(boxGraph, UUID.generate())
            rootBox.projectMeta.refer(box)
            this.#writeMetaFields(box)
            box.coverId.setValue(this.#cover.isEmpty() ? "" : UUID.toString(UUID.generate()))
            return box
        })
    }

    #runLocal<R>(procedure: Provider<R>): R {
        const {boxGraph} = this.#project
        this.#applyingLocal = true
        let result: R
        if (boxGraph.inTransaction()) {
            result = procedure()
        } else {
            boxGraph.beginTransaction()
            result = procedure()
            boxGraph.endTransaction()
        }
        this.#applyingLocal = false
        return result
    }

    #onBoxUpdate(update: Update): void {
        if (this.#applyingLocal) {return}
        if (update.type !== "primitive" && update.type !== "pointer") {return}
        if (!UUID.equals(update.address.uuid, this.#metaBox.address.uuid)) {return}
        const {fieldKeys} = update.address
        if (fieldKeys[fieldKeys.length - 1] === this.#metaBox.coverId.address.fieldKeys[0]) {
            this.#cover = Option.None
            this.#coverUpdated.notify(this.#cover)
            this.#coverIdUpdated.notify(this.#metaBox.coverId.getValue())
        } else {
            this.#readMeta()
            this.#metaUpdated.notify(this.#meta)
        }
    }

    #readMeta(): void {
        const box = this.#metaBox
        const meta = this.#meta
        meta.name = box.projectName.getValue()
        meta.artist = box.artist.getValue()
        meta.description = box.description.getValue()
        meta.tags = this.#parseTags(box.tagList.getValue())
        const notepad = box.notepad.getValue()
        meta.notepad = notepad.length === 0 ? undefined : notepad
        meta.created = box.created.getValue()
        meta.modified = box.modified.getValue()
    }

    #writeMetaFields(box: ProjectMetaBox): void {
        const meta = this.#meta
        box.projectName.setValue(meta.name ?? "")
        box.artist.setValue(meta.artist ?? "")
        box.description.setValue(meta.description ?? "")
        box.tagList.setValue(JSON.stringify(meta.tags ?? []))
        box.notepad.setValue(meta.notepad ?? "")
        box.created.setValue(meta.created ?? "")
        box.modified.setValue(meta.modified ?? "")
    }

    #writeMetaField<KEY extends keyof ProjectMeta>(box: ProjectMetaBox, key: KEY): void {
        const meta = this.#meta
        switch (key) {
            case "name": return box.projectName.setValue(meta.name ?? "")
            case "artist": return box.artist.setValue(meta.artist ?? "")
            case "description": return box.description.setValue(meta.description ?? "")
            case "tags": return box.tagList.setValue(JSON.stringify(meta.tags ?? []))
            case "notepad": return box.notepad.setValue(meta.notepad ?? "")
            case "created": return box.created.setValue(meta.created ?? "")
            case "modified": return box.modified.setValue(meta.modified ?? "")
        }
    }

    #parseTags(json: string): Array<string> {
        const {status, value} = tryCatch(() => JSON.parse(json))
        return status === "success" && Array.isArray(value)
            ? value.filter((tag): tag is string => typeof tag === "string")
            : []
    }

    static async #writeFiles({uuid, project, meta, cover}: ProjectProfile): Promise<Uint8Array> {
        const started = performance.now()
        const projectBytes = ProjectEditorState.encodeProject(project.boxGraph)
        const encoded = performance.now()
        const metaBytes = new TextEncoder().encode(JSON.stringify(meta))
        const entries: Array<OpfsProtocol.WriteEntry> = [{name: ProjectPaths.ProjectFile, bytes: projectBytes}]
        cover.ifSome(bytes => entries.push({name: ProjectPaths.ProjectCoverFile, bytes: new Uint8Array(bytes)}))
        entries.push({name: ProjectPaths.ProjectMetaFile, bytes: metaBytes})
        await OpfsQuota.retry(ProjectPaths.projectFile(uuid),
            () => Workers.Opfs.writeBatch(ProjectPaths.projectFolder(uuid), entries),
            () => Promise.resolve()).then(() =>
            console.debug(`[ProjectSave] encoded ${projectBytes.byteLength} bytes in ${(encoded - started).toFixed(1)}ms; ` +
                `storage completed in ${(performance.now() - encoded).toFixed(1)}ms`))
        return projectBytes
    }
}
