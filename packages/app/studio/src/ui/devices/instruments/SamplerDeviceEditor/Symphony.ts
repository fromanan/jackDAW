import {asInstanceOf, isDefined} from "@opendaw/lib-std"
import {SamplerDeviceBox, SamplerGroupBox} from "@opendaw/studio-boxes"
import {SamplerImport, SamplerSfz, SamplerZones} from "@opendaw/studio-adapters"

export namespace Symphony {
    const Base = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/28092772094b2d9f1148d84cea97f4545b8c687d/"
    export const Prefix = "Symphony · "
    export type Instrument = {name: string, patches: ReadonlyArray<readonly [string, string]>}

    const strings = (name: string, stem: string, sustain = "SusVib"): Instrument => ({
        name, patches: [
            ["Sustain", stem + sustain], ["Pizzicato", stem + "Pizz"],
            ["Spiccato", stem + "Spic"], ["Tremolo", stem + "Trem"]
        ]
    })
    const single = (name: string, patch = name): Instrument => ({name, patches: [["Natural", patch]]})
    const winds = (name: string, stem: string, sustain = "Sus", vibrato = "Vib"): Instrument => ({
        name, patches: [["Sustain", stem + sustain], ["Vibrato", stem + vibrato], ["Staccato", stem + "Stac"]]
    })

    export const Families: Readonly<Record<string, ReadonlyArray<Instrument>>> = {
        Strings: [
            strings("Solo Violin", "SViolin", "Vib"), strings("Violins", "ViolinEns"),
            strings("Violas", "ViolaEns"), strings("Cellos", "CelloEns"),
            {name: "Double Bass", patches: [...strings("Double Bass", "Contrabass", "SusVB").patches,
                ["Non-vibrato", "ContrabassSusNV"]]}
        ],
        Woodwinds: [
            {name: "Piccolo", patches: [["Sustain", "PiccoloSus"], ["Staccato", "PiccoloStac"]]},
            winds("Flute", "Flute", "SusNV", "SusVib"), winds("Oboe", "Oboe", "SusNV", "SusVib"),
            {name: "Clarinet", patches: [["Sustain", "ClarinetSus"], ["Staccato", "ClarinetStac"]]},
            winds("Bassoon", "Bassoon")
        ],
        Brass: [
            {name: "French Horn", patches: [["Sustain", "FHornSus"], ["Staccato", "FHornStac"], ["Muted", "FHornMute"]]},
            {name: "Trumpet", patches: [...winds("Trumpet", "Trumpet", "Sus", "SusVib").patches,
                ["Straight mute", "TrumpetStraightMuteSus"], ["Harmon mute", "TrumpetHarmonMuteSus"]]},
            winds("Trombone", "Trombone"),
            {name: "Tuba", patches: [["Sustain", "TubaSus"], ["Staccato", "TubaStac"]]}
        ],
        Percussion: [
            {name: "Timpani", patches: [["Hits", "Timpani"], ["Rolls", "TimpaniRolls"]]},
            single("Orchestral Kit", "GM-StylePerc"), single("Glockenspiel"), single("Marimba"),
            single("Tubular Bells", "TubularBells"), single("Xylophone")
        ],
        "Harp & Keys": [single("Harp"), single("Upright Piano", "UprightPiano"),
            {name: "Organ", patches: [["Loud", "OrganLoud"], ["Quiet", "OrganQuiet"]]}]
    }

    export const request = async (path: string): Promise<Response> => {
        const url = new URL(path.split("/").map(encodeURIComponent).join("/"), Base)
        if (!url.href.startsWith(Base)) {throw new Error("Invalid Symphony path")}
        const response = await fetch(url, {credentials: "omit", signal: AbortSignal.timeout(60000)})
        if (!response.ok) {throw new Error(path + " returned HTTP " + response.status)}
        return response
    }

    export const load = async ({name, patches}: Instrument): Promise<SamplerSfz.Result> => {
        const parts = await Promise.all(patches.map(async ([label, file]) =>
            SamplerSfz.parse(await (await request(file + ".sfz")).text(), label)))
        const groups: Array<SamplerImport.Group> = []
        const zones: Array<SamplerImport.Zone> = []
        const samplePaths: Array<string> = []
        for (const {instrument, samplePaths: paths} of parts) {
            if (paths.length === 0) {throw new Error("Empty Symphony patch: " + instrument.name)}
            const offset = groups.length
            const indices = paths.map(path => {
                const index = samplePaths.indexOf(path)
                return index < 0 ? samplePaths.push(path) - 1 : index
            })
            groups.push(...instrument.groups.map(group => ({...group, label: Prefix + instrument.name})))
            zones.push(...instrument.zones.map(zone => ({...zone, group: offset + zone.group, sample: indices[zone.sample]})))
        }
        return {instrument: {...parts[0].instrument, name, groups, zones}, samplePaths}
    }

    export const select = (device: SamplerDeviceBox, label: string): void => {
        for (const zone of SamplerZones.zonesOf(device)) {
            const group = zone.group.targetVertex.unwrapOrUndefined()
            if (!isDefined(group)) {continue}
            const name = asInstanceOf(group.box, SamplerGroupBox).label.getValue()
            if (name.startsWith(Prefix)) {zone.enabled.setValue(name === Prefix + label)}
        }
    }
}
