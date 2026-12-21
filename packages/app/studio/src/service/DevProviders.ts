import {isAbsent, isDefined} from "@opendaw/lib-std"

export namespace DevProviders {
    const methods = (owner: object) => Object.getOwnPropertyNames(owner).filter(key =>
        key !== "constructor" && typeof Object.getOwnPropertyDescriptor(owner, key)?.value === "function")

    export const replace = (current: object, candidate: object): void => {
        if (isAbsent(candidate) || isAbsent(current) || typeof current !== typeof candidate) {
            throw new Error("Missing or incompatible reload provider")
        }
        const keys = methods(current)
        const check = (before: object, after: object, names: ReadonlyArray<string>) => {
            for (const key of names) {
                const old = Object.getOwnPropertyDescriptor(before, key)
                const next = Object.getOwnPropertyDescriptor(after, key)
                if (!old?.writable || typeof next?.value !== "function" || old.value.length !== next.value.length) {
                    throw new Error("Incompatible provider method " + key)
                }
            }
        }
        if (typeof current === "function" && typeof candidate === "function") {
            check(current.prototype, candidate.prototype, methods(current.prototype))
        }
        check(current, candidate, keys)
        if (keys.length === 0) {throw new Error("No reloadable provider methods")}
        for (const key of keys) {
            const descriptor = Object.getOwnPropertyDescriptor(candidate, key)
            if (isDefined(descriptor)) {Object.defineProperty(current, key, descriptor)}
        }
    }
}
