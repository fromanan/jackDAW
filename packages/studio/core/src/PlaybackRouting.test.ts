import {expect, it} from "vitest"
import {PlaybackRouting} from "./PlaybackRouting"

it("buffers by default and honors a direct-only URL", () => {
    expect(PlaybackRouting.supported("")).toBe(true)
    expect(PlaybackRouting.supported("?bufferedPlayback=1")).toBe(true)
    expect(PlaybackRouting.supported("?bufferedPlayback=0")).toBe(false)
})

it("coalesces changes and holds direct playback until every user releases", async () => {
    const routing = new PlaybackRouting()
    expect(routing.select(false)).toBe(false)
    expect(routing.select(true)).toBe(true)
    const modes: Array<boolean> = []
    const bind = () => routing.bind(!routing.direct, async () => {
        modes.push(routing.direct)
        bind()
    })
    bind()
    routing.acquire().terminate()
    await routing.ready()
    expect(modes).toEqual([])
    const first = routing.acquire()
    const second = routing.acquire()
    expect(routing.select(true)).toBe(false)
    await routing.ready()
    first.terminate()
    first.terminate()
    await routing.ready()
    expect(modes).toEqual([true])
    second.terminate()
    await routing.ready()
    expect(modes).toEqual([true, false])
})
