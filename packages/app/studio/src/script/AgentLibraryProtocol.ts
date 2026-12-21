import {z} from "zod"

export namespace AgentLibraryProtocol {
    export const path = "/__jackdaw-projects"
    export const meta = z.object({
        name: z.string(), modified: z.string(), created: z.string(), artist: z.string(),
        description: z.string(), tags: z.array(z.string()), notepad: z.string().optional()
    })
    export const digest = z.string().regex(/^[0-9a-f]{64}$/)
    export const media = z.object({
        files: z.record(z.string(), digest), missing: z.array(z.string())
    })
    export type Media = z.infer<typeof media>
    export const snapshot = z.object({meta, graph: z.string().min(1), media: media.optional()})
    export type Snapshot = z.infer<typeof snapshot>
    export const entry = z.object({
        id: z.uuid(), library: z.uuid(), revision: z.uuid(), current: snapshot, base: snapshot.optional(),
        delivery: z.boolean().optional()
    })
    export type Entry = z.infer<typeof entry>
    export const summary = entry.pick({id: true, library: true, revision: true, delivery: true})
        .extend({name: z.string(), modified: z.string(), pending: z.boolean(),
            files: z.number().optional(), missing: z.array(z.string()).optional()})
    export const report = z.object({
        library: z.uuid(), origin: z.enum(["localhost", "127.0.0.1"]),
        total: z.number().int().nonnegative(), failed: z.array(z.uuid())
    })
    export const command = z.discriminatedUnion("type", [
        z.object({type: z.literal("list")}),
        z.object({type: z.literal("libraries")}),
        report.extend({type: z.literal("report")}),
        z.object({type: z.literal("create"), library: z.uuid(), id: z.uuid(), data: snapshot}),
        z.object({type: z.literal("open"), name: z.string().min(1), id: z.uuid().optional()}),
        z.object({type: z.literal("save"), id: z.uuid(), revision: z.uuid(), data: snapshot}),
        z.object({type: z.literal("sync"), library: z.uuid(), id: z.uuid(), data: snapshot}),
        z.object({type: z.literal("retire"), library: z.uuid(), id: z.uuid(), revision: z.uuid()})
    ])
    export type Command = z.infer<typeof command>
}
