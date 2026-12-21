import {z} from "zod"

export namespace AgentLibraryProtocol {
    export const path = "/__jackdaw-projects"
    export const meta = z.object({
        name: z.string(), modified: z.string(), created: z.string(), artist: z.string(),
        description: z.string(), tags: z.array(z.string()), notepad: z.string().optional()
    })
    export const snapshot = z.object({meta, graph: z.string().min(1)})
    export type Snapshot = z.infer<typeof snapshot>
    export const entry = z.object({
        id: z.uuid(), library: z.uuid(), revision: z.uuid(), current: snapshot, base: snapshot.optional()
    })
    export type Entry = z.infer<typeof entry>
    export const summary = entry.pick({id: true, library: true, revision: true})
        .extend({name: z.string(), modified: z.string(), pending: z.boolean()})
    export const command = z.discriminatedUnion("type", [
        z.object({type: z.literal("list")}),
        z.object({type: z.literal("open"), name: z.string().min(1), id: z.uuid().optional()}),
        z.object({type: z.literal("save"), id: z.uuid(), revision: z.uuid(), data: snapshot}),
        z.object({type: z.literal("sync"), library: z.uuid(), id: z.uuid(), data: snapshot}),
        z.object({type: z.literal("retire"), library: z.uuid(), id: z.uuid(), revision: z.uuid()})
    ])
    export type Command = z.infer<typeof command>
}
