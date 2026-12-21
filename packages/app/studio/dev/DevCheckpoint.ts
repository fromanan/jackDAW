import {mkdir, readFile, rename, writeFile} from "node:fs/promises"
import {dirname, join, relative, resolve, sep} from "node:path"
import {z} from "zod"
import {DevUpdateProtocol} from "../src/service/DevUpdateProtocol"
import type {DevChanges} from "./DevChanges"
import type {HotModules} from "./HotModules"

export namespace DevCheckpoint {
    const Schema = z.object({
        parents: z.array(z.tuple([z.string(), z.array(z.string())])), version: z.literal(2), snapshot: DevUpdateProtocol.Snapshot,
        files: z.array(z.tuple([z.string(), z.string().length(64)])),
        styles: z.array(z.string()), revisions: z.array(z.tuple([z.string(), z.number()]))
    })

    export const create = (root: string, directory: string, changes: ReturnType<typeof DevChanges.create>,
                           modules: ReturnType<typeof HotModules.create>) => {
        const packages = resolve(root, "../..")
        const lease = process.env.JACKDAW_PLAYBACK_LEASE
        const cache = lease ? dirname(lease) : directory
        const path = join(cache, "studio-reload.json")
        const changed: Array<string> = []
        const state = {last: "", write: Promise.resolve()}
        const identity = (snapshot: DevUpdateProtocol.Snapshot) =>
            [snapshot.generation, snapshot.revision, changes.observed.size, modules.styles.size].join(":")
        const save = (snapshot: DevUpdateProtocol.Snapshot): void => {
            const key = identity(snapshot)
            if (state.last === key) {return}
            state.last = key
            const files = Array.from(changes.observed)
            const parents = Array.from(modules.parents)
            const styles = Array.from(modules.styles)
            const revisions = Array.from(modules.revisions)
            state.write = state.write.then(async () => {
                const hashes = await Promise.all(files.map(async ([file, digest]) => [relative(packages, file), await digest]))
                if (state.last !== key) {return}
                await mkdir(cache, {recursive: true})
                const temporary = path + "." + process.pid + "." + snapshot.generation
                await writeFile(temporary, JSON.stringify({version: 2, parents, snapshot, styles, revisions, files: hashes}))
                await rename(temporary, path)
            }).catch(error => {
                state.last = ""
                console.warn("Could not checkpoint hot updates", error)
            })
        }
        const restore = async (): Promise<Array<DevUpdateProtocol.Snapshot>> => {
            const data = await readFile(path, "utf8").catch(error => {
                if (error.code !== "ENOENT") {console.warn("Reload checkpoint unavailable", error)}
                return ""
            })
            if (data.length === 0) {return []}
            const {files, snapshot, styles, revisions, parents} = Schema.parse(JSON.parse(data))
            if (!files.some(([file]) => file === relative(packages, join(root, "index.html")))) {return []}
            if (files.some(([file]) => !resolve(packages, file).startsWith(packages + sep))) {return []}
            for (let index = 0; index < files.length; index += 32) {
                const batch = files.slice(index, index + 32)
                await Promise.all(batch.map(async ([name, digest]) => {
                    const file = resolve(packages, name)
                    changes.observe(file)
                    if (await changes.observed.get(file) !== digest) {changed.push(file)}
                }))
            }
            parents.forEach(([name, paths]) => modules.parents.set(name, paths))
            styles.forEach(style => modules.styles.add(style))
            revisions.forEach(([file, revision]) => modules.revisions.set(file, revision))
            snapshot.hot.forEach(([target, revision]) => modules.hot.set(target, revision))
            return [snapshot]
        }
        return {save, restore, changed, needsIndex: (snapshot: DevUpdateProtocol.Snapshot) => state.last !== identity(snapshot), flushed: () => state.write}
    }
}
