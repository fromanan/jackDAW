(() => {
    const page = __BOOT_REQUEST__ || Number(performance.getEntriesByType("navigation")[0]?.serverTiming
        ?.find(entry => entry.name === "jackdaw")?.description || 0)
    const listeners = new AbortController()
    const options = {signal: listeners.signal, capture: true}
    const seen = new Set()
    const report = (event, error) => {
        if (seen.has(event)) {return}
        seen.add(event)
        const elapsed = Math.round(performance.now())
        const kind = ["Error", "TypeError", "SyntaxError", "RangeError", "AbortError", "NetworkError", "SecurityError"]
            .find(name => error?.name === name) ?? "none"
        console.info(`[Jackdaw] page #${page} ${event} +${elapsed}ms ${kind}`)
        if (page && !navigator.sendBeacon?.(`/__jackdaw-boot?${page}&${event}&${elapsed}&${kind}`)) {
            console.warn("[Jackdaw] Boot report not queued")
        }
    }
    const timer = setTimeout(() => report("slow"), 15000)
    const finish = event => {
        clearTimeout(timer)
        listeners.abort()
        report(event)
    }
    window.addEventListener("error", event => {
        if (event.target instanceof HTMLScriptElement && event.target.type === "module") {finish("script")}
        else if (event.error) {report("exception", event.error)}
    }, options)
    window.addEventListener("unhandledrejection", event => report("rejection", event.reason), options)
    window.addEventListener("studio-boot-module", () => report("module"), options)
    window.addEventListener("studio-boot-error", event => report("exception", event.detail), options)
    window.addEventListener("studio-boot-offline", () => report("offline"), options)
    window.addEventListener("studio-boot-failed", () => finish("failed"), options)
    window.addEventListener("studio-boot-ready", () => finish("ready"), options)
    window.addEventListener("pagehide", () => finish("left"), options)
    if (!window.crossOriginIsolated) {finish("isolated-error")}
    else {report("start")}
})()
