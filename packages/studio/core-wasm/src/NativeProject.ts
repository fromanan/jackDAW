import {Procedure, Terminable} from "@opendaw/lib-std"
import {Communicator} from "@opendaw/lib-runtime"
import {BoxGraph, Synchronization, SyncSource} from "@opendaw/lib-box"
import {BoxIO} from "@opendaw/studio-boxes"
import {serializeUpdateTasks} from "./sync/serialize-update-tasks"
import {createSyncLoopback} from "./sync/loopback"

export namespace NativeProject {
    export const observe = (graph: BoxGraph<BoxIO.TypeMap>, send: Procedure<ArrayBuffer>): Terminable => {
        const loopback = createSyncLoopback()
        const executor = Communicator.executor<Synchronization<BoxIO.TypeMap>>(loopback.target, {
            sendUpdates: tasks => send(serializeUpdateTasks(tasks)),
            checksum: () => Promise.resolve()
        })
        const source = new SyncSource<BoxIO.TypeMap>(graph, loopback.source, true)
        return {terminate: () => {
            source.terminate()
            executor.terminate()
            loopback.terminate()
        }}
    }
}
