import {expect, it} from "vitest"
import {DevProviders} from "./DevProviders"

it("keeps outstanding calls on the old implementation and validates all methods before swapping", async () => {
    const pending = Promise.withResolvers<number>()
    const provider = {read: () => pending.promise, status: () => "original"}
    const active = provider.read()
    expect(() => DevProviders.replace(provider, {read: async () => 3})).toThrow("status")
    expect(provider.read()).toBe(active)
    DevProviders.replace(provider, {read: async () => 2, status: () => "new"})
    expect(await provider.read()).toBe(2)
    pending.resolve(1)
    expect(await active).toBe(1)
})
