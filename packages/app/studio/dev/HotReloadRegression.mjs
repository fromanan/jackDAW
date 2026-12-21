import fs from "node:fs"
import {syncBuiltinESMExports} from "node:module"
import {createServer, loadConfigFromFile} from "vite"
import {spawn} from "node:child_process"
import {resolve} from "node:path"
import {mkdtempSync} from "node:fs"
import {tmpdir} from "node:os"
import {once} from "node:events"
import {browserPath, isolatedAudioArgs} from "../../../../scripts/mcp/browser.mjs"
const executable =
    process.env.CHROME_BIN ??
    [
        browserPath({...process.env, OPENDAW_TEST_BROWSER: "helium"}),
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ].find((file) => fs.existsSync(file))
if (!executable) throw Error("Set CHROME_BIN to a Chromium browser executable")
const profile = mkdtempSync(resolve(tmpdir(), "studio-reload-"))
try {
    delete process.env.JACKDAW_PLAYBACK_LEASE
    // Redirect only fixture reads inside this standalone Node process.
    const orig = fs.readFileSync,
        origAsync = fs.promises.readFile
    const files = {
        style: "src/ui/header/Header.sass",
        timeline: "src/ui/timeline/Timeline.tsx",
        change: "src/ui/header/TransportGroup.tsx",
        engine: "../../studio/core-wasm/dist/wasm/engine.wasm",
        worker: "../../studio/core/dist/workers-main.js",
    }
    const mirrors = new Map()
    for (const [name, path] of Object.entries(files)) {
        const copy = resolve(profile, name)
        fs.copyFileSync(path, copy)
        if (name === "worker") {
            const body = orig(copy, "utf8")
            if (!body.includes("decodeWav(")) throw Error("no decoder")
            fs.writeFileSync(copy, body.replace("decodeWav(", "oldMethod("))
        }
        mirrors.set(resolve(path), copy)
    }
    const mapped = (path) => (typeof path === "string" ? (mirrors.get(resolve(path)) ?? path) : path)
    fs.readFileSync = (path, ...args) => orig(mapped(path), ...args)
    fs.promises.readFile = (path, ...args) => origAsync(mapped(path), ...args)
    syncBuiltinESMExports()
    process.env.JACKDAW_VERBOSE = "0"
    const {config} = await loadConfigFromFile({command: "serve", mode: "development"})
    config.plugins = config.plugins.filter(
        (plugin) => plugin.name !== "generate-date-json" && plugin.name !== "jackdaw-offline",
    )
    let hold,
        passed = false,
        workerExecuted = false,
        started = 0
    // Serialized into the test document before Studio boots.
    const browser = async (strictAudio) => {
        const compile = WebAssembly.compileStreaming.bind(WebAssembly)
        let evidence = false,
            websockets = 0
        WebAssembly.compileStreaming = async (...args) => {
            const m = await compile(...args)
            if (WebAssembly.Module.customSections(m, "ABC").length) evidence = true
            return m
        }
        window.WebSocket = new Proxy(window.WebSocket, {
            construct(target, args) {
                if (args[1] === "vite-hmr") websockets++
                return Reflect.construct(target, args)
            },
        })
        const report = (message) => fetch("/__test?msg=" + encodeURIComponent(String(message).slice(0, 550)))
        console.error = (...args) => report(args.map(String).join(" "))
        performance.setResourceTimingBufferSize(15000)
        window.addEventListener("error", (event) => report(event.message))
        window.addEventListener("unhandledrejection", (event) => report(event.reason))
        const wait = async (label, attempts = 1200) => {
            for (let i = 0; i < attempts; i++) {
                if (label()) return
                await new Promise((done) => setTimeout(done, 100))
            }
            throw Error("timeout " + label)
        }
        try {
            await wait(() => window.__studio, 3600)
            const studio = window.__studio
            await fetch("/__start")
            await report("creating project")
            const {testAudioProject} = await import("/src/service/TestAudioProject.ts")
            await report("loading test clip")
            await Promise.race([
                testAudioProject(studio),
                new Promise((_, reject) => setTimeout(() => reject(Error("test sample timeout")), 130000)),
            ])
            await report("new project")
            await wait(() => studio.playbackReady.getValue())
            const profile = studio.projectProfileService.getValue().unwrap(),
                old = studio.engine.worklet.unwrap()
            const project = profile.project,
                bpm = project.timelineBox.bpm,
                original = bpm.getValue(),
                drops = () => studio.audioContext.playbackStats?.underrunEvents
            project.editing.modify(() => bpm.setValue(137))
            const verify = () => {
                if (
                    !profile.hasUnsavedChanges() ||
                    bpm.getValue() !== 137 ||
                    !studio.projectProfileService.getValue().contains(profile)
                )
                    throw Error("unsaved project lost")
            }
            verify()
            const {DevDiagnostics} = await import("/src/service/DevDiagnostics.ts")
            const meter = studio.audioContext.createAnalyser()
            meter.fftSize = 2048
            old.connect(meter)
            const pcm = new Float32Array(2048)
            const signal = () => {
                meter.getFloatTimeDomainData(pcm)
                return pcm.some((sample) => Math.abs(sample) > 0.001)
            }
            const {DevHot} = await import("/src/service/DevHot.ts")
            await report("context " + studio.audioContext.state)
            await studio.audioContext.resume()
            await report("audio running")
            studio.engine.play()
            await wait(() => studio.engine.isPlaying.getValue())
            const before = studio.engine.position.getValue()
            const header = document.querySelector("header[class*=Header]")
            await wait(signal)
            await report("playing dirty project BPM 137, nonzero PCM")
            await new Promise((done) => setTimeout(done, 3000))
            const baseline = drops()
            const interruptions = []
            const monitor = setInterval(() => {
                if (
                    !studio.engine.isPlaying.getValue() ||
                    !studio.engine.worklet.contains(old) ||
                    studio.audioContext.state !== "running"
                )
                    interruptions.push(studio.engine.position.getValue())
            }, 50)
            const check = async (label) => {
                verify()
                const position = studio.engine.position.getValue()
                await wait(() => signal() && studio.engine.position.getValue() !== position)
                if (interruptions.length) throw Error("transport interrupted at " + interruptions[0])
                if (strictAudio && drops() > baseline) throw Error("audio underrun during " + label)
                if (!studio.engine.isPlaying.getValue() || !studio.engine.worklet.contains(old))
                    throw Error("interrupted " + label)
                await report(label + " @" + studio.engine.position.getValue() + " drops " + drops())
            }
            studio.switchScreen("default")
            await wait(() =>
                Array.from(document.querySelectorAll("div[class*=Timeline]")).some((el) =>
                    /Timeline[a-f0-9]{4}\b/.test(el.className),
                ),
            )
            const timeline = Array.from(document.querySelectorAll("div[class*=Timeline]")).find((el) =>
                /Timeline[a-f0-9]{4}\b/.test(el.className),
            )
            await check("pre-change")
            await fetch("/__style")
            await wait(() => getComputedStyle(header).getPropertyValue("--reload-proof").trim() === "yes")
            await check("stylesheet updated in place")
            if (!timeline) throw Error("no timeline " + studio.layout.screen.getValue())
            await fetch("/__timeline")
            await new Promise((done) => setTimeout(done, 1600))
            const dismiss = [...document.querySelectorAll("dialog span")].find(
                (button) => button.textContent.trim() === "Not now",
            )
            if (dismiss) {
                if (!timeline.isConnected) throw Error("timeline replaced under dialog")
                dismiss.click()
                if (document.querySelector("dialog[open]"))
                    document.querySelector('dialog[open] input[type="button"]')?.click()
            }
            await wait(() => !timeline.isConnected)
            if (!header.isConnected) throw Error("header replaced with timeline")
            if (!globalThis.test_timeline) throw Error("timeline code stale")
            await check("timeline updated independently")
            await fetch("/__change")
            await wait(() => !header.isConnected)
            await wait(() => studio.engine.position.getValue() !== before)
            if (!studio.engine.worklet.contains(old)) throw Error("worklet changed early")
            if (!globalThis.test_change) throw Error("header code stale")
            await check("header replaced during playback")
            const chrome = document.querySelector("header[class*=Header]")
            await fetch("/__worker")
            await wait(() => DevDiagnostics.report().match(/workers r\d+ playing applied/))
            await check("worker changed " + DevDiagnostics.report())
            if (!chrome?.isConnected) throw Error("worker replaced header")
            const previousRevision = DevDiagnostics.state.revision
            await fetch("/__engine")
            await wait(() => DevDiagnostics.state.revision > previousRevision)
            await new Promise((done) => setTimeout(done, 3000))
            await check("engine pending")

            if (!studio.engine.worklet.contains(old)) throw Error("engine interrupted playback")
            clearInterval(monitor)
            if (evidence) throw Error("premature WASM swap")
            studio.engine.stop(true)
            await wait(() => studio.playbackReady.getValue() && !studio.engine.worklet.contains(old))
            if (!studio.projectProfileService.getValue().contains(profile)) throw Error("profile lost")
            verify()
            if (!chrome.isConnected) throw Error("engine replaced UI")
            await report("engine replaced, project retained " + DevDiagnostics.report())
            const resumed = studio.audioContext.createAnalyser()
            resumed.fftSize = pcm.length
            studio.engine.worklet.unwrap().connect(resumed)
            studio.engine.setPosition(0)
            studio.engine.play()
            await wait(() => {
                resumed.getFloatTimeDomainData(pcm)
                return (
                    studio.engine.isPlaying.getValue() &&
                    studio.engine.position.getValue() > 0 &&
                    pcm.some((sample) => Math.abs(sample) > 0.001)
                )
            })
            await report("resumed nonzero PCM drops=" + drops())
            studio.engine.stop(true)
            const {DevWorker} = await import("/src/service/DevWorker.ts")
            await DevWorker.reload()
            await report("worker ready")
            DevHot.request("frontend")
            await wait(() => /frontend r\d+ .*applied/.test(DevDiagnostics.report()))
            verify()
            await report("proof wasm=" + evidence + " ws=" + websockets + " drops=" + drops())
            if (!project.editing.undo() || bpm.getValue() !== original || !project.editing.redo())
                throw Error("undo/redo lost")
            verify()
            if (DevDiagnostics.state.refresh) throw Error(DevDiagnostics.report())
            if (!evidence || websockets) throw Error("missing WASM marker or unexpected Vite socket")
            await fetch("/__pass")
        } catch (error) {
            await report(String(error) + " " + error.stack)
        } finally {
            await fetch("/__done")
        }
    }
    config.plugins.push({
        name: "test-only",
        enforce: "pre",
        transform(code, id) {
            if (id.endsWith("/src/service/TestAudioProject.ts"))
                return code.replace("box.duration.setValue(PPQN.Bar * 4)", "box.duration.setValue(PPQN.Bar * 256)")
            if (id.endsWith("/src/boot.ts"))
                return code.replace("installCursors()", "installCursors(); window.__studio = service")
        },
        transformIndexHtml(html) {
            return html
                .replace(
                    "<head>",
                    "<head><script>(" +
                        browser.toString() +
                        ")(" +
                        process.argv.includes("--strict-audio") +
                        ")</script>",
                )
                .replace("</body>", '<img src="/__hold"></body>')
        },
        configureServer(server) {
            server.middlewares.use("/__start", (_req, res) => {
                started++
                if (started > 1) console.error("unexpected page reload")
                res.end()
            })
            server.middlewares.use("/__pass", (_req, res) => {
                passed = workerExecuted
                res.end()
            })
            server.middlewares.use("/__test", (req, res) => {
                console.log(new URL(req.url, "http://localhost").searchParams.get("msg"))
                res.end()
            })
            server.middlewares.use("/test/Drum.02.wav", (req, res) => {
                console.log("test audio request")
                const n = 44100 * 7,
                    buf = Buffer.alloc(44 + n * 2)
                buf.write("RIFF")
                buf.writeUInt32LE(36 + n * 2, 4)
                buf.write("WAVEfmt ", 8)
                buf.writeUInt32LE(16, 16)
                buf.writeUInt16LE(1, 20)
                buf.writeUInt16LE(1, 22)
                buf.writeUInt32LE(44100, 24)
                buf.writeUInt32LE(88200, 28)
                buf.writeUInt16LE(2, 32)
                buf.writeUInt16LE(16, 34)
                buf.write("data", 36)
                buf.writeUInt32LE(n * 2, 40)
                for (let i = 0; i < n; i++) buf.writeInt16LE(Math.sin((i * 440 * Math.PI) / 44100) * 7000, 44 + i * 2)
                res.setHeader("Content-Type", "audio/wav")
                res.end(buf)
            })
            server.middlewares.use("/__workerProof", (req, res) => {
                workerExecuted = true
                res.end()
            })
            for (const [name, path] of Object.entries(files)) {
                const file = resolve(path),
                    copy = mirrors.get(file)
                // Feed the real development change listener from the isolated file.
                const watcher = fs.watch(copy, () => server.watcher.emit("all", "change", file.replaceAll("\\", "/")))
                server.httpServer.on("close", () => watcher.close())
                server.middlewares.use("/__" + name, (req, res) => {
                    if (name === "worker") fs.copyFileSync(path, copy)
                    fs.appendFileSync(
                        copy,
                        name === "style"
                            ? "\ncomponent\n  --reload-proof: yes\n"
                            : name === "engine"
                              ? Buffer.from([0, 4, 3, 65, 66, 67])
                              : name === "worker"
                                ? "\n;fetch('/__workerProof')\n"
                                : "\n;globalThis.test_" + name + "=true\n",
                    )
                    console.log("edited", name)
                    res.end()
                })
            }
            server.middlewares.use("/__hold", (req, res) => {
                hold = res
                setTimeout(() => res.end(), 480000).unref()
            })
            server.middlewares.use("/__done", (req, res) => {
                res.end()
                hold?.end()
            })
        },
    })
    const server = await createServer({
        ...config,
        configFile: false,
        cacheDir: resolve(profile, "vite"),
        server: {
            ...config.server,
            host: "127.0.0.1",
            port: 0,
            https: undefined,
            open: false,
            watch: null,
            preTransformRequests: true,
        },
        logLevel: "error",
    })
    try {
        await server.listen()
        const child = spawn(
            executable,
            [
                "--headless",
                "--dump-dom",
                "--no-first-run",
                "--disable-extensions",
                "--no-default-browser-check",
                "--autoplay-policy=no-user-gesture-required",
                ...isolatedAudioArgs,
                "--user-data-dir=" + profile,
                server.resolvedUrls.local[0],
            ],
            {timeout: 540000, windowsHide: true, stdio: "ignore"},
        )
        const [code] = await once(child, "exit")
        if (code !== 0 || !passed || started !== 1) throw Error("Studio reload regression failed, browser exit " + code)
        console.log("PASS: playback, independent updates, WASM, unsaved project and undo/redo")
    } finally {
        await server.close()
    }
} finally {
    fs.rmSync(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 300})
}
