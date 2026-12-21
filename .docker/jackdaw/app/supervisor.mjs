import {execFile, spawn} from "node:child_process"
import {promisify} from "node:util"
import {releases} from "./releases.mjs"
import {scanSchedule} from "./idle.mjs"
import {publisher} from "./publisher.mjs"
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
const bundledPlayback = () => {
    const stamp = lstatSync(PLAYBACK + ".bundled", {throwIfNoEntry: false})
    return stamp && Date.now() - stamp.mtimeMs < 8000
}
const background = ["-n", "19", "ionice", "-c", "2", "-n", "7"]
const protectedPlayback = () => {
    if (state.vite !== "running" || !existsSync(PLAYBACK)) {return false}
    const age = Date.now() - lstatSync(PLAYBACK).mtimeMs
    return age >= 0 && age < 8000
}
const SEEDED = join(CONTROL, "src-seeded")
const STATE = join(CONTROL, "state.json")
const REQUEST = join(CONTROL, "rebuild.json")
const BUILD_LOG = join(CONTROL, "last-build.log")
const INSTALL_STAMP = join(CONTROL, "install.sha256")
const SEED = "/opt/seed"
const PORT = process.env.JACKDAW_PORT ?? "8082"
const SYNC_SECONDS = Math.max(1, Number(process.env.JACKDAW_SYNC_SECONDS ?? "2"))
const FILTER = "/app/sync.filter"
const STUDIO = "@opendaw/app-studio"
const concurrency = process.env.JACKDAW_BUILD_JOBS ?? "2"
if (!["1", "2"].includes(concurrency)) {throw new Error("JACKDAW_BUILD_JOBS must be 1 or 2")}

const eastern = (date = new Date()) => date.toLocaleString("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short"
})
const log = message => console.log(`[${eastern()}] ${message}`)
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
    slot: previous.slot, generation: randomUUID(), phase: "starting", port: Number(PORT), syncSeconds: SYNC_SECONDS,
    lastSync: null, lastSyncChanges: 0, installs: 0, builds: 0,
    lastExit: previous.lastExit ?? null, lastStarted: previous.lastStarted ?? null,
    lastFinished: previous.lastFinished ?? null, lastDurationSeconds: previous.lastDurationSeconds ?? null,
    lastSucceeded: previous.lastSucceeded ?? null, completedRequest: null, vite: "stopped"
}
const save = changes => {
    Object.assign(state, changes)
    writeJson(STATE, state)
}

const runtime = {stopping: false, child: null, wake: null}

const killGroup = (child, signal = "SIGTERM") => {
    if (child && child.exitCode === null && child.signalCode === null) {
        try {process.kill(-child.pid, signal)} catch {child.kill(signal)}
    }
}

const separate = process.env.JACKDAW_ROLE === "builder"
const serving = (separate ? publisher : releases)({work: WORK, port: PORT, playback: PLAYBACK, log, killGroup, save, protectedPlayback})
const onSignal = () => {
    runtime.stopping = true
    killGroup(runtime.child)
    serving.close()
    runtime.wake?.()
}
process.on("SIGTERM", onSignal)
process.on("SIGINT", onSignal)

// Runs one step into the build log; returns its exit code.
const step = (label, command, args, append = true, cwd = SRC) => new Promise(resolve => {
    const fd = openSync(BUILD_LOG, append ? "a" : "w")
    writeFileSync(fd, `[${eastern()}] ${label}: ${command} ${args.join(" ")}\n`)
    const child = spawn("nice", [...background, command, ...args], {
        cwd, detached: true, stdio: ["ignore", fd, fd],
        env: {...process.env, GOMAXPROCS: "1", RAYON_NUM_THREADS: "1", CARGO_BUILD_JOBS: "1"}
    })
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
const sync = async () => {
    if (!existsSync(join(CHECKOUT, "package.json"))) {
        throw new Error(`No checkout at ${CHECKOUT}; set JACKDAW_CHECKOUT in .env`)
    }
    mkdirSync(MIRROR, {recursive: true})
    mkdirSync(SRC, {recursive: true})
    const started = Date.now()
    const result = await promisify(execFile)("nice", [...background, "rsync",
        "-rlt", "--delete", "--itemize-changes", "--chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r",
        `--filter=merge ${FILTER}`, `${CHECKOUT}/`, `${MIRROR}/`
    ], {encoding: "utf8", maxBuffer: 64 * 1024 * 1024})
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
    if (!state.lastSync) {log(`Initial checkout sync: ${changed.length} files in ${Date.now() - started} ms`)}
    save({lastSync: eastern(), lastSyncChanges: changed.length})
    return changed
}

const lockHash = () => createHash("sha256")
    .update(readFileSync(join(SRC, "package-lock.json")))
    .update(readFileSync(join(SRC, "package.json")))
    .digest("hex")

const needsInstall = () => !existsSync(join(SRC, "node_modules"))
    || (existsSync(INSTALL_STAMP) ? readFileSync(INSTALL_STAMP, "utf8").trim() : "") !== lockHash()

const restore = async () => {
    if (existsSync(SEEDED) || !existsSync(join(SEED, "studio/.offline-version"))) {return}
    const started = Date.now()
    const copy = (from, to, ...options) => promisify(execFile)("nice", [...background, "rsync",
        "-a", ...options, join(SEED, from) + "/", to + "/"])
    await copy("mirror", MIRROR)
    await copy("studio", SRC, "--exclude=/.offline-version", "--exclude=.vite/")
    await copy("cache/cargo-registry", join(WORK, "cargo-registry"))
    writeFileSync(INSTALL_STAMP, readFileSync(join(SEED, "cache/install.sha256")))
    writeFileSync(SEEDED, eastern())
    log(`Restored checkout mirror, dependencies, Turbo and Rust caches in ${Date.now() - started} ms`)
}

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
const buildDependencies = async (fresh = true) => {
    const started = Date.now()
    save({phase: "building", lastStarted: eastern()})
    log(`Building the studio's dependencies (jobs=${concurrency})`)
    const code = await step("build", "npx", ["turbo", "run", "build", `--filter=${STUDIO}^...`,
        `--concurrency=${concurrency}`, "--output-logs=errors-only"], !fresh)
    const duration = Math.round((Date.now() - started) / 100) / 10
    const changes = {
        lastExit: code, lastFinished: eastern(), lastDurationSeconds: duration, builds: state.builds + 1
    }
    save(changes)
    const tail = readFileSync(BUILD_LOG, "utf8").trim().split("\n").slice(-3).map(line => `\n    ${line}`).join("")
    log(`Build exited ${code} after ${duration}s${tail}`)
    return code
}

const takeRequest = () => {
    const request = readJson(REQUEST)
    if (!request) {return null}
    rmSync(REQUEST, {force: true})
    return request.id ?? "unnamed"
}

const classify = changed => {
    const paths = changed.filter(path => !/^(?:plans|docs|scripts\/mcp)\/|\.(?:test|spec)\.tsx?$|^README\.md$/.test(path))
    if (paths.some(path => path === "package-lock.json" || path.endsWith("package.json"))) {return "install"}
    if (paths.some(path => !path.startsWith("packages/app/studio/"))) {return "build"}
    return paths.length > 0 ? "studio" : "none"
}

const update = async kind => {
    const installing = kind === "install" || needsInstall()
    if (installing && await install() !== 0) {return 1}
    if (runtime.stopping) {return 1}
    if (installing || kind === "build" || state.lastExit !== 0) {
        const code = await buildDependencies(!installing)
        if (code !== 0 || runtime.stopping) {return code || 1}
    }
    const active = separate ? await serving.current() : state.slot
    if (runtime.stopping) {return 1}
    const slot = active === "blue" ? "green" : "blue"
    save({phase: "publishing"})
    const copied = await step("snapshot", "rsync", ["-a", "--delete-excluded", "--exclude=/crates/target/",
        "--exclude=.turbo/", "--exclude=.vite/", "./", join(WORK, slot) + "/"])
    if (copied !== 0 || runtime.stopping) {return copied || 1}
    if (separate) {
        const version = randomUUID()
        const directory = join(WORK, slot)
        const bundled = await step("offline", process.execPath, ["dev/BundledStudio.mjs", "--offline", version],
            true, join(directory, "packages/app/studio"))
        if (bundled !== 0 || runtime.stopping) {return bundled || 1}
        const output = join(directory, "node_modules/.vite/opendaw-studio-bundled", version)
        if (!existsSync(join(output, "index.html")) || !existsSync(join(output, "wasm-engine/wasm/engine.wasm"))) {
            throw new Error("Incomplete offline bundle")
        }
        writeFileSync(join(directory, ".offline-version"), version)
    }
    if (await serving.promote(slot)) {return 0}
    log("Candidate failed readiness checks")
    return 1
}

const refresh = async (kind, request = null) => {
    const lastExit = await update(kind).catch(error => {
        log(error.stack ?? String(error))
        return 1
    })
    const succeeded = lastExit === 0
    save({phase: succeeded ? "serving" : "failed", lastExit, completedRequest: request,
        lastSucceeded: succeeded ? eastern() : state.lastSucceeded})
}

const waitTick = (milliseconds = SYNC_SECONDS * 1000) => new Promise(resolve => {
    const timer = setTimeout(resolve, milliseconds)
    runtime.wake = () => {
        clearTimeout(timer)
        resolve()
    }
})

const main = async () => {
    mkdirSync(CONTROL, {recursive: true})
    mkdirSync(join(WORK, "cargo-registry"), {recursive: true})
    save({})
    if (separate) {await serving.current()}
    else if (["blue", "green"].includes(state.slot)) {
        if (!await serving.promote(state.slot)) {log("Saved release failed readiness checks")}
    }
    save({phase: "syncing"})
    if (separate && WORK === "/work") {await restore()}
    const pending = new Set()
    const startup = {pending: true}
    const scans = scanSchedule(SYNC_SECONDS, () => existsSync(REQUEST))
    while (!runtime.stopping) {
        if (protectedPlayback() || state.phase === "failed") {await waitTick()}
        else {await scans.wait(waitTick, () => runtime.stopping)}
        if (runtime.stopping) {break}
        if (protectedPlayback() || (bundledPlayback() && !existsSync(REQUEST) && !startup.pending)) {
            await waitTick()
            continue
        }
        const changed = await sync().catch(error => {
            log(error.message)
            save({phase: "failed"})
            return null
        })
        if (!changed || runtime.stopping) {continue}
        const request = takeRequest()
        changed.forEach(path => pending.add(path))
        scans.observe(startup.pending || Boolean(request) || pending.size > 0)
        if (startup.pending || request) {
            startup.pending = false
            if (request && bundledPlayback()) {
                save({phase: "preparing"})
                await waitTick(3000)
                if (runtime.stopping) {break}
            }
            await refresh(classify([...pending]) === "install" ? "install" : "build", request)
            pending.clear()
        } else if (pending.size > 0 && changed.length === 0 && !protectedPlayback() && !bundledPlayback()) {
            // Wait for one quiet sync, so a checkout or multi-file save is handled once.
            const kind = classify([...pending])
            log(`${pending.size} changed files settled (${kind})`)
            pending.clear()
            if (kind !== "none") {await refresh(kind)}
        }
        if (!runtime.stopping && !existsSync(INSTALL_STAMP)) {
            pending.add("package-lock.json")
            await waitTick(30000)
        }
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
        serving.close()
        save({phase: "stopped", vite: "stopped"})
        log("Stopped")
    })
