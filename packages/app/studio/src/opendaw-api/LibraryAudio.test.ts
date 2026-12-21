import {afterEach, expect, it, vi} from "vitest"
import {EmptyProcedure} from "@opendaw/lib-std"
import {LibraryAudio} from "./LibraryAudio"

const mocks = vi.hoisted(() => ({decodeWav: vi.fn(), decodeFloats: vi.fn()}))
vi.mock("@opendaw/studio-core", () => ({Workers: {SampleEffect: mocks}}))
vi.mock("@opendaw/lib-dsp", () => ({WavFile: mocks}))
vi.mock("./OpenDAWHeaders", () => ({OpenDAWHeaders: {}}))

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.clearAllMocks()
})

it("shares simultaneous transfers and returns independent buffers", async () => {
    const fetch = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])))
    vi.stubGlobal("fetch", fetch)
    const [first, second] = await Promise.all([
        LibraryAudio.fetchBytes("test.wav", EmptyProcedure), LibraryAudio.fetchBytes("test.wav", EmptyProcedure)
    ])
    expect(fetch).toHaveBeenCalledTimes(1)
    new Uint8Array(first)[0] = 5
    expect(new Uint8Array(second)[0]).toBe(1)
})

it("routes large files to the audio worker and preserves input for fallback", async () => {
    vi.stubGlobal("Worker", class {})
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const input = new ArrayBuffer(262144)
    mocks.decodeWav.mockImplementationOnce(async (bytes: ArrayBuffer) => {
        structuredClone(bytes, {transfer: [bytes]})
        throw new Error("Worker unavailable")
    })
    mocks.decodeFloats.mockReturnValueOnce({numberOfFrames: 100})
    expect(await LibraryAudio.decode(input)).toEqual({numberOfFrames: 100})
    expect(input.byteLength).toBe(262144)
    expect(mocks.decodeFloats).toHaveBeenCalledWith(input)
})
