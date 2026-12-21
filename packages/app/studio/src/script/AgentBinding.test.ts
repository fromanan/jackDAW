import {describe, expect, it} from "vitest"
import {AgentBinding} from "./AgentBinding"

describe("agent project recovery", () => {
    const fixture = () => {
        const values = new Map<string, string>()
        return {
            getItem: (key: string) => values.get(key) ?? null,
            setItem: (key: string, value: string) => {values.set(key, value)},
            removeItem: (key: string) => {values.delete(key)}
        }
    }
    it.each(["", crypto.randomUUID()])("restores only the matching profile for revision %s", revision => {
        const storage = fixture()
        const binding = {profile: crypto.randomUUID(), id: crypto.randomUUID(), revision, baseline: "original"}
        AgentBinding.write(storage, binding)
        expect(AgentBinding.read(storage, crypto.randomUUID()).isEmpty()).toBe(true)
        expect(AgentBinding.read(storage, binding.profile).unwrap("binding")).toEqual(binding)
        expect(AgentBinding.read(fixture(), binding.profile).isEmpty()).toBe(true)
        AgentBinding.clear(storage)
        expect(AgentBinding.read(storage, binding.profile).isEmpty()).toBe(true)
    })
})
