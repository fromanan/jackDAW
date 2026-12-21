import {test} from "node:test"
import assert from "node:assert/strict"
import {join} from "node:path"
import {browserPath, isolatedAudioArgs} from "./browser.mjs"

test("test browsers use fake playback and capture with output muted", () => {
    assert.ok(isolatedAudioArgs.includes("--disable-audio-output"))
    assert.ok(isolatedAudioArgs.includes("--mute-audio"))
    assert.ok(isolatedAudioArgs.includes("--use-fake-device-for-media-stream"))
})

test("background automation and offline renders default to Headless Shell", () => {
    const shell = join("chromium_headless_shell-1243", "chrome-headless-shell-win64", "chrome-headless-shell.exe")
    assert.equal(browserPath({LOCALAPPDATA: "local"}), join("local", "ms-playwright", shell))
    assert.equal(browserPath({PLAYWRIGHT_BROWSERS_PATH: "cache", OPENDAW_TEST_BROWSER: "shell"}), join("cache", shell))
    assert.equal(browserPath({PLAYWRIGHT_BROWSERS_PATH: "0"}), "")
})

test("Helium and Edge require explicit selections and never act as fallbacks", () => {
    assert.equal(browserPath({LOCALAPPDATA: "local", OPENDAW_TEST_BROWSER: "helium"}),
        join("local", "imput", "Helium", "Application", "chrome.exe"))
    assert.match(browserPath({OPENDAW_TEST_BROWSER: "edge"}), /msedge\.exe$/)
    assert.equal(browserPath({LOCALAPPDATA: "local", OPENDAW_TEST_BROWSER: "other"}), "")
    assert.equal(browserPath({}), "")
})
