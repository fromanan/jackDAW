import {afterEach, describe, expect, it, vi} from "vitest"
import {UUID} from "@opendaw/lib-std"
import {AudioFileBox, AudioUnitBox, SamplerDeviceBox} from "@opendaw/studio-boxes"
import {ProjectSkeleton, SamplerImport, SamplerZones} from "@opendaw/studio-adapters"
import {Symphony} from "./Symphony"

describe("Symphony", () => {
    afterEach(() => vi.unstubAllGlobals())

    it("loads only the selected instrument and switches all its groups without fetching again", async () => {
        const fetchPatch = vi.fn(async (url: URL) => new Response(url.pathname.endsWith("Timpani.sfz")
            ? "<region> sample=hit.wav key=55"
            : "<region> sample=roll.wav key=56 <region> sample=hit.wav key=57 trigger=release"))
        vi.stubGlobal("fetch", fetchPatch)
        const {instrument, samplePaths} = await Symphony.load(Symphony.Families.Percussion[0])
        expect(samplePaths).toEqual(["hit.wav", "roll.wav"])
        expect(instrument.zones.map(zone => zone.sample)).toEqual([0, 1, 0])
        const {boxGraph, mandatoryBoxes: {rootBox, primaryAudioBusBox}} =
            ProjectSkeleton.empty({createOutputMaximizer: false, createDefaultUser: false})
        boxGraph.beginTransaction()
        const unit = AudioUnitBox.create(boxGraph, UUID.generate(), box => {
            box.collection.refer(rootBox.audioUnits)
            box.output.refer(primaryAudioBusBox.input)
        })
        const device = SamplerDeviceBox.create(boxGraph, UUID.generate(), box => box.host.refer(unit.input))
        const files = samplePaths.map(path => AudioFileBox.create(boxGraph, UUID.generate(), box => box.fileName.setValue(path)))
        SamplerImport.apply(boxGraph, device, instrument, files)
        const active = () => SamplerZones.zonesOf(device).filter(zone => zone.enabled.getValue())
            .map(zone => zone.rootKey.getValue()).sort()
        Symphony.select(device, "Hits")
        expect(active()).toEqual([55])
        Symphony.select(device, "Rolls")
        expect(active()).toEqual([56, 57])
        Symphony.select(device, "Hits")
        expect(active()).toEqual([55])
        boxGraph.endTransaction()
        expect(fetchPatch).toHaveBeenCalledTimes(2)
    })

    it("rejects failed and empty patches and paths outside the release", async () => {
        const fetchPatch = vi.fn(async (url: URL) => new Response(url.href, {status: 404}))
        vi.stubGlobal("fetch", fetchPatch)
        await expect(Symphony.request("../other")).rejects.toThrow("Invalid Symphony path")
        expect(fetchPatch).not.toHaveBeenCalled()
        await expect(Symphony.request("Solo Bass/A#0.wav")).rejects.toThrow("HTTP 404")
        expect(String(fetchPatch.mock.calls[0][0])).toContain("Solo%20Bass/A%230.wav")
        await expect(Symphony.load(Symphony.Families.Percussion[1])).rejects.toThrow("HTTP 404")
        fetchPatch.mockResolvedValue(new Response(""))
        await expect(Symphony.load(Symphony.Families.Percussion[1])).rejects.toThrow("Empty Symphony patch")
    })

    it.skipIf(process.env.VSCO_LIVE !== "1")("reads the pinned catalog and downloads a real WAV", async () => {
        for (const entry of Object.values(Symphony.Families).flat()) {
            const {instrument, samplePaths} = await Symphony.load(entry)
            expect(new Set(instrument.groups.map(group => group.label)).size).toBe(entry.patches.length)
            expect(instrument.zones.every(zone => zone.sample < samplePaths.length)).toBe(true)
            const response = await Symphony.request(samplePaths[0])
            expect(await (await response.blob()).slice(0, 4).text()).toBe("RIFF")
        }
    }, 180000)
})
