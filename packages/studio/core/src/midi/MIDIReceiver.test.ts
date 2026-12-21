import {expect, it} from "vitest"
import {MIDIReceiver} from "./MIDIReceiver"

it("waits for each device registration before consuming its first queued event", async () => {
    const done = Promise.withResolvers<void>()
    const received: Array<string> = []
    const receiver = MIDIReceiver.create(() => time => time, (id, data, time) => {
        received.push(`${id}/${data[1]}/${time}`)
        if (received.length === 4) {done.resolve()}
    })
    try {
        const indices = new Uint32Array(receiver.sab, 0, 2)
        const ring = new Uint32Array(receiver.sab, 8)
        const times = new Float64Array(receiver.sab, 8)
        const devices = [0, 1, 2, 0]
        devices.forEach((device, index) => {
            ring[index * 4] = (3 << 30) | (device << 24) | (0x90 << 16) | ((60 + index) << 8) | 100
            times[index * 2 + 1] = 10 + index
        })
        Atomics.store(indices, 0, devices.length)
        for (const [id, registerDevice] of ["first", "second", ""].entries()) {
            receiver.port.postMessage({id, registerDevice})
            receiver.port.postMessage(null)
        }
        await done.promise
        expect(received).toEqual(["first/60/10", "second/61/11", "/62/12", "first/63/13"])
        expect(Atomics.load(indices, 1)).toBe(4)
    } finally {
        receiver.port.close()
        receiver.terminate()
    }
})
