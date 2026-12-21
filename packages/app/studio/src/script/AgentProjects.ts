import {isDefined, Option, UUID} from "@opendaw/lib-std"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {AgentMedia} from "./AgentMedia"
import {AgentBinding} from "./AgentBinding"
import {Project, ProjectEditorState, ProjectMeta, ProjectMigration, ProjectProfile} from "@opendaw/studio-core"
import type {StudioService} from "@/service/StudioService"
import {AgentLibrary} from "./AgentLibrary"
import {AgentLibraryProtocol as Protocol} from "./AgentLibraryProtocol"

export class AgentProjects {
    readonly #service: StudioService
    #loaded: Option<{profile: ProjectProfile, id: string, revision: string, content: number}> = Option.None

    constructor(service: StudioService) {
        this.#service = service
    }

    async resume(): Promise<void> {
        const profiles = this.#service.projectProfileService
        const current = profiles.getValue()
        if (current.isEmpty() || this.#loaded.nonEmpty()) {return}
        const profile = current.unwrap("recovered agent profile")
        const saved = AgentBinding.read(sessionStorage, UUID.toString(profile.uuid))
        if (saved.isEmpty()) {return}
        const {id, revision, baseline} = saved.unwrap("recovered binding")
        const content = profile.contentRevision
        const clean = revision !== "" && baseline === await this.#digest(ProjectEditorState.encodeProject(profile.project.boxGraph))
        if (profiles.getValue().contains(profile)) {
            this.#loaded = Option.wrap({profile, id, revision, content: clean ? content : -1})
        }
    }

    context() {
        return this.#loaded.flatMap(({profile, id, revision, content}) =>
            this.#service.projectProfileService.getValue().contains(profile)
                ? Option.wrap({id, revision, draft: revision === "", changed: content !== profile.contentRevision})
                : Option.None).unwrapOrNull()
    }

    async #digest(bytes: Uint8Array): Promise<string> {
        return AgentLibrary.encode(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice())))
    }

    async open(name: string, id?: string): Promise<string> {
        const profiles = this.#service.projectProfileService
        const previous = profiles.getValue()
        const safe = () => previous.match({
            none: () => profiles.getValue().isEmpty(),
            some: profile => profiles.getValue().contains(profile) && !profile.project.isRecording()
                && !profile.project.boxGraph.inTransaction() && (!profile.hasUnsavedChanges()
                    || this.#loaded.mapOr(last => last.profile === profile && last.content === profile.contentRevision, false))
        })
        if (!safe()) {throw Error("Finish the current edits before opening another project.")}
        const entry = Protocol.entry.parse(await AgentLibrary.request({type: "open", name, id}))
        const skeleton = ProjectEditorState.decodeProject(AgentLibrary.decode(entry.current.graph).buffer,
            Option.None, entry.current.meta.modified)
        if (isDefined(entry.current.media)) {
            await AgentMedia.restore(skeleton, entry.current.media, AgentLibrary.background())
        }
        await ProjectMigration.migrate(this.#service, skeleton)
        const baseline = await this.#digest(ProjectEditorState.encodeProject(skeleton.boxGraph))
        if (!safe()) {throw Error("The current project changed while opening.")}
        const project = Project.fromSkeleton(this.#service, skeleton)
        const profile = new ProjectProfile(UUID.generate(), project, entry.current.meta, Option.None)
        profiles.setValue(Option.wrap(profile))
        this.#loaded = Option.wrap({profile, id: entry.id, revision: entry.revision, content: profile.contentRevision})
        AgentBinding.write(sessionStorage, {profile: UUID.toString(profile.uuid), id: entry.id, revision: entry.revision, baseline})
        return JSON.stringify({name, id: entry.id, revision: entry.revision, missing: entry.current.media?.missing})
    }

    create(name: string): string {
        const profiles = this.#service.projectProfileService
        if (profiles.getValue().nonEmpty()) {throw Error("Start from the empty dashboard.")}
        if (name.trim().length === 0) {throw Error("Expected a project name.")}
        const skeleton = ProjectSkeleton.empty({createOutputMaximizer: true, createDefaultUser: true})
        const project = Project.fromSkeleton(this.#service, skeleton)
        const profile = new ProjectProfile(UUID.generate(), project, ProjectMeta.init(name), Option.None)
        const id = crypto.randomUUID()
        profiles.setValue(Option.wrap(profile))
        this.#loaded = Option.wrap({profile, id, revision: "", content: profile.contentRevision})
        AgentBinding.write(sessionStorage, {profile: UUID.toString(profile.uuid), id, revision: "", baseline: ""})
        return JSON.stringify({id, name, saved: false})
    }

    close(id: string, discardDraft: boolean): string {
        const loaded = this.#loaded.unwrap("No agent project open")
        const {profile, revision} = loaded
        const profiles = this.#service.projectProfileService
        if (loaded.id !== id || !profiles.getValue().contains(profile)) {throw Error("Wrong project.")}
        if (profile.project.isRecording() || profile.project.boxGraph.inTransaction()) {throw Error("Project is busy.")}
        if (revision === "" ? !discardDraft : profile.contentRevision !== loaded.content) {
            throw Error("Save edits first. Only an unpublished agent draft can be discarded.")
        }
        profiles.setValue(Option.None)
        this.#loaded = Option.None
        AgentBinding.clear(sessionStorage)
        return JSON.stringify({closed: id})
    }

    async save(id: string, library?: string): Promise<string> {
        const loaded = this.#loaded.unwrap("Open a saved project with open_project first")
        const {profile, revision} = loaded
        if (id !== loaded.id || !this.#service.projectProfileService.getValue().contains(profile)) {
            throw Error("Wrong project. Check the ID returned by open_project.")
        }
        if (profile.project.isRecording() || profile.project.boxGraph.inTransaction()) {throw Error("Project is busy.")}
        profile.updateModifyDate()
        const content = profile.contentRevision
        const bytes = ProjectEditorState.encodeProject(profile.project.boxGraph)
        const graph = AgentLibrary.encode(bytes)
        const baseline = await this.#digest(bytes)
        const media = await AgentMedia.capture(ProjectSkeleton.decode(bytes.slice().buffer))
        if (content !== profile.contentRevision || !this.#service.projectProfileService.getValue().contains(profile)) {
            throw Error("Project changed while collecting media.")
        }
        const data = {meta: Protocol.meta.parse(profile.meta), graph, media}
        if (revision === "" && !isDefined(library)) {throw Error("Select a library ID from library_status.")}
        if (revision !== "" && isDefined(library)) {throw Error("Existing projects keep their original library.")}
        const entry = Protocol.entry.parse(await AgentLibrary.request(isDefined(library)
            ? {type: "create", id, library, data}
            : {type: "save", id, revision, data}))
        if (entry.current.graph !== graph) {throw Error("Project readback did not match.")}
        this.#loaded = Option.wrap({profile, id, revision: entry.revision, content})
        AgentBinding.write(sessionStorage, {profile: UUID.toString(profile.uuid), id, revision: entry.revision, baseline})
        return JSON.stringify({id, revision: entry.revision, pendingBrowserSync: true})
    }
}
