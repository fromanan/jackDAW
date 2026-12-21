import {strict as assert} from "node:assert"
import {spawn} from "node:child_process"
import {once} from "node:events"
import {mkdirSync, mkdtempSync, readFileSync, unlinkSync, writeFileSync} from "node:fs"
import {setTimeout as delay} from "node:timers/promises"

const root = mkdtempSync("/tmp/jackdaw-")
const checkout = root + "/checkout"
const work = root + "/work"
mkdirSync(checkout + "/packages/app/studio", {recursive: true})
const write = (path, value) => writeFileSync(checkout + "/" + path, value)
write("package.json", "{}")
write("package-lock.json", "{}")
write("packages/app/studio/version", "first")
const split = process.argv.includes("--split")
mkdirSync(checkout + "/packages/app/studio/dev")
write("packages/app/studio/dev/BundledStudio.mjs", `
import {mkdirSync, writeFileSync} from "node:fs"
if (process.env.JACKDAW_ROLE !== "builder") {throw new Error("Unexpected build in live service")}
const out = "../../../node_modules/.vite/opendaw-studio-bundled/" + process.argv[3]
mkdirSync(out + "/wasm-engine/wasm", {recursive: true})
writeFileSync(out + "/index.html", "bundle")
writeFileSync(out + "/wasm-engine/wasm/engine.wasm", "engine")
`)
writeFileSync(root + "/npx", '#!/bin/sh\nsleep 2\ntest ! -f packages/broken\n', {mode: 0o755})
writeFileSync(root + "/npm", `#!/bin/sh
if [ "$1" = ci ]; then mkdir -p node_modules; exit 0; fi
exec node packages/server.mjs "$9"
`, {mode: 0o755})
write("packages/server.mjs", `
import {createServer} from "node:http"
import {readFileSync} from "node:fs"
const version = () => readFileSync("packages/app/studio/version", "utf8")
createServer((req, res) => {
    if (req.url.startsWith("/@fs/")) {return res.end(req.url)}
    if (req.url.endsWith(".wasm")) {
        res.setHeader("Content-Type", "application/wasm")
        return res.end(Buffer.from(version() === "bad" ? "deadbeef" : "0061736d01000000", "hex"))
    }
    res.setHeader("Content-Type", req.url === "/" || req.url.endsWith("/index.html") ? "text/html" : "text/javascript")
    res.end(version())
}).listen(Number(process.argv[2]), "127.0.0.1")
`)
const start = (script = "supervisor") => spawn(process.execPath, ["/app/" + script + ".mjs"], {stdio: "inherit", env: {
    JACKDAW_ROLE: split && script === "supervisor" ? "builder" : "live",
    ...process.env, JACKDAW_WORK: work, JACKDAW_CHECKOUT: checkout, JACKDAW_SYNC_SECONDS: "1", PATH: root + ":" + process.env.PATH
}})
const state = () => JSON.parse(readFileSync(work + "/control/state.json"))
const page = () => fetch("http://127.0.0.1:8082/").then(response => response.text())
const until = async predicate => {
    for (let attempt = 0; attempt < 160; attempt++) {
        if (await predicate()) {return}
        await delay(100)
    }
    assert.fail("Timed out waiting for " + predicate)
}
const stop = async child => {
    child.kill()
    await once(child, "exit")
}
const live = split ? start("runtime") : null
const ready = () => fetch("http://127.0.0.1:8082/__jackdaw-ready").then(response => response.status)
if (live) {
    await until(async () => await ready().catch(() => 0) === 503)
    const response = await fetch("http://127.0.0.1:8082/create", {headers: {"Sec-Fetch-Dest": "document"}})
    assert.equal(response.status, 200)
    assert.equal(response.headers.get("cache-control"), "no-store")
    assert.match(await response.text(), /__jackdaw-ready/)
    assert.equal((await fetch("http://127.0.0.1:8082/")).status, 503)
}
const initial = start()
await until(async () => await page().catch(() => "") === "first")
assert.equal(await ready(), 204)
write("packages/broken", "1")
write("packages/app/studio/version", "second")
await until(() => state().phase === "building")
assert.equal(await page(), "first")
await until(() => state().phase === "failed")
assert.equal(await page(), "first")
await stop(initial)
if (live) {assert.equal(await page(), "first")}
const restarted = start()
await until(async () => await page().catch(() => "") === "first")
await until(() => state().phase === "failed")
unlinkSync(checkout + "/packages/broken")
write("packages/app/studio/version", "bad")
await until(() => state().phase === "building")
await until(() => state().phase === "failed")
assert.equal(await page(), "first")
write("package-lock.json", "{ }")
write("packages/app/studio/version", "ready")
await until(async () => {
    const version = await page()
    assert.ok(["first", "ready"].includes(version))
    return version === "ready"
})
write("packages/app/studio/version", "latest")
await until(async () => await page() === "latest")
for (const directory of ["src", "blue", "green"]) {
    const response = await fetch(`http://127.0.0.1:8082/@fs/work/${directory}/packages/worker.js?v=2`)
    assert.equal(await response.text(), "/@fs/work/blue/packages/worker.js?v=2")
}
await stop(restarted)
if (live) {await stop(live)}
console.log("Release handoff passed")
