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
    res.setHeader("Content-Type", req.url === "/" ? "text/html" : "text/javascript")
    res.end(version())
}).listen(Number(process.argv[2]), "127.0.0.1")
`)
const start = () => spawn(process.execPath, ["/app/supervisor.mjs"], {stdio: "inherit", env: {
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
const initial = start()
await until(async () => await page().catch(() => "") === "first")
write("packages/broken", "1")
write("packages/app/studio/version", "second")
await until(() => state().phase === "building")
assert.equal(await page(), "first")
await until(() => state().phase === "failed")
assert.equal(await page(), "first")
await stop(initial)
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
console.log("Release handoff passed")
