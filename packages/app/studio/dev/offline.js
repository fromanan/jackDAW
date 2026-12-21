{
    const boot = {failed: false, started: false, stale: false, recovering: false}
    const manifest = async prefix => {
        const response = await fetch(prefix + "manifest", {
            headers: {"X-Jackdaw": "offline"}, cache: "no-store", signal: AbortSignal.timeout(600000)
        })
        if (!response.ok) {throw new Error("Offline bundle unavailable")}
        const {base, paths} = await response.json()
        if (!/^\/__jackdaw\/[a-f0-9-]{36}\/$/.test(base) || !Array.isArray(paths)
            || prefix !== "/__jackdaw/" && prefix !== base
            || !paths.includes(base + "index.html") || !paths.includes(base + "wasm-engine/wasm/engine.wasm")
            || !paths.every(path => path.startsWith(base))) {throw new Error("Invalid Studio snapshot")}
        return {base, paths}
    }
    const install = async (cache, {base, paths}) => {
        const batchSize = 4
        if (paths.length <= batchSize) {return cache.addAll(paths)}
        const index = base + "index.html"
        const cached = new Set((await cache.keys()).map(request => new URL(request.url).pathname))
        const pending = paths.filter(path => path !== index && !cached.has(path))
        for (let offset = 0; offset < pending.length; offset += batchSize) {
            await cache.addAll(pending.slice(offset, offset + batchSize))
        }
        await cache.addAll([index])
    }
    const prepare = async () => navigator.locks.request("jackdaw-update", {ifAvailable: !runningBase}, async lock => {
        if (!lock || !navigator.onLine) {return}
        const worker = "/agent-recovery.js"
        const existing = await navigator.serviceWorker.getRegistration("/")
        const owner = existing?.active ?? existing?.waiting ?? existing?.installing
        if (owner && owner.scriptURL !== new URL(worker, location.origin).href) {return}
        await navigator.serviceWorker.register(worker, {scope: "/", updateViaCache: "none"})
        await navigator.serviceWorker.ready
        const {base, paths} = await manifest("/__jackdaw/")
        await navigator.locks.request("jackdaw-offline", async () => {
            const cache = await caches.open("jackdaw-offline")
            const active = await (await cache.match("/__jackdaw/preferred"))?.text()
            if (runningBase && runningBase !== base && !await cache.match(runningBase + "index.html")) {
                const running = await manifest(runningBase)
                await install(cache, running)
            }
            const installed = await cache.match(base + "index.html")
            if (active === base && installed && await (await cache.match("/__jackdaw/current"))?.text() === base) {return}
            if (!installed) {await install(cache, {base, paths})}
            await cache.put("/__jackdaw/current", new Response(base))
            await cache.put("/__jackdaw/preferred", new Response(base))
            console.info("Jackdaw ready offline", base)
            if (boot.failed) {await recover()}
        })
    })
    const recover = async () => {
        boot.failed = true
        if (runningBase || boot.recovering || !document.getElementById("preloader")) {return}
        if (navigator.serviceWorker.controller && await caches.match("/__jackdaw/current")) {
            if (boot.recovering || !document.getElementById("preloader")) {return}
            boot.recovering = true
            const url = new URL(location.href)
            url.searchParams.set("jackdaw-offline", "1")
            location.replace(url)
            return
        }
        const key = "jackdaw.moduleRetry"
        if (!boot.stale || !navigator.onLine || boot.recovering || !document.getElementById("preloader")) {return}
        if (Date.now() - Number(sessionStorage.getItem(key)) < 120000) {return}
        sessionStorage.setItem(key, String(Date.now()))
        boot.recovering = true
        console.warn("Retrying Studio after a module returned HTTP 504")
        location.reload()
    }
    if (["localhost", "127.0.0.1"].includes(location.hostname) && navigator.serviceWorker
        && ["/", "/create"].includes(location.pathname)
        && !new URL(location.href).searchParams.has("dev")) {
        const update = () => prepare().catch(error => console.warn("Could not update offline Studio", error))
        const start = () => {
            if (boot.started || boot.recovering) {return}
            boot.started = true
            if (runningBase) {navigator.serviceWorker.controller?.postMessage({type: "jackdaw-prune", running: runningBase})}
            update()
            window.addEventListener("online", update)
            window.addEventListener("focus", update)
            setInterval(update, 60000)
        }
        const inspect = entries => {
            if (entries.some(entry => entry.responseStatus === 504 && entry.name.startsWith(location.origin + "/")
                && /\.m?js(?:\?|$)/.test(entry.name))) {boot.stale = true}
        }
        const observer = !runningBase && typeof PerformanceObserver === "function"
            ? new PerformanceObserver(list => inspect(list.getEntries())) : null
        observer?.observe({type: "resource", buffered: true})
        const failed = () => {
            if (boot.failed || !document.getElementById("preloader")) {return}
            inspect(observer?.takeRecords() ?? [])
            observer?.disconnect()
            recover().catch(error => console.warn("Could not recover Studio", error)).finally(start)
        }
        window.addEventListener("error", event => {
            if (event.target instanceof HTMLScriptElement && event.target.type === "module"
                || event.error instanceof SyntaxError && event.message.includes("requested module")) {failed()}
        }, true)
        window.addEventListener("studio-boot-offline", failed, {once: true})
        const settled = () => {
            observer?.disconnect()
            setTimeout(start, 1500)
        }
        window.addEventListener("studio-boot-ready", settled, {once: true})
        window.addEventListener("load", () => {
            if (!boot.started) {setTimeout(settled, 15000)}
        }, {once: true})
    }
}
