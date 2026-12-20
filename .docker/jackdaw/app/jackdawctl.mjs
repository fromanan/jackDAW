// Rebuild and status for the Jackdaw container.
//
//   docker compose exec jackdaw rebuild            sync, rebuild the dependencies, restart Vite, and wait
//   docker compose exec jackdaw rebuild --no-wait  only queue the rebuild
//   docker compose exec jackdaw jackdaw-status
import {randomUUID} from "node:crypto"
import {readFileSync, renameSync, writeFileSync} from "node:fs"
import {join} from "node:path"

const CONTROL = join(process.env.JACKDAW_WORK ?? "/work", "control")
const STATE = join(CONTROL, "state.json")
const REQUEST = join(CONTROL, "rebuild.json")
const BUILD_LOG = join(CONTROL, "last-build.log")

const load = path => {
    try {return JSON.parse(readFileSync(path, "utf8"))} catch {return null}
}

const status = () => {
    const state = load(STATE)
    if (!state) {
        console.log("Worker has not started.")
        return 1
    }
    const parts = [`${state.phase}`, `vite ${state.vite} on ${state.port}`,
        `sync every ${state.syncSeconds}s, last ${state.lastSync ?? "never"} (${state.lastSyncChanges} changed)`]
    if (state.lastFinished) {
        parts.push(`last build ${state.lastFinished} exit ${state.lastExit} in ${state.lastDurationSeconds}s`)
    }
    console.log(parts.join(" | "))
    return 0
}

const rebuild = async args => {
    const state = load(STATE)
    if (!state || state.phase === "stopped") {
        console.log("Worker is not running.")
        return 1
    }
    const id = randomUUID()
    const pending = join(CONTROL, `${id}.pending`)
    writeFileSync(pending, JSON.stringify({id}))
    renameSync(pending, REQUEST)
    if (args.includes("--no-wait")) {
        console.log("Rebuild requested.")
        return 0
    }
    console.log("Rebuild requested; waiting for it to finish (Ctrl+C stops waiting, not the build).")
    for (; ;) {
        const current = load(STATE) ?? {}
        if (current.completedRequest === id) {
            const lines = readFileSync(BUILD_LOG, "utf8").trim().split("\n")
            console.log(lines.slice(-8).join("\n"))
            console.log(`Exit ${current.lastExit} after ${current.lastDurationSeconds}s.`)
            return current.lastExit === 0 ? 0 : 1
        }
        if (current.phase === "stopped") {
            console.log("Worker stopped before the rebuild finished.")
            return 1
        }
        await new Promise(resolve => setTimeout(resolve, 1000))
    }
}

const [command = "status", ...rest] = process.argv.slice(2)
if (command === "status") {
    process.exitCode = status()
} else if (command === "rebuild") {
    process.exitCode = await rebuild(rest)
} else {
    console.log("Usage: jackdawctl.mjs status | rebuild [--no-wait]")
    process.exitCode = 2
}
