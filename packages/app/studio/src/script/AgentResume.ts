import {isDefined, isNull, tryCatch} from "@opendaw/lib-std"

export namespace AgentResume {
    const Key = "opendaw.local-agent.resume"
    const Worker = "/agent-recovery.js"
    const workspace = (path: string): boolean => path === "/" || path === "/create"

    export const matches = (saved: string, current: string, navigation: string): boolean =>
        navigation === "reload" && (saved === current || workspace(saved) && workspace(current))

    export const clear = (): void => {
        const cleared = tryCatch(() => sessionStorage.removeItem(Key))
        if (cleared.status === "failure") {console.warn("Could not clear agent reconnect", cleared.error)}
    }

    export const consume = (): boolean => {
        const saved = tryCatch(() => sessionStorage.getItem(Key))
        if (saved.status === "failure" || isNull(saved.value)) {return false}
        const navigation = performance.getEntriesByType("navigation")[0]
        if (navigation instanceof PerformanceNavigationTiming && matches(saved.value, location.pathname, navigation.type)) {
            return true
        }
        clear()
        return false
    }

    const install = async (): Promise<void> => {
        const registration = await navigator.serviceWorker.getRegistration("/")
        if (isDefined(registration)) {
            const worker = registration.active ?? registration.waiting ?? registration.installing
            if (worker?.scriptURL !== new URL(Worker, location.origin).href) {return}
        }
        await navigator.serviceWorker.register(Worker, {scope: "/", updateViaCache: "none"})
    }

    export const enable = (): void => {
        sessionStorage.setItem(Key, location.pathname)
        if (import.meta.env.DEV && ["localhost", "127.0.0.1"].includes(location.hostname)
            && isDefined(navigator.serviceWorker)) {
            install().catch(error => console.warn("Could not install offline Studio recovery", error))
        }
    }
}
