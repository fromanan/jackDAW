{
    const boot = {failed: false}
    const prepare = async () => navigator.locks.request("jackdaw-update", {ifAvailable: true}, async lock => {
        if (!lock || !navigator.onLine) {return}
        const worker = "/agent-recovery.js"
        const existing = await navigator.serviceWorker.getRegistration("/")
        const owner = existing?.active ?? existing?.waiting ?? existing?.installing
        if (owner && owner.scriptURL !== new URL(worker, location.origin).href) {return}
        await navigator.serviceWorker.register(worker, {scope: "/", updateViaCache: "none"})
        await navigator.serviceWorker.ready
        const response = await fetch("/__jackdaw/manifest", {
            headers: {"X-Jackdaw": "offline"}, cache: "no-store", signal: AbortSignal.timeout(600000)
        })
        if (!response.ok) {throw new Error("Offline bundle unavailable")}
        const {base, paths} = await response.json()
        if (!/^\/__jackdaw\/[a-f0-9-]{36}\/$/.test(base) || !Array.isArray(paths)
            || !paths.includes(base + "index.html") || !paths.includes(base + "wasm-engine/wasm/engine.wasm")
            || !paths.every(path => path.startsWith(base))) {throw new Error("Invalid Studio snapshot")}
        await navigator.locks.request("jackdaw-offline", async () => {
            const cache = await caches.open("jackdaw-offline")
            const active = await (await cache.match("/__jackdaw/preferred"))?.text()
            if (active === base && await cache.match(base + "index.html")) {return}
            await cache.addAll(paths)
            await cache.put("/__jackdaw/current", new Response(base))
            await cache.put("/__jackdaw/preferred", new Response(base))
            console.info("Jackdaw ready offline", base)
            if (boot.failed) {await recover()}
        })
    })
    const recover = async () => {
        boot.failed = true
        if (runningBase || !navigator.serviceWorker.controller || !await caches.match("/__jackdaw/current")) {return}
        if (!document.getElementById("preloader")) {return}
        const url = new URL(location.href)
        url.searchParams.set("jackdaw-offline", "1")
        location.replace(url)
    }
    if (["localhost", "127.0.0.1"].includes(location.hostname) && navigator.serviceWorker
        && ["/", "/create"].includes(location.pathname)
        && !new URL(location.href).searchParams.has("dev")) {
        window.addEventListener("error", event => {
            if (event.target instanceof HTMLScriptElement && event.target.type === "module"
                || event.error instanceof SyntaxError && event.message.includes("requested module")) {recover()}
        }, true)
        window.addEventListener("studio-boot-offline", recover)
        const update = () => prepare().catch(error => console.warn("Could not update offline Studio", error))
        const start = () => {
            if (runningBase) {navigator.serviceWorker.controller?.postMessage({type: "jackdaw-prune", running: runningBase})}
            update()
            window.addEventListener("online", update)
            setInterval(update, 60000)
        }
        if (runningBase) {window.addEventListener("load", () => setTimeout(start, 1500), {once: true})}
        else {start()}
    }
}
