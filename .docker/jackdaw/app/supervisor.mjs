// Container worker for the Jackdaw (openDAW Studio) dev server.
//
// Does what run-server.bat does on Windows, from a Linux copy of the checkout:
// syncs the read-only checkout (/checkout) into the volume (/work/mirror, then
// the changed files into /work/src with LF line endings), installs
// with npm ci when the lockfile changes, builds the studio's dependencies with
// turbo (TypeScript packages and the Rust/WASM engine), then runs the same Vite
// dev server. A sync loop copies edits in every few seconds: studio edits reach
// Vite's watcher directly, edits elsewhere rebuild the dependencies (turbo
// caches what did not change), and a lockfile change reinstalls and restarts.
import {spawn, spawnSync} from "node:child_process"
import {createHash, randomUUID} from "node:crypto"
import {
    closeSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync
} from "node:fs"
import {dirname, join, relative} from "node:path"

const CHECKOUT = process.env.JACKDAW_CHECKOUT ?? "/checkout"
const WORK = process.env.JACKDAW_WORK ?? "/work"
const MIRROR = join(WORK, "mirror")
const SRC = join(WORK, "src")
const CONTROL = join(WORK, "control")
const PLAYBACK = join(CONTROL, "playback")
const protectedPlayback = () => {
    if (!runtime.vite || !existsSync(PLAYBACK)) {return false}
    const age = Date.now() - lstatSync(PLAYBACK).mtimeMs
    return age >= 0 && age < 8000
}
const SEEDED = join(CONTROL, "src-seeded")
const STATE = join(CONTROL, "state.json")
const REQUEST = join(CONTROL, "rebuild.json")
const BUILD_LOG = join(CONTROL, "last-build.log")
const INSTALL_STAMP = join(CONTROL, "install.sha256")
const PORT = process.env.JACKDAW_PORT ?? "8082"
const SYNC_SECONDS = Math.max(1, Number(process.env.JACKDAW_SYNC_SECONDS ?? "2"))
const FILTER = "/app/sync.filter"
const STUDIO = "@opendaw/app-studio"

const eastern = (date = new Date()) => date.toLocaleString("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short"
})
const log = message => console.log(`[${eastern()}] ${message}`)
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const readJson = path => {
    try {return JSON.parse(readFileSync(path, "utf8"))} catch {return null}
}
const writeJson = (path, value) => {
    const pending = join(CONTROL, `${randomUUID()}.pending`)
    writeFileSync(pending, JSON.stringify(value, null, 1))
    renameSync(pending, path)
}

const previous = readJson(STATE) ?? {}
const state = {
    generation: randomUUID(), phase: "starting", port: Number(PORT), syncSeconds: SYNC_SECONDS,
    lastSync: null, lastSyncChanges: 0, installs: 0, builds: 0,
    lastExit: previous.lastExit ?? null, lastStarted: previous.lastStarted ?? null,
    lastFinished: previous.lastFinished ?? null, lastDurationSeconds: previous.lastDurationSeconds ?? null,
    lastSucceeded: previous.lastSucceeded ?? null, completedRequest: null, vite: "stopped"
}
const save = changes => {
    Object.assign(state, changes)
    writeJson(STATE, state)
}

const runtime = {stopping: false, child: null, vite: null, wake: null}

const killGroup = (child, signal = "SIGTERM") => {
    if (child && child.exitCode === null && child.signalCode === null) {
        try {process.kill(-child.pid, signal)} catch {child.kill(signal)}
    }
}

const onSignal = () => {
    runtime.stopping = true
    killGroup(runtime.child)
    killGroup(runtime.vite)
    runtime.wake?.()
}
process.on("SIGTERM", onSignal)
process.on("SIGINT", onSignal)

// Runs one step into the build log; returns its exit code.
const step = (label, command, args, append = true) => new Promise(resolve => {
    const fd = openSync(BUILD_LOG, append ? "a" : "w")
    writeFileSync(fd, `[${eastern()}] ${label}: ${command} ${args.join(" ")}\n`)
    const child = spawn("nice", ["-n", "10", command, ...args], {cwd: SRC, detached: true, stdio: ["ignore", fd, fd]})
    runtime.child = child
    child.on("exit", (code, signal) => {
        runtime.child = null
        closeSync(fd)
        resolve(code ?? (signal ? 128 : 1))
    })
})

// A text file (no NUL in its first 8 KB) gets LF line endings: the Windows checkout
// uses core.autocrlf, and sh refuses CRLF build scripts.
const copyToSrc = path => {
    const from = join(MIRROR, path)
    const to = join(SRC, path)
    if (!existsSync(from)) {
        rmSync(to, {force: true, recursive: true})
        return
    }
    if (!lstatSync(from).isFile()) {return}
    mkdirSync(dirname(to), {recursive: true})
    const bytes = readFileSync(from)
    const text = !bytes.subarray(0, 8192).includes(0)
    writeFileSync(to, text ? Buffer.from(bytes.toString("latin1").replace(/\r\n/g, "\n"), "latin1") : bytes)
}

// Mirrors the checkout exactly (rsync), then copies only what changed into the build tree,
// so files the build regenerates there are not reverted on every sync. Returns the changed paths.
const sync = () => {
    mkdirSync(MIRROR, {recursive: true})
    mkdirSync(SRC, {recursive: true})
    const result = spawnSync("rsync", [
        "-rlt", "--delete", "--itemize-changes", "--chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r",
        `--filter=merge ${FILTER}`, `${CHECKOUT}/`, `${MIRROR}/`
    ], {encoding: "utf8", maxBuffer: 64 * 1024 * 1024})
    if (result.status !== 0) {
        throw new Error(`rsync exited ${result.status}: ${result.stderr.trim()}`)
    }
    const seeded = existsSync(SEEDED)
    const changed = seeded
        ? result.stdout.split("\n")
            .map(line => line.trimEnd())
            .filter(line => line.length > 0 && !line.endsWith("/"))
            .map(line => line.replace(/^\S+\s+/, ""))
            .filter(path => path.length > 0)
        : readdirSync(MIRROR, {recursive: true, withFileTypes: true})
            .filter(entry => entry.isFile())
            .map(entry => relative(MIRROR, join(entry.parentPath, entry.name)))
    changed.forEach(copyToSrc)
    if (!seeded) {writeFileSync(SEEDED, eastern())}
    save({lastSync: eastern(), lastSyncChanges: changed.length})
    return changed
}

const lockHash = () => createHash("sha256")
    .update(readFileSync(join(SRC, "package-lock.json")))
    .update(readFileSync(join(SRC, "package.json")))
    .digest("hex")

const needsInstall = () => !existsSync(join(SRC, "node_modules"))
    || (existsSync(INSTALL_STAMP) ? readFileSync(INSTALL_STAMP, "utf8").trim() : "") !== lockHash()

const install = async () => {
    save({phase: "installing"})
    log("npm ci")
    rmSync(INSTALL_STAMP, {force: true})
    const code = await step("install", "npm", ["ci"], false)
    if (code === 0) {
        writeFileSync(INSTALL_STAMP, lockHash())
        save({installs: state.installs + 1})
    }
    log(`npm ci exited ${code}`)
    return code
}

// Builds every workspace package the studio depends on, as `npm run build` would before run-server.bat.
const buildDependencies = async (request = null, fresh = true) => {
    const started = Date.now()
    save({phase: "building", lastStarted: eastern()})
    log("Building the studio's dependencies")
    const code = await step("build", "npx", ["turbo", "run", "build", `--filter=${STUDIO}^...`,
        "--output-logs=errors-only"], !fresh)
    const duration = Math.round((Date.now() - started) / 100) / 10
    const changes = {
        lastExit: code, lastFinished: eastern(), lastDurationSeconds: duration, builds: state.builds + 1
    }
    if (code === 0) {changes.lastSucceeded = eastern()}
    if (request) {changes.completedRequest = request}
    save(changes)
    const tail = readFileSync(BUILD_LOG, "utf8").trim().split("\n").slice(-3).map(line => `\n    ${line}`).join("")
    log(`Build exited ${code} after ${duration}s${tail}`)
    return code
}

const startVite = () => {
    if (runtime.stopping || runtime.vite) {return}
    log(`Starting the Vite dev server on port ${PORT}`)
    const vite = spawn("npm", ["run", "dev", "--workspace", STUDIO, "--",
        "--host", "0.0.0.0", "--port", PORT, "--strictPort"], {cwd: SRC, detached: true, stdio: "inherit",
            env: {...process.env, JACKDAW_PLAYBACK_LEASE: PLAYBACK}})
    runtime.vite = vite
    save({vite: "running"})
    vite.on("exit", (code, signal) => {
        // stopVite clears runtime.vite first, so only an unexpected exit restarts.
        if (runtime.vite !== vite) {return}
        runtime.vite = null
        if (!runtime.stopping) {
            log(`Vite exited (${code ?? signal}); restarting in 3s`)
            save({vite: "restarting"})
            setTimeout(startVite, 3000)
        }
    })
}

const stopVite = async () => {
    const vite = runtime.vite
    if (!vite) {return}
    runtime.vite = null
    killGroup(vite)
    const exited = new Promise(resolve => vite.once("exit", resolve))
    const timeout = sleep(10000).then(() => killGroup(vite, "SIGKILL"))
    await Promise.race([exited, timeout])
    save({vite: "stopped"})
}

const takeRequest = () => {
    const request = readJson(REQUEST)
    if (!request) {return null}
    rmSync(REQUEST, {force: true})
    return request.id ?? "unnamed"
}

// install > build > none: what a batch of changed paths needs.
const classify = paths => {
    if (paths.some(path => path === "package-lock.json" || path.endsWith("package.json"))) {return "install"}
    if (paths.some(path => !path.startsWith("packages/app/studio/"))) {return "build"}
    return "none"
}

const refresh = async (kind, request = null) => {
    if (kind === "install" || needsInstall()) {
        await stopVite()
        if (await install() !== 0) {
            if (request) {save({lastExit: 1, completedRequest: request})}
            return
        }
        await buildDependencies(request, false)
        startVite()
        return
    }
    if (kind === "build" || request) {
        await buildDependencies(request)
        if (request) {
            await stopVite()
            startVite()
        }
    }
}

const waitTick = () => new Promise(resolve => {
    const timer = setTimeout(resolve, SYNC_SECONDS * 1000)
    runtime.wake = () => {
        clearTimeout(timer)
        resolve()
    }
})

const main = async () => {
    mkdirSync(CONTROL, {recursive: true})
    mkdirSync(join(WORK, "cargo-registry"), {recursive: true})
    rmSync(REQUEST, {force: true})
    save({})
    if (!existsSync(join(CHECKOUT, "package.json"))) {
        throw new Error(`No checkout at ${CHECKOUT}; set JACKDAW_CHECKOUT in .env`)
    }
    save({phase: "syncing"})
    log(`Syncing ${CHECKOUT} into ${SRC}`)
    const first = sync()
    log(`Initial sync: ${first.length} files changed`)
    for (let attempt = 1; !runtime.stopping && needsInstall(); attempt++) {
        if (await install() === 0) {break}
        if (attempt === 3) {
            save({phase: "failed"})
            throw new Error("npm ci failed 3 times; see /work/control/last-build.log")
        }
        log(`npm ci attempt ${attempt} failed; retrying in 30s`)
        await sleep(30000)
    }
    if (!runtime.stopping) {await buildDependencies(null, state.installs === 0)}
    startVite()
    save({phase: "serving"})
    const pending = new Set()
    while (!runtime.stopping) {
        await waitTick()
        if (runtime.stopping) {break}
        if (protectedPlayback()) {continue}
        const request = takeRequest()
        const changed = sync()
        changed.forEach(path => pending.add(path))
        if (request) {
            log("Rebuild requested")
            await refresh(classify([...pending]), request)
            pending.clear()
        } else if (pending.size > 0 && changed.length === 0 && !protectedPlayback()) {
            // Wait for one quiet sync, so a checkout or multi-file save is handled once.
            const kind = classify([...pending])
            log(`${pending.size} changed files settled (${kind})`)
            pending.clear()
            await refresh(kind)
        }
        if (!runtime.stopping) {save({phase: "serving"})}
    }
}

main()
    .catch(error => {
        log(error.stack ?? String(error))
        process.exitCode = 1
    })
    .finally(async () => {
        runtime.stopping = true
        killGroup(runtime.child)
        await stopVite()
        save({phase: "stopped", vite: "stopped"})
        log("Stopped")
    })
