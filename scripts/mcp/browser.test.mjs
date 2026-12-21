import {test} from "node:test"
import assert from "node:assert/strict"
import {once} from "node:events"
import {existsSync} from "node:fs"
import {mkdtemp, readdir, rmdir} from "node:fs/promises"
import {createServer} from "node:http"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {browserPath, startBrowserWorker} from "./browser.mjs"

test("Edge requires an explicit selection", () => {
    assert.equal(browserPath({LOCALAPPDATA: "local"}), join("local", "imput", "Helium", "Application", "chrome.exe"))
    assert.match(browserPath({OPENDAW_TEST_BROWSER: "edge"}), /msedge\.exe$/)
    assert.equal(browserPath({OPENDAW_TEST_BROWSER: "other"}), "")
    assert.equal(browserPath({}), "")
})

test("isolated browser loads a local page and removes its profile on disconnect", {
    skip: process.platform !== "win32" || !existsSync(browserPath()), timeout: 90000
}, async context => {
    const directory = await mkdtemp(join(tmpdir(), "jackdaw-test-"))
    const server = createServer((request, response) => response.end("Jackdaw"))
    context.after(() => server.close())
    server.listen(0, "127.0.0.1")
    await once(server, "listening")
    const loaded = once(server, "request", {signal: AbortSignal.timeout(60000)})
    const worker = startBrowserWorker(directory, `http://127.0.0.1:${server.address().port}/`)
    context.after(() => {if (worker.connected) {worker.disconnect()}})
    await loaded
    assert.equal((await readdir(directory)).length, 1)
    const closed = once(worker, "exit")
    worker.disconnect()
    assert.deepEqual(await closed, [0, null])
    assert.deepEqual(await readdir(directory), [])
    await rmdir(directory)
})
