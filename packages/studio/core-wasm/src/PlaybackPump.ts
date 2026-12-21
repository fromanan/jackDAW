import {EmptyExec, Provider} from "@opendaw/lib-std"
import {PlaybackRing} from "./PlaybackRing"

export namespace PlaybackPump {
    const blocksPerTurn = 8
    const primeDepth = PlaybackRing.capacity / 2

    export const run = async (ring: PlaybackRing, render: Provider<boolean>): Promise<void> => {
        await ring.waitForClock()
        const channel = new MessageChannel()
        const pending = {resume: EmptyExec}
        channel.port1.onmessage = () => pending.resume()
        try {
            for (;;) {
                for (let block = 0; block < PlaybackRing.capacity; block++) {
                    const depth = ring.depth
                    if (depth >= PlaybackRing.capacity || (block >= blocksPerTurn && depth >= primeDepth)) {break}
                    if (!render()) {return}
                }
                const wait = ring.waitForSpace()
                if (wait === "refill") {
                    await new Promise<void>(resolve => {
                        pending.resume = resolve
                        channel.port2.postMessage(null)
                    })
                } else {
                    await wait
                }
            }
        } finally {
            channel.port1.close()
            channel.port2.close()
        }
    }
}
