import {Option, UUID} from "@opendaw/lib-std"
import {Project, ProjectEditorState, ProjectMigration, ProjectProfile} from "@opendaw/studio-core"
import type {StudioService} from "@/service/StudioService"
import {AgentLibrary} from "./AgentLibrary"
import {AgentLibraryProtocol as Protocol} from "./AgentLibraryProtocol"

export class AgentProjects {
    readonly #service: StudioService
    #loaded: Option<{profile: ProjectProfile, id: string, revision: string, content: number}> = Option.None

    constructor(service: StudioService) {
        this.#service = service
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
        await ProjectMigration.migrate(this.#service, skeleton)
        if (!safe()) {throw Error("The current project changed while opening.")}
        const project = Project.fromSkeleton(this.#service, skeleton)
        const profile = new ProjectProfile(UUID.generate(), project, entry.current.meta, Option.None)
        profiles.setValue(Option.wrap(profile))
        this.#loaded = Option.wrap({profile, id: entry.id, revision: entry.revision, content: profile.contentRevision})
        return JSON.stringify({name, id: entry.id, revision: entry.revision})
    }

    async save(id: string): Promise<string> {
        const loaded = this.#loaded.unwrap("Open a saved project with open_project first")
        const {profile, revision} = loaded
        if (id !== loaded.id || !this.#service.projectProfileService.getValue().contains(profile)) {
            throw Error("Wrong project. Check the ID returned by open_project.")
        }
        if (profile.project.isRecording() || profile.project.boxGraph.inTransaction()) {throw Error("Project is busy.")}
        profile.updateModifyDate()
        const content = profile.contentRevision
        const graph = AgentLibrary.encode(ProjectEditorState.encodeProject(profile.project.boxGraph))
        const entry = Protocol.entry.parse(await AgentLibrary.request({
            type: "save", id, revision, data: {meta: Protocol.meta.parse(profile.meta), graph}
        }))
        if (entry.current.graph !== graph) {throw Error("Project readback did not match.")}
        this.#loaded = Option.wrap({profile, id, revision: entry.revision, content})
        return JSON.stringify({id, revision: entry.revision, pendingBrowserSync: true})
    }
}
