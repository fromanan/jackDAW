import {Box, BoxGraph, Field, ObjectField, PointerField} from "@opendaw/lib-box"
import {ByteArrayInput, ByteArrayOutput, Option, Predicate, Predicates, tryCatch, UUID} from "@opendaw/lib-std"
import {ProjectSkeleton} from "@opendaw/studio-adapters"
import {RootBox, UserInterfaceBox} from "@opendaw/studio-boxes"

export namespace ProjectEditorState {
    export const isEditorBoxName = (name: string): boolean =>
        name === "SelectionBox" || name === "ViewStateBox" || name === "UploadFileBox"

    export const isEditorBox = (box: Box): boolean =>
        isEditorBoxName(box.name)

    export const isEditorField = (field: Field): boolean => {
        const {box, parent} = field
        if (isEditorBox(box)) {return true}
        if (box instanceof UserInterfaceBox) {return field !== box.root && field !== box.midiControllers}
        if (box instanceof RootBox) {
            const {timeRangeInQuarters, noteScale, noteLabels} = box.pianoMode
            return field === timeRangeInQuarters || field === noteScale || field === noteLabels
        }
        return field.fieldName === "collapsed" && parent.isField() && parent.fieldName === "attributes"
    }

    export const encodeProject = (graph: BoxGraph): Uint8Array =>
        new Uint8Array(ProjectSkeleton.encodeStorage(graph, box => !isEditorBox(box), field => !isEditorField(field)))

    export const encode = (graph: BoxGraph, modified: string,
                           savedTarget: Predicate<UUID.Bytes> = Predicates.alwaysTrue): Uint8Array => {
        const output = ByteArrayOutput.create()
        output.writeString(modified)
        const targetExists = (uuid: UUID.Bytes): boolean => savedTarget(uuid)
            || graph.findBox(uuid).mapOr(box => box instanceof UserInterfaceBox, false)
        const includeBox = (box: Box): boolean => box instanceof UserInterfaceBox
            || isEditorBox(box) && box.outgoingEdges().every(([, target]) => targetExists(target.uuid))
            || savedTarget(box.address.uuid) && box.fields().some(field =>
                field instanceof ObjectField && field.fields().some(isEditorField))
        const includeField = (field: Field): boolean =>
            (isEditorField(field) || field.box instanceof UserInterfaceBox && field === field.box.root)
            && (!(field instanceof PointerField) || field.targetAddress.mapOr(target => targetExists(target.uuid), true))
        graph.writeTo(output, includeBox, includeField)
        return new Uint8Array(output.toArrayBuffer())
    }

    export const decodeProject = (project: ArrayBufferLike, editor: Option<Uint8Array>,
                                  modified: string): ProjectSkeleton => {
        const skeleton = ProjectSkeleton.decode(project)
        const result = tryCatch(() => editor.ifSome(bytes => {
            const input = new ByteArrayInput(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
            if (input.readString() !== modified) {return}
            const {boxGraph} = skeleton
            boxGraph.beginTransaction()
            for (const box of boxGraph.boxes()) {
                if (isEditorBox(box)) {box.delete()}
                if (box instanceof UserInterfaceBox) {
                    box.editingDeviceChain.defer()
                    box.editingTimelineRegion.defer()
                    box.editingModularSystem.defer()
                    box.mixerMidiEffectsCollapsed.setValue(false)
                    box.mixerAudioEffectsCollapsed.setValue(false)
                }
            }
            boxGraph.endTransaction()
            boxGraph.readFrom(input, true, true)
        }))
        if (result.status === "failure") {
            console.warn("Could not restore project editor state", result.error)
            return ProjectSkeleton.decode(project)
        }
        return {boxGraph: skeleton.boxGraph, mandatoryBoxes: ProjectSkeleton.findMandatoryBoxes(skeleton.boxGraph)}
    }
}
