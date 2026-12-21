import assert from "node:assert/strict"
import {chromium} from "playwright-core"
import {browserPath, isolatedAudioArgs} from "./browser.mjs"

const mode = process.argv[2]
const selection = {ui: "shell", visual: "helium", audio: "helium", edge: "edge"}
assert.ok(Object.hasOwn(selection, mode), "Expected ui, visual, audio or edge")
const executablePath = browserPath({...process.env, OPENDAW_TEST_BROWSER: selection[mode]})
assert.ok(executablePath, "Missing browser path")
const browser = await chromium.launch({
    executablePath, headless: mode !== "visual", chromiumSandbox: true, args: [...isolatedAudioArgs]
})
const checkAudio = async () => {
    const audio = new AudioContext({sampleRate: 48000})
    const source = new Blob([`registerProcessor("probe", class extends AudioWorkletProcessor {
        process(inputs, outputs) {
            const input = inputs[0][0]
            if (input) {outputs[0][0].set(input)}
            return true
        }
    })`], {type: "text/javascript"})
    const url = URL.createObjectURL(source)
    try {
        await audio.resume()
        await audio.audioWorklet.addModule(url)
        const oscillator = audio.createOscillator()
        const meter = audio.createAnalyser()
        const mute = audio.createGain()
        mute.gain.value = 0
        oscillator.connect(new AudioWorkletNode(audio, "probe")).connect(meter).connect(mute).connect(audio.destination)
        oscillator.start()
        const samples = new Float32Array(meter.fftSize)
        for (let index = 0; index < 12; index++) {
            await new Promise(resolve => setTimeout(resolve, 500))
            meter.getFloatTimeDomainData(samples)
            if (!(Math.max(...samples) > 0.9)) {throw Error("AudioWorklet returned no tone")}
        }
        return {state: audio.state, seconds: audio.currentTime, rate: audio.sampleRate}
    } finally {
        URL.revokeObjectURL(url)
        await audio.close()
    }
}
try {
    const page = await browser.newPage({viewport: {width: 1440, height: 900}})
    if (mode === "audio") {
        await page.goto("chrome://version")
        const command = await page.locator("#command_line").innerText({timeout: 5000})
        for (const flag of isolatedAudioArgs) {assert.ok(command.split(/\s+/).includes(flag), flag)}
    }
    page.setDefaultTimeout(120000)
    await page.goto("http://127.0.0.1:8082/", {waitUntil: "commit"})
    const create = page.getByRole("button", {name: "New Project", exact: true})
    await create.click()
    await create.waitFor({state: "hidden"})
    await page.waitForFunction(() => document.title.includes("Untitled"))
    if (mode === "audio") {
        const result = await page.evaluate(checkAudio)
        console.log(result)
        assert.equal(result.state, "running")
        assert.equal(result.rate, 48000)
        assert.ok(result.seconds > 5, "Audio clock fell behind during six seconds of monitoring")
    }
    if (mode === "visual") {
        const screenshot = await page.screenshot({animations: "disabled", path: process.env.JACKDAW_SCREENSHOT})
        assert.ok(screenshot.length > 10000, "Empty Studio screenshot")
    }
    console.log(`${mode} passed on ${selection[mode]} ${browser.version()}`)
} finally {
    await browser.close()
}
