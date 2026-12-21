import {strict as assert} from "node:assert"
import {EventEmitter} from "node:events"
import {test} from "node:test"
import {startupWindow} from "./app/releases.mjs"

const open = (window, id) => {
    const outgoing = new EventEmitter()
    const headers = {"sec-fetch-dest": "document"}
    const accept = window.track({method: "GET", headers}, outgoing)
    assert.equal(window.busy(), true)
    accept({statusCode: 200, headers: {"server-timing": `jackdaw;desc="${id}"`, "content-type": "text/html"}})
    outgoing.writableFinished = true
    outgoing.emit("close")
}

test("promotion waits for each validated terminal beacon", () => {
    const window = startupWindow()
    open(window, 1)
    open(window, 2)
    const report = (id, event, statusCode = 204) => {
        const outgoing = new EventEmitter()
        outgoing.statusCode = statusCode
        const headers = {"sec-fetch-site": "same-origin"}
        window.track({method: "POST", headers, url: `/__jackdaw-boot?${id}&${event}&20&none`}, outgoing)
        outgoing.emit("finish")
        outgoing.writableFinished = true
        outgoing.emit("close")
    }
    report(4, "start", 400)
    report(1, "ready")
    report(2, "module")
    report(2, "ready", 400)
    report(3, "left")
    assert.equal(window.busy(), true)
    report(2, "failed")
    assert.equal(window.busy(), false)
    open(window, 5)
    report(6, "start")
    report(5, "ready")
    assert.equal(window.busy(), true)
    report(6, "ready")
    assert.equal(window.busy(), false)
})

test("aborted requests and missing beacons cannot hold promotion indefinitely", () => {
    const clock = {time: 0}
    const window = startupWindow(() => clock.time)
    const outgoing = new EventEmitter()
    window.track({method: "GET", headers: {"sec-fetch-dest": "document"}}, outgoing)
    outgoing.emit("close")
    assert.equal(window.busy(), false)
    open(window, 1)
    assert.equal(window.busy(), true)
    clock.time += 120000
    assert.equal(window.busy(), false)
})
