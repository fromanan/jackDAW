import {mkdtemp, rm} from "node:fs/promises"
import {join, resolve} from "node:path"
import {createServer, loadConfigFromFile} from "vite"

const measure = async (browser, directory, round) => {
    process.env.JACKDAW_LOG_DIR = directory
    const {config} = await loadConfigFromFile({command: "serve", mode: "development"})
    const counts = {requests: 0, modules: 0, optimized: 0, failed: 0}
    const started = performance.now()
    const server = await createServer({
        ...config, configFile: false, cacheDir: directory,
        server: {...config.server, host: "127.0.0.1", port: 0, https: false, open: false,
            fs: {...config.server.fs, allow: [...config.server.fs.allow, directory]}},
        plugins: [{
            name: "measure-local-startup", enforce: "pre",
            configureServer(server) {
                server.middlewares.use((request, response, next) => {
                    const path = request.url.split("?")[0]
                    if (request.method === "GET") {
                        counts.requests++
                        if (request.headers["sec-fetch-dest"] === "script") {counts.modules++}
                        if (path.includes("/deps/")) {counts.optimized++}
                        response.once("finish", () => {
                            if (response.statusCode >= 400) {counts.failed++}
                        })
                    }
                    next()
                })
            }
        }, ...config.plugins.filter(plugin => !["generate-date-json", "jackdaw-offline"].includes(plugin.name))]
    })
    const context = await browser.newContext()
    await (async () => {
        await server.listen()
        const listenMs = Math.round(performance.now() - started)
        const page = await context.newPage()
        page.setDefaultTimeout(150000)
        page.on("pageerror", error => console.error(error.message.slice(0, 240)))
        await page.addInitScript(() => {
            performance.setResourceTimingBufferSize(10000)
            for (const phase of ["module", "ready", "failed"]) {
                window.addEventListener("studio-boot-" + phase, () => performance.mark("bench-" + phase), {once: true})
            }
        })
        for (const state of ["cold", "warm", "warm"]) {
            for (const key of Object.keys(counts)) {counts[key] = 0}
            if (state === "cold") {await page.goto(server.resolvedUrls.local[0] + "?dev=1", {waitUntil: "commit"})}
            else {await page.reload({waitUntil: "commit"})}
            await page.waitForFunction(() => performance.getEntriesByName("bench-ready").length ||
                performance.getEntriesByName("bench-failed").length || document.querySelector("#preloader.failed"))
            const metrics = await page.evaluate(() => ({
                profile: document.querySelector('meta[name="jackdaw-profile"]')?.content,
                moduleMs: Math.round(performance.getEntriesByName("bench-module")[0]?.startTime),
                readyMs: Math.round(performance.getEntriesByName("bench-ready")[0]?.startTime)
            }))
            console.log("BENCH", JSON.stringify({round, state, listenMs, ...counts, ...metrics}))
            if (metrics.profile !== "local" || !metrics.readyMs) {throw new Error("Studio did not reach local ready")}
        }
    })().finally(() => context.close().finally(() => server.close()))
}

export const StartupBenchmark = {
    async run(browser, rounds = 3) {
        process.env.JACKDAW_PROFILE = "local"
        process.env.JACKDAW_VERBOSE = "1"
        for (let round = 1; round <= rounds; round++) {
            const directory = await mkdtemp(join(resolve("../../../node_modules"), ".jackdaw-bench-"))
            await measure(browser, directory, round).finally(() =>
                rm(directory, {recursive: true, force: true, maxRetries: 5, retryDelay: 300}))
        }
    }
}
