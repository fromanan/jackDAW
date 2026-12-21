import {readFileSync} from "node:fs"
import {spawnSync} from "node:child_process"

const read = path => readFileSync("/snapshot/" + path, "utf8").trim()
const state = JSON.parse(read("control/state.json"))
const {slot} = JSON.parse(read("control/live.json"))
if (state.phase !== "stopped" || state.lastExit !== 0 || !state.lastSucceeded ||
    !["blue", "green"].includes(slot) || slot !== state.slot) {
    throw new Error("Stop the isolated project after a successful release before packaging")
}
const version = read(slot + "/.offline-version")
if (!/^[a-f0-9-]{36}$/.test(version)) {throw new Error("Invalid offline version")}
const index = read(slot + "/node_modules/.vite/opendaw-studio-bundled/" + version + "/index.html")
if (!index.includes('name="jackdaw-profile" content="local"')) {throw new Error("Expected a local Studio release")}
const result = spawnSync("tar", [
    "-cf", "-", "--hard-dereference", "--exclude=.git", "--exclude=.env*", "--exclude=.npmrc", "--exclude=*.pem",
    "--exclude=*.key", "--exclude=*.pfx", "--exclude=*.log", "--exclude=.vite-temp",
    "--transform=flags=r;s,^" + slot + ",seed/studio,;s,^src,seed/studio,;s,^mirror,seed/mirror,;" +
        "s,^cargo-registry,seed/cache/cargo-registry,;s,^control/install,seed/cache/install,",
    "-C", "/app", "Prepared.Dockerfile", "-C", "/snapshot", "src", "mirror", "control/install.sha256",
    "cargo-registry", slot + "/.offline-version", slot + "/node_modules/.vite/opendaw-studio-bundled/" + version
], {stdio: ["ignore", "inherit", "inherit"]})
if (result.status !== 0) {throw result.error ?? new Error("Release archive failed")}
