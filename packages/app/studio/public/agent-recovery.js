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
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()))
self.addEventListener("fetch", event => {
    const request = event.request
    if (request.mode !== "navigate" || request.method !== "GET") {return}
    const url = new URL(request.url)
    if (url.origin !== self.location.origin || !["/", "/create"].includes(url.pathname)) {return}
    event.respondWith(fetch(request).then(response => response.status >= 500 ? unavailable() : response, unavailable))
})
