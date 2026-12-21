import {expect, it, vi} from "vitest"
import {EventEmitter} from "node:events"
import {DevEvents} from "../../dev/DevEvents"

it("releases closed and slow event streams and shuts down the remaining listeners", () => {
    const use = vi.fn()
    const channel = DevEvents.install({middlewares: {use}, watcher: new EventEmitter()})
    const connect = () => {
        const socket = Object.assign(new EventEmitter(), {writeHead: vi.fn(), write: vi.fn(() => true), end: vi.fn()})
        use.mock.calls[0][1]({method: "GET"}, socket)
        return socket
    }
    const closed = connect()
    closed.emit("close")
    const slow = connect()
    slow.write.mockReturnValue(false)
    const active = connect()
    channel.publish()
    channel.publish()
    expect(closed.write).toHaveBeenCalledOnce()
    expect(slow.end).toHaveBeenCalledOnce()
    expect(active.write).toHaveBeenCalledTimes(3)
    channel.close()
    expect(active.end).toHaveBeenCalledOnce()
})
