import {request} from "node:http"
import {join} from "node:path"
import {setTimeout as delay} from "node:timers/promises"

export const publisher = ({work, save}) => {
    const socketPath = join(work, "control", "release.sock")
    const send = (method, path) => new Promise((resolve, reject) => {
        const call = request({socketPath, method, path, agent: false}, response => {
            response.setEncoding("utf8")
            const chunks = []
            response.on("data", chunk => chunks.push(chunk))
            response.on("error", reject)
            response.on("end", () => resolve({code: response.statusCode, body: chunks.join("")}))
        })
        call.on("error", reject)
        call.end()
    })
    const current = async () => {
        for (let attempt = 0; ; attempt++) {
            const reply = await send("GET", "/").catch(error => {
                if (attempt >= 120 || !["ENOENT", "ECONNREFUSED"].includes(error.code)) {throw error}
                return null
            })
            if (reply) {
                if (reply.code !== 200) {throw new Error("Live slot unavailable")}
                const {slot, vite} = JSON.parse(reply.body)
                if (slot && !["blue", "green", "seed"].includes(slot)) {throw new Error("Invalid live slot")}
                save({slot, vite})
                return slot
            }
            if (closed.value) {throw new Error("Builder stopped")}
            await delay(1000)
        }
    }
    const closed = {value: false}
    return {current, close: () => {closed.value = true}, promote: async slot => {
        const reply = await send("POST", "/" + slot)
        if (reply.code !== 200) {return false}
        save(JSON.parse(reply.body))
        return true
    }}
}
