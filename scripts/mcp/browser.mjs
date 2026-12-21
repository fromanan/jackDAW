import {fork, spawn} from "node:child_process"
import {mkdtemp, rm} from "node:fs/promises"
import {join} from "node:path"
import {pathToFileURL} from "node:url"

export const isolatedAudioArgs = Object.freeze([
    "--disable-audio-output", "--mute-audio", "--use-fake-device-for-media-stream"
])

export const browserPath = (env = process.env) => {
    switch (env.OPENDAW_TEST_BROWSER ?? "shell") {
        case "shell": {
            const cache = env.PLAYWRIGHT_BROWSERS_PATH || (env.LOCALAPPDATA && join(env.LOCALAPPDATA, "ms-playwright"))
            if (!cache || cache === "0") {return ""}
            return join(cache, "chromium_headless_shell-1243", "chrome-headless-shell-win64", "chrome-headless-shell.exe")
        }
        case "helium": return env.LOCALAPPDATA ? join(env.LOCALAPPDATA, "imput", "Helium", "Application", "chrome.exe") : ""
        case "edge": return "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
        default: return ""
    }
}

export const startBrowserWorker = (directory, url) => fork(new URL(import.meta.url), [directory, url], {
    windowsHide: true, stdio: ["ignore", "ignore", "inherit", "ipc"], execArgv: []
})

const run = async (directory, url) => {
    const executable = browserPath()
    if (!executable) {throw Error("Unknown or unavailable Jackdaw browser")}
    const profile = await mkdtemp(join(directory, "test-"))
    const cleanup = () => rm(profile, {recursive: true, force: true, maxRetries: 12, retryDelay: 200})
    if (!process.connected) {return cleanup()}
    const child = spawn(executable, [...isolatedAudioArgs, "--headless=new", `--user-data-dir=${profile}`,
        "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking",
        "--disable-background-mode", url], {stdio: "ignore", windowsHide: true})
    process.once("disconnect", () => child.kill())
    child.once("error", error => {
        console.error(error.message)
        process.exitCode = 1
    })
    child.once("close", async () => {
        if (process.connected) {process.disconnect()}
        await cleanup()
    })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.send) {
    await run(process.argv[2], process.argv[3])
}
