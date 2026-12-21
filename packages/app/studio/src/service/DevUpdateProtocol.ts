import {z} from "zod"

export namespace DevUpdateProtocol {
    export const Scopes = {
        ImprintPage: ["/src/ui/pages/ImprintPage.tsx", "/src/ui/pages/ImprintPage.sass"],
        PrivacyPage: ["/src/ui/pages/PrivacyPage.tsx", "/src/ui/pages/PrivacyPage.sass"],
        ManifestoPage: ["/src/ui/pages/ManifestoPage.tsx", "/src/ui/pages/ManifestoPage.sass", "/public/manifesto.md"],
        WclapNames: ["/src/service/WclapNames.ts"]
    } as const
    export const EventsRoute = "/__opendaw-dev-events"
    export const RevisionRoute = "/__opendaw-dev-revision"
    export const RevisionQuery = "opendaw-revision"
    export const BaselineMeta = "opendaw-dev-revision"
    export const Scope = z.enum(["ImprintPage", "PrivacyPage", "ManifestoPage", "WclapNames"])
    export type Scope = z.infer<typeof Scope>
    export type Page = Exclude<Scope, "WclapNames">
    export const Refresh = z.object({
        path: z.string(), revision: z.number().int().positive(),
        reason: z.enum(["removed", "startup", "service", "ui", "dependency", "shared"])
    })
    export type Refresh = z.infer<typeof Refresh>
    const explanations: Record<Refresh["reason"], string> = {
        removed: "Studio still references a file that was removed.",
        startup: "Studio reads this code only when the page starts.",
        service: "The running service keeps its original code and subscriptions until Studio restarts.",
        ui: "Studio could not isolate this change to a panel or component it can replace.",
        dependency: "Studio must reload the shared library and the modules that use it together.",
        shared: "This module has no independent reload handler."
    }
    export const Snapshot = z.object({
        generation: z.uuid(),
        revision: z.number().int().nonnegative(),
        shared: z.number().int().nonnegative(),
        refresh: z.array(Refresh).default([]),
        hot: z.array(z.tuple([z.string(), z.number().int().nonnegative()])).default([]),
        changed: z.array(z.tuple([Scope, z.number().int().nonnegative()]))
    })
    export type Snapshot = z.infer<typeof Snapshot>

    export const describe = (update: Snapshot, generation: string, baseline: number): string => {
        const restarted = update.generation !== generation
        const groups = new Map<string, Array<string>>()
        for (const {path, revision, reason} of update.refresh) {
            if (!restarted && revision <= baseline) {continue}
            const explanation = explanations[reason]
            const files = groups.get(explanation) ?? []
            files.push(path)
            groups.set(explanation, files)
        }
        const sections = Array.from(groups, ([reason, files]) => [reason, ...files.sort()].join("\n"))
        if (restarted) {
            sections.unshift("The development server restarted. Studio needs a fresh module list because the previous change history is unavailable.")
        }
        return sections.join("\n\n") || "The server reported a shared change without file details. Studio cannot apply it in place."
    }
}
