// Issue 429: a packet the broadcaster wrote while the subscription flag still read 0 carries an array the `before`
// callback never filled. A subscriber added after that flush but before the receiver reads it must not get it.
import {afterEach, describe, expect, it, vi} from "vitest"
import {MessageChannel} from "node:worker_threads"
import {ByteArrayOutput, EmptyProcedure, Terminable, UUID} from "@opendaw/lib-std"
import {Address} from "@opendaw/lib-box"
import {Messenger, Port} from "@opendaw/lib-runtime"
import {LiveStreamBroadcaster} from "./LiveStreamBroadcaster"
import {LiveStreamReceiver} from "./LiveStreamReceiver"

const address = Address.compose(UUID.parse("22222222-2222-4000-8000-000000000000"), 7)
const settle = () => new Promise(resolve => setTimeout(resolve, 10))

describe("LiveStream subscription edge", () => {
    const terminables: Array<Terminable> = []
    afterEach(() => terminables.splice(0).forEach(terminable => terminable.terminate()))

    const setup = () => {
        const {port1, port2} = new MessageChannel()
        terminables.push({terminate: () => {port1.close(); port2.close()}})
        const broadcaster = LiveStreamBroadcaster.create(Messenger.for(port1 as unknown as Port), "live")
        const receiver = new LiveStreamReceiver()
        terminables.push(receiver.connect(Messenger.for(port2 as unknown as Port).channel("live")), receiver, broadcaster)
        const values = new Float32Array(5)
        const binding = broadcaster.broadcastFloats(address, values, hasSubscribers => {if (hasSubscribers) {values.fill(-120)}})
        return {broadcaster, receiver, values, binding}
    }

    it("never delivers a packet written while nobody was subscribed", async () => {
        const {broadcaster, receiver} = setup()
        broadcaster.flush() // structure, SAB and a first packet written with the flag at 0
        await settle()
        const received: Array<Array<number>> = []
        receiver.subscribeFloats(address, array => received.push(Array.from(array)))
        receiver.dispatch()
        broadcaster.flush()
        receiver.dispatch()
        broadcaster.flush()
        receiver.dispatch()
        expect(received.length).toBeGreaterThan(0)
        for (const packet of received) {expect(packet).toEqual([-120, -120, -120, -120, -120])}
    })

    it("skips unflagged payload writes while keeping callbacks, lengths and following fields aligned", async () => {
        const {broadcaster, receiver} = setup()
        const updates: Array<boolean> = []
        const integers = Int32Array.of(111, 222)
        const bytes = Int8Array.of(1, 2, 3)
        broadcaster.broadcastIntegers(address, integers, active => updates.push(active))
        broadcaster.broadcastByteArray(address, bytes, active => updates.push(active))
        broadcaster.broadcastInteger(address, () => 17)
        broadcaster.flush()
        await settle()
        receiver.dispatch()
        updates.length = 0
        const floatsWritten = vi.spyOn(ByteArrayOutput.prototype, "writeFloat")
        const integersWritten = vi.spyOn(ByteArrayOutput.prototype, "writeInt")
        const bytesWritten = vi.spyOn(ByteArrayOutput.prototype, "writeBytes")
        try {
            broadcaster.flush()
            expect(updates).toEqual([false, false])
            expect(floatsWritten).not.toHaveBeenCalled()
            expect(bytesWritten).not.toHaveBeenCalled()
            expect(integersWritten.mock.calls.slice(2, -1)).toEqual([[5], [2], [3], [17]])
        } finally {
            floatsWritten.mockRestore()
            integersWritten.mockRestore()
            bytesWritten.mockRestore()
        }
        const received: Array<number> = []
        receiver.subscribeFloats(address, values => received.push(values[4]))
        receiver.subscribeIntegers(address, values => received.push(values[1]))
        receiver.subscribeByteArray(address, values => received.push(values[2]))
        receiver.subscribeInteger(address, value => received.push(value))
        receiver.dispatch()
        expect(received).toEqual([17])
        integers[1] = 42
        bytes[2] = -3
        broadcaster.flush()
        receiver.dispatch()
        expect(received).toEqual([17, -120, 42, -3, 17])
        expect(updates).toEqual([false, false, true, true])
    })

    it("a re-subscriber never gets the values left over from before it subscribed", async () => {
        const {broadcaster, receiver, values} = setup()
        broadcaster.flush()
        await settle()
        const first = receiver.subscribeFloats(address, () => {})
        receiver.dispatch()
        broadcaster.flush()
        receiver.dispatch()
        first.terminate()
        broadcaster.flush() // written with the flag still at 1
        receiver.dispatch()
        values.fill(42) // stale contents the processor would not overwrite without subscribers
        broadcaster.flush() // written with the flag at 0: values not refreshed
        const received: Array<Array<number>> = []
        receiver.subscribeFloats(address, array => received.push(Array.from(array)))
        receiver.dispatch()
        broadcaster.flush()
        receiver.dispatch()
        expect(received.length).toBeGreaterThan(0)
        for (const packet of received) {expect(packet).toEqual([-120, -120, -120, -120, -120])}
    })

    it("sizes shared storage in bytes and keeps every wire field aligned", async () => {
        const {broadcaster, receiver} = setup()
        const storage = vi.spyOn(ByteArrayOutput, "use")
        const values = new Int32Array(1024).fill(-42)
        const received: Array<number> = []
        broadcaster.broadcastIntegers(address, values, EmptyProcedure)
        broadcaster.broadcastInteger(address, () => 17)
        receiver.subscribeIntegers(address, array => received.push(array[1023]))
        receiver.subscribeInteger(address, value => received.push(value))
        try {
            broadcaster.flush()
            const shared = storage.mock.calls.filter(([buffer]) => buffer instanceof SharedArrayBuffer)
            expect(shared.map(([buffer]) => buffer.byteLength)).toEqual([8192])
        } finally {
            storage.mockRestore()
        }
        await settle()
        receiver.dispatch()
        broadcaster.flush()
        receiver.dispatch()
        expect(received.slice(-2)).toEqual([-42, 17])
    })

    it("resizes cached arrays at the same address and reads the next field", async () => {
        const {broadcaster, receiver} = setup()
        const packets: Array<Array<number>> = []
        receiver.subscribeByteArray(address, array => packets.push(Array.from(array)))
        const state = {binding: broadcaster.broadcastByteArray(address, Int8Array.of(0), EmptyProcedure)}
        for (const values of [[1, 2], [3, 4, 5, 6, 7], [8]]) {
            state.binding.terminate()
            state.binding = broadcaster.broadcastByteArray(address, Int8Array.from(values), EmptyProcedure)
            broadcaster.flush()
            await settle()
            receiver.dispatch()
            broadcaster.flush()
            receiver.dispatch()
            expect(packets.at(-1)).toEqual(values)
        }
    })

    it("releases the packet lock when a subscriber throws", async () => {
        const {broadcaster, receiver} = setup()
        const broken = receiver.subscribeFloat(address, () => {throw new Error("subscriber")})
        broadcaster.broadcastFloat(address, () => 7)
        broadcaster.flush()
        await settle()
        expect(() => receiver.dispatch()).toThrow("subscriber")
        broken.terminate()
        const received: Array<number> = []
        receiver.subscribeFloat(address, value => received.push(value))
        broadcaster.flush()
        receiver.dispatch()
        expect(received).toEqual([7])
    })

    it("continues dispatch after removing the last package", async () => {
        const {broadcaster, receiver, binding} = setup()
        binding.terminate()
        broadcaster.flush()
        await settle()
        receiver.dispatch()
        const received: Array<number> = []
        broadcaster.broadcastInteger(address, () => 33)
        receiver.subscribeInteger(address, value => received.push(value))
        broadcaster.flush()
        await settle()
        receiver.dispatch()
        expect(received).toEqual([33])
    })
})
