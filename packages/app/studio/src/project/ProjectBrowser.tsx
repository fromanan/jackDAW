import css from "./ProjectBrowser.sass?inline"
import {StudioService} from "@/service/StudioService"
import {
    DefaultObservableValue,
    Errors,
    isDefined,
    Lifecycle,
    Procedure,
    RuntimeNotifier,
    RuntimeSignal,
    StringComparator,
    TimeSpan,
    UUID
} from "@opendaw/lib-std"
import {Icon} from "@/ui/components/Icon"
import {IconSymbol} from "@opendaw/studio-enums"
import {Dialogs} from "@/ui/components/dialogs"
import {Await, createElement, DomElement, Frag, Group, JsxValue} from "@opendaw/lib-jsx"
import {Files, Html} from "@opendaw/lib-dom"
import {Promises} from "@opendaw/lib-runtime"
import {
    ContextMenu,
    FilePickerAcceptTypes,
    MenuItem,
    ProjectMeta,
    ProjectSignals,
    ProjectStorage
} from "@opendaw/studio-core"
import {SearchInput} from "@/ui/components/SearchInput"
import {Button} from "@/ui/components/Button"
import {ThreeDots} from "@/ui/spinner/ThreeDots"
import {installScrollbars} from "@/ui/components/Scrollbars"

const className = Html.adoptStyleSheet(css, "ProjectBrowser")

type Construct = {
    service: StudioService
    lifecycle: Lifecycle
    select: Procedure<[UUID.Bytes, ProjectMeta]>
    empty?: JsxValue // rendered inside the list when there are no projects (replaces the "No projects yet." label)
}

export const ProjectBrowser = ({service, lifecycle, select, empty}: Construct) => {
    const now = new Date().getTime()
    const filter = new DefaultObservableValue("")
    const updateProjects = async (operation: Promise<void>, message: string): Promise<void> => {
        const result = await Promises.tryCatch(operation)
        if (result.status === "rejected") {
            console.warn(result.error)
            RuntimeNotifier.notify({message, icon: "Warning"})
            return
        }
        RuntimeSignal.dispatch(ProjectSignals.StorageUpdated)
    }
    const history = async (uuid: UUID.Bytes, meta: ProjectMeta): Promise<void> => {
        const result = await Promises.tryCatch(ProjectStorage.listVersions(uuid))
        if (result.status === "rejected") {
            console.warn(result.error)
            RuntimeNotifier.notify({message: "Could not load project history.", icon: "Warning"})
            return
        }
        const versions = result.value
        if (versions.length === 0) {
            await RuntimeNotifier.info({
                headline: "Version History",
                message: "The next save keeps the current version here. Up to 50 previous saves are kept on this device."
            })
            return
        }
        const format = new Intl.DateTimeFormat("en-US", {
            timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric",
            hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short"
        })
        const choice = await Dialogs.select({
            headline: "Version History",
            message: `Choose an earlier save of “${meta.name}”. Restoring creates a separate project on this device.`,
            choices: versions.map(version => ({text: format.format(version.modified), value: version.name})),
            okText: "Restore as Copy"
        })
        if (choice.isEmpty()) {return}
        await updateProjects(ProjectStorage.restoreVersion(uuid, choice.unwrap("version")), "Could not restore this version.")
    }
    return (
        <div className={className}>
            <div className="filter">
                <SearchInput lifecycle={lifecycle} model={filter} style={{gridColumn: "1 / -1"}}/>
            </div>
            <header>
                <div className="name">Name</div>
                <div className="time">Modified</div>
                <div/>
            </header>
            <Await factory={() => Promise.all([ProjectStorage.listProjects(), ProjectStorage.listDeletedProjects()])}
                   loading={() => (<div className="loader"><ThreeDots/></div>)}
                   failure={({reason, retry}) => (
                       <div className="error" onclick={retry}>
                           {reason instanceof DOMException ? reason.name : String(reason)}
                       </div>
                   )}
                   repeat={exec => lifecycle.own(RuntimeSignal
                       .subscribe(signal => signal === ProjectSignals.StorageUpdated && exec()))}
                   success={([projects, deleted]) => (
                       <Frag>
                           <div className="content">
                               <div className="list"
                                    onConnect={list => lifecycle.own(installScrollbars(list))}>
                                   {projects.length === 0 && deleted.length === 0 && isDefined(empty)
                                       ? empty
                                       : projects
                                       .toSorted((left, right) => -StringComparator(left.meta.modified, right.meta.modified))
                                       .map(({uuid, meta}) => {
                                           const icon: DomElement = <Icon symbol={IconSymbol.Delete}
                                                                          className="delete-icon"/>
                                           const timeString = TimeSpan.millis(new Date(meta.modified).getTime() - now).toUnitString()
                                           const row: HTMLElement = (
                                               <Group onInit={element => filter.catchupAndSubscribe(owner => {
                                                   element.classList.toggle("hidden", !meta.name
                                                       .toLowerCase()
                                                       .includes(owner.getValue().toLowerCase()))
                                               })}>
                                                   <div className="labels"
                                                        onclick={() => select([uuid, meta])}
                                                        onInit={element => lifecycle.own(ContextMenu.subscribe(element,
                                                            collector => collector.addItems(
                                                                MenuItem.default({label: "Show UUID"})
                                                                    .setTriggerProcedure(() => RuntimeNotifier.info({
                                                                        headline: meta.name,
                                                                        message: UUID.toString(uuid)
                                                                    })),
                                                                MenuItem.default({label: "Download File"})
                                                                    .setTriggerProcedure(async () => {
                                                                        const {status, error} = await Promises.tryCatch(
                                                                            ProjectStorage.loadProject(uuid).then(arrayBuffer =>
                                                                                Files.save(arrayBuffer, {
                                                                                    suggestedName: `${meta.name}.od`,
                                                                                    types: [FilePickerAcceptTypes.ProjectFileType]
                                                                                })))
                                                                        if (status === "rejected" && !Errors.isAbort(error)) {
                                                                            console.warn(error)
                                                                            RuntimeNotifier.notify({message: "Download failed.", icon: "Warning"})
                                                                        }
                                                                    }))))}>
                                                       <div className="name">{meta.name}</div>
                                                       <div className="time">{timeString}</div>
                                                   </div>
                                                   <div className="actions">
                                                       <Button lifecycle={lifecycle} onClick={() => history(uuid, meta)}>History</Button>
                                                       {icon}
                                                   </div>
                                               </Group>
                                           )
                                           icon.onclick = (event) => {
                                               event.stopPropagation()
                                               Dialogs.approve({
                                                   headline: "Delete Project?",
                                                   message: `Delete "${meta.name}"? You can restore it on this device for 7 days.`
                                               }).then(approved => {
                                                   if (approved) {
                                                       void updateProjects(service.deleteProject(uuid, meta), "Could not delete the project.")
                                                   }
                                               })
                                           }
                                           return row
                                       })}
                                   {deleted.length > 0 && <div className="deleted-heading">Recently deleted</div>}
                                   {deleted.map(({uuid, meta, expiresAt}) => (
                                       <Group onInit={element => lifecycle.own(filter.catchupAndSubscribe(owner => {
                                           element.classList.toggle("hidden", !meta.name.toLowerCase()
                                               .includes(owner.getValue().toLowerCase()))
                                       }))}>
                                           <div className="labels">
                                               <div className="name">{meta.name}</div>
                                               <div className="time">Expires {new Date(expiresAt).toLocaleDateString()}</div>
                                           </div>
                                           <Button lifecycle={lifecycle} onClick={() => updateProjects(
                                               ProjectStorage.restoreProject(uuid), "Could not restore the project.")}>Restore</Button>
                                       </Group>
                                   ))}
                               </div>
                           </div>
                       </Frag>
                   )}/>
        </div>
    )
}
