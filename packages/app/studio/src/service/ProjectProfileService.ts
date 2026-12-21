import {
    DefaultObservableValue,
    EmptyProcedure,
    Errors,
    MutableObservableOption,
    ObservableValue,
    Observer,
    Option,
    Procedure,
    Provider,
    RuntimeNotifier,
    RuntimeSignal,
    Terminable,
    tryCatch,
    UUID
} from "@opendaw/lib-std"
import {ProjectDialogs} from "@/project/ProjectDialogs"
import {Dialogs} from "@/ui/components/dialogs"
import {Promises} from "@opendaw/lib-runtime"
import {Files} from "@opendaw/lib-dom"
import {
    FilePickerAcceptTypes,
    Project,
    ProjectBundle,
    ProjectEditorState,
    ProjectEnv,
    ProjectMeta,
    ProjectMigration,
    ProjectProfile,
    ProjectSignals,
    ProjectStorage,
    SampleService,
    SoundfontService,
    TemplateStorage
} from "@opendaw/studio-core"
import {ProjectSkeleton, SampleLoaderManager, SoundfontLoaderManager} from "@opendaw/studio-adapters"
import {BoxGraph} from "@opendaw/lib-box"
import {BoxIO} from "@opendaw/studio-boxes"
import {WclapMissing} from "@/service/WclapMissing"
import {DevReload} from "@/service/DevReload"

export class ProjectProfileService {
    readonly #profile: MutableObservableOption<ProjectProfile>
    readonly #pendingSaves = new DefaultObservableValue(0)
    readonly #assetPreparation = new WeakMap<ProjectProfile, Promise<void>>()

    readonly #env: ProjectEnv
    readonly #sampleService: SampleService
    readonly #sampleManager: SampleLoaderManager
    readonly #soundfontService: SoundfontService
    readonly #soundfontManager: SoundfontLoaderManager

    constructor({env, sampleService, sampleManager, soundfontService, soundfontManager}: {
        env: ProjectEnv,
        sampleService: SampleService,
        sampleManager: SampleLoaderManager,
        soundfontService: SoundfontService,
        soundfontManager: SoundfontLoaderManager
    }) {
        this.#env = env
        this.#sampleService = sampleService
        this.#sampleManager = sampleManager
        this.#soundfontService = soundfontService
        this.#soundfontManager = soundfontManager
        this.#profile = new MutableObservableOption<ProjectProfile>()
    }

    getValue(): Option<ProjectProfile> {return this.#profile}
    get pendingSaves(): ObservableValue<number> {return this.#pendingSaves}
    setValue(value: Option<ProjectProfile>): void {this.#profile.wrapOption(value)}
    subscribe(observer: Observer<Option<ProjectProfile>>): Terminable {
        return this.#profile.subscribe(observer)
    }
    catchupAndSubscribe(observer: Observer<Option<ProjectProfile>>): Terminable {
        observer(this.#profile)
        return this.#profile.subscribe(observer)
    }

    async publishSaved(profile: ProjectProfile): Promise<void> {
        if (!import.meta.env.DEV && !import.meta.env.BASE_URL.startsWith("/__jackdaw/")) {return}
        const result = await Promises.tryCatch(import("@/script/AgentLibrary")
            .then(({AgentLibrary}) => AgentLibrary.publish(profile.uuid)))
        if (result.status === "rejected") {
            console.warn("Local project sync failed", result.error)
            RuntimeNotifier.notify({message: "Saved locally. Agent copy could not sync.", icon: "Warning"})
        }
    }

    async save(): Promise<boolean> {
        return this.#profile.mapOr(async profile => {
            if (!profile.saved()) {return this.#saveAs(profile)}
            const {status, error} = await this.#trackSave(() => profile.save())
            if (status === "rejected") {
                console.warn(error)
                RuntimeNotifier.notify({
                    message: error instanceof Errors.Warning ? error.message
                        : "Could not save project (storage temporarily unavailable). Please try again.",
                    icon: "Warning"
                })
                return false
            }
            if (!this.#profile.contains(profile)) {return false}
            this.#discardSavedDraft(profile)
            await this.publishSaved(profile)
            RuntimeNotifier.notify({message: "Save successful", icon: "Checkbox"})
            return true
        }, () => Promise.resolve(true))
    }

    async approveLosingChanges(): Promise<boolean> {
        return this.#profile.mapOr(async profile => {
            if (profile.hasUnsavedChanges() && !await RuntimeNotifier.approve({
                headline: "Closing Project?",
                message: "You will lose all progress!"
            })) {return false}
            await profile.cacheEditorState().catch(console.warn)
            return true
        }, Promise.resolve(true))
    }

    async saveAs(): Promise<void> {
        if (this.#profile.nonEmpty()) {await this.#saveAs(this.#profile.unwrap())}
    }

    async #saveAs(profile: ProjectProfile): Promise<boolean> {
        const dialog = await Promises.tryCatch(ProjectDialogs.showSaveDialog({
            headline: "Save Project",
            meta: profile.meta
        }))
        if (dialog.status === "rejected") {
            if (!Errors.isAbort(dialog.error)) {console.warn(dialog.error)}
            return false
        }
        if (!this.#profile.contains(profile)) {return false}
        const {status, value: optProfile, error} = await this.#trackSave(() => profile.saveAs(dialog.value))
        if (status === "rejected") {
            console.warn(error)
            RuntimeNotifier.notify({
                message: "Could not save project (storage temporarily unavailable). Please try again.",
                icon: "Warning"
            })
            return false
        }
        if (!this.#profile.contains(profile)) {return false}
        if (optProfile.nonEmpty()) {
            this.#profile.wrap(optProfile.unwrap())
        } else {
            this.#discardSavedDraft(profile)
        }
        await this.publishSaved(optProfile.unwrapOrElse(profile))
        RuntimeNotifier.notify({message: "Save successful", icon: "Checkbox"})
        return true
    }

    async #trackSave<T>(save: Provider<Promise<T>>) {
        this.#pendingSaves.setValue(this.#pendingSaves.getValue() + 1)
        return Promises.tryCatch(Promise.resolve().then(save))
            .finally(() => this.#pendingSaves.setValue(this.#pendingSaves.getValue() - 1))
    }

    #discardSavedDraft(profile: ProjectProfile): void {
        if (import.meta.env.DEV && !profile.hasUnsavedChanges()) {DevReload.discardDraft().catch(console.warn)}
    }

    async saveAsTemplate(): Promise<void> {
        return this.#profile.ifSome(async profile => {
            const {status, value: name} = await Promises.tryCatch(
                ProjectDialogs.showTemplateNameDialog(profile.meta.name))
            if (status === "rejected") {return}
            const {status: saveStatus, error} = await Promises.tryCatch(TemplateStorage.saveAsTemplate(profile, name))
            if (saveStatus === "rejected") {
                console.warn(error)
                RuntimeNotifier.notify({message: "Could not save template.", icon: "Warning"})
                return
            }
            RuntimeSignal.dispatch(ProjectSignals.StorageUpdated)
        })
    }

    async openTemplate(uuid: UUID.Bytes, meta: ProjectMeta) {
        if (!await this.approveLosingChanges()) {return}
        const {status, value: project, error} = await Promises.tryCatch(
            TemplateStorage.loadTemplate(uuid)
                .then(buffer => Project.loadAnyVersion(this.#env, buffer))
                .then(template => template.copyWithNewIdentities()))
        if (status === "rejected") {
            console.warn(error)
            RuntimeNotifier.notify({message: "Could not open template.", icon: "Warning"})
            return
        }
        const pendingCover = TemplateStorage.loadCover(uuid)
        await this.#prepareAssets(project.boxGraph)
        const cover = await pendingCover
        this.#setProfile(UUID.generate(), project, ProjectMeta.copy(meta), cover)
    }

    async load(uuid: UUID.Bytes, meta: ProjectMeta, afterWorkspacePaint?: Promise<void>) {
        if (!await this.approveLosingChanges()) {return}
        const start = performance.now()
        const trace = (stage: string) =>
            console.debug(`[ProjectLoad] ${stage} (${(performance.now() - start).toFixed(0)}ms)`)
        trace(`start '${meta.name}'`)
        const pendingCover = ProjectStorage.loadCover(uuid)
        const {status, value: loaded, error} = await Promises.tryCatch(ProjectStorage.loadProject(uuid)
            .then(async buffer => {
                trace(`read ${buffer.byteLength} bytes`)
                const decoded = await ProjectStorage.loadLocalSkeleton(uuid, buffer, meta.modified)
                trace("decoded")
                await ProjectMigration.migrate(this.#env, decoded)
                trace("migrated")
                return {skeleton: decoded, buffer}
            }))
        if (status === "rejected") {
            console.warn(error)
            RuntimeNotifier.notify({message: "Could not load project.", icon: "Warning"})
            return
        }
        const {skeleton, buffer} = loaded
        await WclapMissing.prepare(skeleton.boxGraph)()
        trace("plugins checked")
        const cover = await pendingCover
        trace("cover loaded")
        const constructed = tryCatch(() => Project.fromSkeleton(this.#env, skeleton))
        if (constructed.status === "failure") {
            console.warn(constructed.error)
            RuntimeNotifier.notify({message: "Could not load project.", icon: "Warning"})
            return
        }
        trace("project constructed")
        const profile = this.#createProfile(uuid, constructed.value, meta, cover, true)
        await profile.restoreEditHistory(new Uint8Array(buffer))
        const isCurrent = () => this.#profile.contains(profile)
        const painted = afterWorkspacePaint ?? new Promise<void>(resolve => {
            const fallback = window.setTimeout(resolve, 250)
            requestAnimationFrame(() => requestAnimationFrame(() => {
                clearTimeout(fallback)
                resolve()
            }))
        })
        const preparation = painted.then(async () => {
            if (isCurrent()) {await this.#prepareMedia(skeleton.boxGraph, trace, isCurrent)}
        }).catch(error => {
            console.warn("Could not check project media", error)
            if (isCurrent()) {
                RuntimeNotifier.notify({message: "Could not check project media.", icon: "Warning"})
            }
        })
        this.#assetPreparation.set(profile, preparation)
        this.#profile.wrap(profile)
        trace("profile installed")
    }

    whenAssetsPrepared(profile: ProjectProfile): Promise<void> {
        return this.#assetPreparation.get(profile) ?? Promise.resolve()
    }

    async #prepareAssets(boxGraph: BoxGraph, trace: Procedure<string> = EmptyProcedure): Promise<void> {
        const resolvePlugins = WclapMissing.prepare(boxGraph)
        await this.#prepareMedia(boxGraph, trace)
        await resolvePlugins()
        trace("plugins checked")
    }

    async #prepareMedia(boxGraph: BoxGraph, trace: Procedure<string>,
                        isCurrent: Provider<boolean> = () => true): Promise<void> {
        const samples = this.#sampleService.prepareMissingFiles(boxGraph, this.#sampleManager, isCurrent)
            .then(resolve => {trace("sample scan complete"); return resolve})
        const soundfonts = this.#soundfontService.prepareMissingFiles(boxGraph, this.#soundfontManager, isCurrent)
            .then(resolve => {trace("soundfont scan complete"); return resolve})
        const [resolveSamples, resolveSoundfonts] = await Promise.all([samples, soundfonts])
        await resolveSamples()
        trace("samples checked")
        await resolveSoundfonts()
        trace("soundfonts checked")
    }

    async exportBundle() {
        return this.#profile.ifSome(async profile => {
            const progressValue = new DefaultObservableValue(0.0)
            const processDialog = RuntimeNotifier.progress({headline: "Bundling Project...", progress: progressValue})
            const {status, value: arrayBuffer, error} = await Promises.tryCatch(
                ProjectBundle.encode(profile, progress => progressValue.setValue(progress)))
            processDialog.terminate()
            if (status === "rejected") {
                console.warn(error)
                RuntimeNotifier.notify({message: "Export failed.", icon: "Warning"})
                return
            }
            const {status: approveStatus, value: approved} = await Promises.tryCatch(Dialogs.approve({
                headline: "Save Project Bundle",
                message: "",
                approveText: "Save"
            }))
            if (approveStatus === "rejected" || !approved) {return}
            const {status: saveStatus, error: saveError} = await Promises.tryCatch(Files.save(arrayBuffer, {
                suggestedName: `${profile.meta.name}.odb`,
                types: [FilePickerAcceptTypes.ProjectBundleFileType],
                startIn: "desktop"
            }))
            if (saveStatus === "rejected" && !Errors.isAbort(saveError)) {
                console.warn(saveError)
                RuntimeNotifier.notify({message: "Could not export project.", icon: "Warning"})
            }
        })
    }

    async importBundle() {
        if (!await this.approveLosingChanges()) {return}
        try {
            const [file] = await Files.open({types: [FilePickerAcceptTypes.ProjectBundleFileType]})
            const arrayBuffer = await file.arrayBuffer()
            const exclude = this.#profile.map(({uuid}) => uuid).unwrapOrUndefined()
            const profile = await ProjectBundle.decode(this.#env, arrayBuffer, exclude)
            this.#profile.wrap(profile)
        } catch (error) {
            if (!Errors.isAbort(error)) {
                console.warn(error)
                RuntimeNotifier.notify({message: "Could not load project.", icon: "Warning"})
            }
        }
    }

    async saveFile() {
        this.#profile.ifSome(async profile => {
            const arrayBuffer = ProjectEditorState.encodeProject(profile.project.boxGraph).slice().buffer
            try {
                const fileName = await Files.save(arrayBuffer, {
                    suggestedName: "project.od",
                    types: [FilePickerAcceptTypes.ProjectFileType]
                })
                RuntimeNotifier.notify({message: `Project '${fileName}' saved successfully!`, icon: "Checkbox"})
            } catch (error) {
                if (!Errors.isAbort(error)) {
                    console.warn(error)
                    RuntimeNotifier.notify({message: "Could not save project.", icon: "Warning"})
                }
            }
        })
    }

    async loadFile() {
        if (!await this.approveLosingChanges()) {return}
        try {
            const [file] = await Files.open({
                types: [
                    FilePickerAcceptTypes.ProjectFileType, FilePickerAcceptTypes.JsonFileType
                ]
            })
            if (file.name.endsWith(".json")) {
                console.debug("importing json file")
                const jsonString = await file.text()
                const json = JSON.parse(jsonString)
                console.debug("parsed json", json)
                const boxGraph = new BoxGraph<BoxIO.TypeMap>(Option.wrap(BoxIO.create))
                boxGraph.fromJSON(json, false)
                boxGraph.debugBoxes()
                const mandatoryBoxes = ProjectSkeleton.findMandatoryBoxes(boxGraph)
                const skeleton: ProjectSkeleton = {boxGraph, mandatoryBoxes}
                await ProjectMigration.migrate(this.#env, skeleton)
                boxGraph.verifyPointers()
                const project = Project.fromSkeleton(this.#env, skeleton, false)
                this.setProject(project, file.name)
            } else {
                const project = await Project.loadAnyVersion(this.#env, await file.arrayBuffer())
                this.#setProfile(UUID.generate(), project, ProjectMeta.init(file.name), Option.None)
            }
        } catch (error) {
            if (!Errors.isAbort(error)) {
                console.warn(error)
                RuntimeNotifier.notify({message: "Could not load JSON.", icon: "Warning"})
            }
        }
    }

    setProject(project: Project, name: string): void {
        this.#setProfile(UUID.generate(), project, ProjectMeta.init(name), Option.None)
    }

    #setProfile(...args: ConstructorParameters<typeof ProjectProfile>): void {
        this.#profile.wrap(this.#createProfile(...args))
    }

    #createProfile(...args: ConstructorParameters<typeof ProjectProfile>): ProjectProfile {
        return new ProjectProfile(...args)
    }
}
