const offline = () => {
    if (!["/", "/create"].includes(sessionStorage.getItem("opendaw.local-agent.resume"))
        || performance.getEntriesByType("navigation")[0]?.type !== "reload") {return}
    document.body.textContent = "Waiting for the Studio development server to restart…"
    const probe = async () => {
        const ready = await fetch("/__opendaw-dev-revision", {cache: "no-store", signal: AbortSignal.timeout(4000)})
            .then(response => response.ok && response.json()).then(snapshot => snapshot.generation).catch(() => false)
        if (ready) {location.reload()} else {setTimeout(probe, 3000)}
    }
    setTimeout(probe, 3000)
}
const unavailable = () => new Response(
    `<!doctype html><meta charset="utf-8"><title>Studio offline</title><body>Studio is offline. Reload when the development server returns.<script>(${offline})()</script>`,
    {status: 503, headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
        "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp"}})
const currentBase = async cache => (await cache.match("/__jackdaw/current"))?.text()
const prune = async (source, running) => navigator.locks.request("jackdaw-offline", async () => {
    const windows = await self.clients.matchAll({includeUncontrolled: true, type: "window"})
    if (windows.some(client => client.id !== source.id)) {return}
    const cache = await caches.open("jackdaw-offline")
    const base = await currentBase(cache)
    if (!base || base !== running || base !== await (await cache.match("/__jackdaw/preferred"))?.text()) {return}
    const stale = (await cache.keys()).filter(request => {
        const path = new URL(request.url).pathname
        return path !== "/__jackdaw/current" && path !== "/__jackdaw/preferred" && !path.startsWith(base)
    })
    await Promise.all(stale.map(request => cache.delete(request)))
})
const snapshot = async (key = "/__jackdaw/current") => {
    const cache = await caches.open("jackdaw-offline")
    const base = await (await cache.match(key))?.text()
    if (!base) {return unavailable()}
    const page = await cache.match(base + "index.html", {ignoreVary: true})
    if (!page) {return unavailable()}
    return new Response(page.body, {headers: page.headers})
}
const publicAsset = async request => {
    const response = await fetch(request).catch(() => false)
    if (response && response.ok) {return response}
    const cache = await caches.open("jackdaw-offline")
    const base = await currentBase(cache)
    const cached = base && await cache.match(base + new URL(request.url).pathname.slice(1))
    return cached || response || Response.error()
}
const navigate = async request => {
    const url = new URL(request.url)
    if (url.hostname === "localhost" && !url.searchParams.has("dev")) {
        const cached = await snapshot("/__jackdaw/preferred").catch(error => console.warn("Cache unavailable", error))
        if (cached?.ok) {return cached}
    }
    const response = await fetch(request, {signal: AbortSignal.timeout(5000)}).catch(() => false)
    return response && response.status < 500 ? response : snapshot()
}
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()))
self.addEventListener("message", event => {
    if (event.data?.type === "jackdaw-prune") {event.waitUntil(prune(event.source, event.data.running))}
})
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()))
self.addEventListener("fetch", event => {
    const request = event.request
    if (request.method !== "GET") {return}
    const url = new URL(request.url)
    if (url.origin !== self.location.origin) {return}
    if (url.pathname.startsWith("/__jackdaw/") && url.pathname !== "/__jackdaw/manifest") {
        event.respondWith(caches.match(request, {cacheName: "jackdaw-offline", ignoreSearch: true, ignoreVary: true})
            .then(hit => hit ?? fetch(request)))
    } else if (url.pathname.startsWith("/images/") || ["/favicon.svg", "/favicon-live.svg", "/sponsors.json"].includes(url.pathname)) {
        event.respondWith(publicAsset(request))
    } else if (request.mode === "navigate" && ["/", "/create"].includes(url.pathname)) {
        event.respondWith(url.searchParams.has("jackdaw-offline") ? snapshot() : navigate(request))
    }
})
