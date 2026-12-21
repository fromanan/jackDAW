import {z} from "zod"

export namespace DevUpdateProtocol {
    export const Scopes = {
        ImprintPage: ["/src/ui/pages/ImprintPage.tsx", "/src/ui/pages/ImprintPage.sass"],
        PrivacyPage: ["/src/ui/pages/PrivacyPage.tsx", "/src/ui/pages/PrivacyPage.sass"],
        ManifestoPage: ["/src/ui/pages/ManifestoPage.tsx", "/src/ui/pages/ManifestoPage.sass", "/public/manifesto.md"],
        WclapNames: ["/src/service/WclapNames.ts"]
    } as const
    export const RevisionRoute = "/__opendaw-dev-revision"
    export const RevisionQuery = "opendaw-revision"
    export const BaselineMeta = "opendaw-dev-revision"
    export const Scope = z.enum(["ImprintPage", "PrivacyPage", "ManifestoPage", "WclapNames"])
    export type Scope = z.infer<typeof Scope>
    export type Page = Exclude<Scope, "WclapNames">
    export const Snapshot = z.object({
        generation: z.uuid(),
        revision: z.number().int().nonnegative(),
        shared: z.number().int().nonnegative(),
        hot: z.array(z.tuple([z.string(), z.number().int().nonnegative()])).default([]),
        changed: z.array(z.tuple([Scope, z.number().int().nonnegative()]))
    })
    export type Snapshot = z.infer<typeof Snapshot>
}
