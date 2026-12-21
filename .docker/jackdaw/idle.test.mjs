import {strict as assert} from "node:assert"
import {test} from "node:test"
import {scanSchedule} from "./app/idle.mjs"

test("quiet scans back off and edits restore the configured interval", async () => {
    const schedule = scanSchedule(2, () => false)
    for (const expected of [4, 8, 16, 32, 60, 60, 2]) {
        const elapsed = {ms: 0}
        schedule.observe(expected === 2)
        await schedule.wait(duration => elapsed.ms += duration, () => false)
        assert.equal(elapsed.ms, expected * 1000)
    }
})

test("a request or shutdown interrupts a long wait", async () => {
    for (const request of [true, false]) {
        const elapsed = {ms: 0}
        const schedule = scanSchedule(90, () => request && elapsed.ms > 0)
        schedule.observe(false)
        await schedule.wait(duration => elapsed.ms += duration, () => !request && elapsed.ms > 0)
        assert.equal(elapsed.ms, 2000)
    }
})
