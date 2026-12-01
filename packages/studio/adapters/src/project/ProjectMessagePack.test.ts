import {deepStrictEqual} from "node:assert"
import {readFileSync, readdirSync} from "node:fs"
import {describe, expect, it} from "vitest"
import {UUID} from "@opendaw/lib-std"
import {ProjectSkeleton} from "./ProjectSkeleton"

const fixtures = new URL("../../../../../test-files/", import.meta.url)

describe("MessagePack project storage", () => {
    for (const name of readdirSync(fixtures).filter(name => name.endsWith(".od") && name !== "all-boxes.od")) {
        it(`loads legacy ${name} and saves an equivalent MessagePack graph`, () => {
            const legacy = ProjectSkeleton.decode(Uint8Array.from(readFileSync(new URL(name, fixtures))).buffer)
            const canonical = ProjectSkeleton.decode(ProjectSkeleton.encode(legacy.boxGraph)).boxGraph
            const bytes = ProjectSkeleton.encodeStorage(canonical)
            expect(new TextDecoder().decode(new Uint8Array(bytes, 0, 4))).toBe("ODMP")
            const restored = ProjectSkeleton.decode(bytes).boxGraph
            const ordered = (graph: typeof canonical) => graph.boxes()
                .toSorted((left, right) => left.creationIndex - right.creationIndex)
            deepStrictEqual(ordered(restored).map(box => UUID.toString(box.address.uuid)),
                ordered(canonical).map(box => UUID.toString(box.address.uuid)))
            for (const box of canonical.boxes()) {
                const equivalent = restored.findBox(box.address.uuid).unwrap("restored box")
                deepStrictEqual(new Uint8Array(equivalent.toArrayBuffer()), new Uint8Array(box.toArrayBuffer()))
            }
        })
    }

    it("keeps ill-formed UTF-16 strings byte-exact", () => {
        const {boxGraph, mandatoryBoxes} = ProjectSkeleton.empty({createOutputMaximizer: false, createDefaultUser: true})
        const label = String.fromCharCode(0xd800)
        boxGraph.beginTransaction()
        mandatoryBoxes.primaryAudioBusBox.label.setValue(label)
        boxGraph.endTransaction()
        const restored = ProjectSkeleton.decode(ProjectSkeleton.encodeStorage(boxGraph))
        expect(restored.mandatoryBoxes.primaryAudioBusBox.label.getValue()).toBe(label)
    })

    it("keeps the sign of a zero-valued float", () => {
        const {boxGraph, mandatoryBoxes} = ProjectSkeleton.empty({createOutputMaximizer: false, createDefaultUser: true})
        boxGraph.beginTransaction()
        mandatoryBoxes.primaryAudioUnitBox.panning.setValue(-0)
        boxGraph.endTransaction()
        const restored = ProjectSkeleton.decode(ProjectSkeleton.encodeStorage(boxGraph))
        expect(Object.is(restored.mandatoryBoxes.primaryAudioUnitBox.panning.getValue(), -0)).toBe(true)
    })
})
