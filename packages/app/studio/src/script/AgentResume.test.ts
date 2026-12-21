import {describe, expect, it} from "vitest"
import {AgentResume} from "./AgentResume"

describe("local agent reload consent", () => {
    it("survives the dashboard and workspace route normalizing during boot", () => {
        for (const saved of ["/", "/create"]) {
            for (const current of ["/", "/create"]) {
                expect(AgentResume.matches(saved, current, "reload")).toBe(true)
                expect(AgentResume.matches(saved, current, "navigate")).toBe(false)
                expect(AgentResume.matches(saved, current, "back_forward")).toBe(false)
            }
        }
    })
    it("does not carry workspace consent into other pages", () => {
        expect(AgentResume.matches("/create", "/join", "reload")).toBe(false)
        expect(AgentResume.matches("/open-project", "/", "reload")).toBe(false)
    })
})
