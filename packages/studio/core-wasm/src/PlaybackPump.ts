import {EmptyExec, Provider} from "@opendaw/lib-std"
import type {PlaybackRing} from "./PlaybackRing"

export namespace PlaybackPump {
    const blocksPerTurn = 8

    export const run = async (ring: PlaybackRing, render: Provider<boolean>): Promise<void> => {
        await ring.waitForClock()
        const channel = new MessageChannel()
        const pending = {resume: EmptyExec}
        channel.port1.onmessage = () => pending.resume()
        try {
            for (;;) {
                const target = ring.target
                for (let block = 0; block < target; block++) {
                    const depth = ring.depth
                    if (depth >= target || (block >= blocksPerTurn && depth >= target / 2)) {break}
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
