import {isNull, Option, tryCatch} from "@opendaw/lib-std"
import {z} from "zod"

export namespace AgentBinding {
    const key = "jackdaw.agent.project"
    const schema = z.object({
        profile: z.uuid(), id: z.uuid(), revision: z.union([z.uuid(), z.literal("")]), baseline: z.string()
    })
    type Binding = z.infer<typeof schema>

    export const read = (storage: Pick<Storage, "getItem">, profile: string): Option<Binding> => {
        const result = tryCatch((): Option<Binding> => {
            const text = storage.getItem(key)
            return isNull(text) ? Option.None : Option.wrap(schema.parse(JSON.parse(text)))
        })
        if (result.status === "failure") {
            console.warn("Cannot recover the agent project binding", result.error)
            return Option.None
        }
        return result.value.flatMap(binding => binding.profile === profile ? Option.wrap(binding) : Option.None)
    }

    export const write = (storage: Pick<Storage, "setItem">, binding: Binding): void => {
        const result = tryCatch(() => storage.setItem(key, JSON.stringify(binding)))
        if (result.status === "failure") {console.warn("Cannot retain the agent project binding", result.error)}
    }

    export const clear = (storage: Pick<Storage, "removeItem">): void => storage.removeItem(key)
}
