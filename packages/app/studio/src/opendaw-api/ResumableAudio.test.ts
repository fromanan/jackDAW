import {afterEach, expect, it, vi} from "vitest"
import {ResumableAudio} from "./ResumableAudio"

vi.mock("./OpenDAWHeaders", () => ({OpenDAWHeaders: {}}))
afterEach(() => {vi.unstubAllGlobals()})

const download = () => ResumableAudio.download("https://example.org/audio", vi.fn(), vi.fn(), new AbortController().signal)

it.each([206, 200, 416, 409])("recovers interrupted bytes with response case %i", async scenario => {
    const entries = new Map<string, Response>()
    vi.stubGlobal("caches", {open: async () => ({
        put: async (key: string, response: Response) => entries.set(key, response),
        match: async (key: string) => entries.get(key)?.clone(),
        delete: async (key: string) => entries.delete(key)
    })})
    const headers = {"Content-Length": "5", ETag: '"v1"'}
    const full = () => new Response("12345", {headers})
    const fetcher = vi.fn().mockResolvedValueOnce(new Response("abc", {headers}))
        .mockResolvedValueOnce(scenario === 200 ? full() : scenario === 416 ? new Response(null, {status: 416})
            : new Response("de", {status: 206, headers: {"Content-Range": "bytes 3-4/5",
                ETag: scenario === 409 ? '"v2"' : headers.ETag}}))
        .mockResolvedValueOnce(full())
    vi.stubGlobal("fetch", fetcher)
    await expect(download()).rejects.toThrow("Incomplete")
    expect(entries.size).toBe(2)
    expect(new TextDecoder().decode(await download())).toBe(scenario === 206 ? "abcde" : "12345")
    expect(fetcher.mock.calls[1][1].headers.get("Range")).toBe("bytes=3-")
    expect(fetcher.mock.calls[1][1].headers.get("If-Range")).toBe(headers.ETag)
    expect(entries.size).toBe(0)
})
