import assert from "node:assert/strict"
import {execFile} from "node:child_process"
import {readFile} from "node:fs/promises"
import {setTimeout as sleep} from "node:timers/promises"
import {promisify} from "node:util"
import {chromium} from "playwright-core"
import {browserPath} from "./browser.mjs"

const origin = "http://localhost:" + (process.env.JACKDAW_HOST_PORT ?? "8082")
const tabs = Number(process.env.JACKDAW_TABS ?? 2)
assert.ok(Number.isInteger(tabs) && tabs >= 1 && tabs <= 8)
const compose = (...args) => promisify(execFile)("docker", [
    "compose", "-f", ".docker/jackdaw/compose.yaml",
    ...process.argv.slice(2).flatMap(file => ["-f", file]), "exec", "-T", "builder", ...args
], {windowsHide: true})
const fixture = await readFile(new URL("../../test-files/80s.od", import.meta.url), "base64")
const version = async () => {
    const response = await fetch(origin + "/__jackdaw/manifest", {headers: {"X-Jackdaw": "offline"}})
    assert.equal(response.status, 200)
    return (await response.json()).base
}
const instrument = () => {
    const connect = AudioNode.prototype.connect
    window.AudioWorkletNode = new Proxy(AudioWorkletNode, {
        construct(target, args, ctor) {
            const buffer = args[2]?.processorOptions
            const node = Reflect.construct(target, args, ctor)
            if (args[1].endsWith("-pcm") && buffer instanceof SharedArrayBuffer) {
                window.engineProbe = {node, state: new Int32Array(buffer)}
            }
            return node
        }
    })
    AudioNode.prototype.connect = function (...args) {
        if (args[0] instanceof AudioDestinationNode && this.context instanceof AudioContext) {
            window.outputProbe = {source: this, output: args[1] ?? 0}
        }
        return connect.apply(this, args)
    }
    const original = window.fetch
    window.fetch = (input, ...args) => new URL(input.url ?? input, location.href).pathname === "/__jackdaw-projects"
        ? Promise.reject(new Error("Isolated fixture")) : original.call(window, input, ...args)
}
const seed = async payload => {
    let dir = await navigator.storage.getDirectory()
    for (const name of ["projects", "v1", "a271e2cf-5f47-4a8c-9b0b-d05479474600"]) {
        dir = await dir.getDirectoryHandle(name, {create: true})
    }
    const now = new Date().toISOString()
    const meta = {name: "Benchmark 80s", artist: "", description: "", tags: [], created: now, modified: now}
    for (const [name, data] of [["meta.json", JSON.stringify(meta)], ["project.od", Uint8Array.from(atob(payload), char => char.charCodeAt(0))]]) {
        const sink = await (await dir.getFileHandle(name, {create: true})).createWritable()
        await sink.write(data)
        await sink.close()
    }
}
const attach = async () => {
    const {source, output} = window.outputProbe
    const audio = source.context
    if (!audio.playbackStats || window.engineProbe?.node.context !== audio) {throw Error("Missing browser or PCM counters")}
    const code = `registerProcessor("continuity", class extends AudioWorkletProcessor {
        frames = 0
        silent = 0
        process(inputs) {
            if (!inputs[0].some(channel => channel.some(sample => sample !== 0))) {this.silent++}
            if (++this.frames % 32 === 0) {this.port.postMessage([this.frames, this.silent])}
            return true
        }
    })`
    const url = URL.createObjectURL(new Blob([code], {type: "text/javascript"}))
    await audio.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url))
    const probe = new AudioWorkletNode(audio, "continuity", {numberOfOutputs: 0})
    const state = window.engineProbe.state
    window.meter = {probe, frames: 0, silent: 0, peak: 0, interruptions: 0, reserve: false, low: 0, reports: 0}
    audio.addEventListener("statechange", () => {if (audio.state !== "running") {window.meter.interruptions++}})
    probe.port.onmessage = ({data}) => {
        const meter = window.meter
        meter.frames = data[0]
        meter.silent = data[1]
        const depth = (Atomics.load(state, 0) - Atomics.load(state, 1)) >>> 0
        meter.peak = Math.max(meter.peak, depth)
        meter.reports++
        if (depth < 16) {meter.low++}
        meter.reserve ||= Atomics.load(state, state.length - 1) === 1
    }
    source.connect(probe, output)
}
const snapshot = page => page.evaluate(() => {
    const {state, node} = window.engineProbe
    const {frames, silent, peak, interruptions, reserve, low, reports} = window.meter
    const {underrunEvents, underrunDuration} = node.context.playbackStats
    return {document: performance.timeOrigin, frames, silent, peak, interruptions, reserve, low, reports,
        gaps: Atomics.load(state, 2), underrunEvents, underrunDuration, rate: node.context.sampleRate,
        running: node.context.state === "running", release: document.querySelector("script[type=module]").src}
})
const open = async browser => {
    const page = await browser.newPage({viewport: {width: 1600, height: 950}})
    await page.addInitScript(instrument)
    await page.goto(origin + "/favicon.svg")
    await page.evaluate(seed, fixture)
    await page.goto(origin)
    await page.waitForFunction(async () => Boolean(await caches.match("/__jackdaw/preferred")), null, {timeout: 180000})
    await page.getByText("Benchmark 80s", {exact: true}).first().click()
    await page.waitForFunction(() => document.body.innerText.includes("80s String") && !document.querySelector("#preloader"))
    await sleep(2000)
    const tour = page.getByText("Not now", {exact: true}).first()
    if (await tour.isVisible()) {await tour.evaluate(element => element.click())}
    await page.evaluate(attach)
    await page.keyboard.press("Space")
    await page.waitForFunction(() => window.meter.frames - window.meter.silent > 600)
    return page
}
const executablePath = browserPath({...process.env, OPENDAW_TEST_BROWSER: process.env.OPENDAW_TEST_BROWSER ?? "edge"})
const browser = await chromium.launch({executablePath, args: ["--autoplay-policy=no-user-gesture-required"]})
try {
    const pages = []
    for (let index = 0; index < tabs; index++) {pages.push(await open(browser))}
    await sleep(5000)
    const status = (await compose("jackdaw-status")).stdout
    assert.match(status, /^serving /)
    const old = await version()
    const before = await Promise.all(pages.map(snapshot))
    assert.ok(before.every(entry => entry.running && entry.release.includes(old)))
    console.log("Ready", old, before)
    const start = performance.now()
    const report = setInterval(() => {
        void Promise.all(pages.map(snapshot)).then(entries => console.log("Progress", Math.round((performance.now() - start) / 1000),
            entries.map(entry => [entry.gaps, entry.underrunEvents, entry.low, entry.reports, entry.silent])))
            .catch(error => console.warn("Progress sample failed", error.message))
    }, 15000)
    const result = await compose("rebuild").finally(() => clearInterval(report))
    console.log("Rebuild", result.stdout.trim().split("\n").at(-1), Math.round(performance.now() - start), "ms")
    const next = await version()
    assert.notEqual(next, old)
    await Promise.all(pages.map(page => page.evaluate(() => window.dispatchEvent(new Event("online")))))
    await Promise.all(pages.map(page => page.waitForFunction(async base =>
        await (await caches.match("/__jackdaw/preferred"))?.text() === base, next, {timeout: 180000})))
    await sleep(5000)
    const after = await Promise.all(pages.map(snapshot))
    const results = after.map((end, index) => {
        const initial = before[index]
        return {tab: index + 1, seconds: (end.frames - initial.frames) * 128 / end.rate,
            sameSession: end.document === initial.document && end.release === initial.release && end.running,
            reserve: end.reserve, peak: end.peak, interruptions: end.interruptions - initial.interruptions,
            underruns: end.underrunEvents - initial.underrunEvents,
            lostMs: (end.underrunDuration - initial.underrunDuration) * 1000,
            gaps: end.gaps - initial.gaps, silentBlocks: end.silent - initial.silent}
    })
    console.log("Published", next, JSON.stringify(results))
    assert.ok(results.every(entry => entry.sameSession && entry.reserve && entry.peak > 32 && entry.seconds > 5 &&
        entry.interruptions === 0 && entry.underruns === 0 && entry.lostMs === 0 && entry.gaps === 0 && entry.silentBlocks === 0))
} finally {
    await browser.close()
}
