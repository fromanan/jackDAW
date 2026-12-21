#!/usr/bin/env node
// MCP server over stdio for an agent, the studio connects in over a WebSocket and provides tools and texts
import {browserPath, startBrowserWorker} from "./browser.mjs"
import {setTimeout as delay} from "node:timers/promises"
import {createInterface} from "node:readline"
import {randomUUID} from "node:crypto"
import {mkdirSync, readFileSync, writeFileSync, renameSync, existsSync} from "node:fs"
import {homedir} from "node:os"
import {join} from "node:path"
import WebSocket, {WebSocketServer} from "ws"

const port = Number(process.env.OPENDAW_MCP_PORT ?? 8790)
const log = message => process.stderr.write(`[opendaw-mcp] ${message}\n`)
const fallbackInstructions = [
        "You write scripts for the openDAW studio the user has open.",
        "Work in the project the user has open (openDAW.getProject()). Create a new project only when the user asks for one.",
        "Do not compose or generate music unless the user explicitly asks for it. Your job is restructuring and editing what is already there.",
        "When the user asks you to compose, do what they asked and nothing more. Do not propose musical next steps or additions (like \"add drums\" or \"want a bassline?\"), the musical ideas have to come from the user.",
        "Check agent_status first. When disconnected, use open_studio to start a separate background workspace if enabled. Poll agent_status until connected.",
        "Call begin_task before project tools, verify get_context before editing, and call end_task when done. A reopened workspace may have no project.",
        "If a call answers that the user cancelled, stop working on the request and report what you did so far.",
        "When the user asks for a new project, give it a fitting name: openDAW.newProject(\"Drum Bus Setup\").",
        "End every script that changes the project with project.openInStudio(), the user wants to see and hear the result in the studio.",
        "When the user refers to \"this\", \"the selected\" or \"the open\" device, region or notes, call get_context first and edit the current project (openDAW.getProject()).",
        "Ask the user for approval in the chat before any script calls openDAW.addSample, it adds samples to the user's library."
    ].join("\n")

const catalog = [
        {
            name: "get_api",
            description: "Returns one part of the openDAW scripting API (TypeScript declarations), part 1 starts with the rules for working with openDAW. " +
                "Read ALL parts, starting with part 1, before writing the first script. The result names the number of parts.",
            inputSchema: {type: "object", properties: {part: {type: "integer", minimum: 1}}, required: ["part"]}
        },
        {
            name: "run_script",
            description: "Runs JavaScript (not TypeScript) in the connected openDAW studio. " +
                "Globals: openDAW (the scripting API), sampleRate, baseFrequency, AudioData, WavFile, midiToHz, PPQN, FFT, " +
                "Chord, Interpolation, dbToGain, gainToDb, ClassicWaveform, VoicingMode, Mixing, TransientPlayMode, " +
                "AudioSendRouting. Top level await and return are allowed. Returns the script's return value (plain data, as JSON), " +
                "\"ok\" when it returns nothing, or the error message. Dialogs wait for a person in the studio, pass values directly instead.",
            inputSchema: {type: "object", properties: {code: {type: "string"}}, required: ["code"]}
        },
        {
            name: "begin_task",
            description: "Tells the studio you start working on a request. The studio shows a dialog with the title, " +
                "elapsed time and number of calls, and collects all changes into one undo step.",
            inputSchema: {type: "object", properties: {title: {type: "string"}}, required: ["title"]}
        },
        {
            name: "end_task",
            description: "Tells the studio you finished the request (or gave up). Closes the dialog.",
            inputSchema: {type: "object", properties: {}}
        },
        {
            name: "get_context",
            description: "Returns what the user focuses in the studio right now: project name, the device being edited " +
                "(editingDevice), the region open in the editor (editingRegion), the selected objects (selection), " +
                "playhead and loop range (in PPQN, a quarter note is 960). Objects come as {type, uuid}, " +
                "resolve them in a script with (await openDAW.getProject()).findByUuid(uuid).",
            inputSchema: {type: "object", properties: {}}
        }
    ]

const controls = [
    {name: "list_projects", description: "List locally shared saved project names, IDs and revisions.",
        inputSchema: {type: "object", properties: {}}},
    {name: "open_project", description: "Open the exact saved name for editing. Supply id for duplicates. Check get_context. Save explicitly with save_project after run_script. Browser-only media may be unavailable.",
        inputSchema: {type: "object", properties: {name: {type: "string"}, id: {type: "string"}}, required: ["name"]}},
    {name: "save_project", description: "Commit edits to the revision opened by open_project. Requires that project's id. Changes sync on next source browser startup. Never replay an uncertain save.",
        inputSchema: {type: "object", properties: {id: {type: "string"}}, required: ["id"]}},
    {name: "open_studio", description: "Reuse the connected Studio or start a separate background Jackdaw workspace on this enabled PC. Poll agent_status, then check get_context before editing. Never assumes a project.",
        inputSchema: {type: "object", properties: {}, additionalProperties: false}},
    {name: "agent_status", description: "Check relay, local development server and Studio connection without opening a task.",
        inputSchema: {type: "object", properties: {}}},
    {name: "refresh_studio", description: "Queue a safe development reload in an opted-in tab after end_task. Check agent_status for a new connection ID before editing.",
        inputSchema: {type: "object", properties: {}}}
]
const revision = () => fetch("http://127.0.0.1:8082/__opendaw-dev-revision", {
        signal: AbortSignal.timeout(2000), redirect: "error"
    }).then(response => response.ok ? response.json() : {http: response.status}).then(value =>
        ({http: value.http, generation: value.generation, revision: value.revision})).catch(() => "unavailable")
const status = async () => {
    const development = await revision()
    const snapshot = {port, development, launch: launch.state, launchEnabled: enabled(), connected: agent !== null, connectionId: agent?.id,
        automation: agent?.automation === true, refreshSupported: agent?.refresh === true, pending: pending.size}
    return {content: [{type: "text", text: JSON.stringify(snapshot)}], isError: false}
}
const notConnected = "No Studio connected. Use open_studio for the separate background workspace or Connect Agent in the intended tab."
let studio = null
let agent = null
let initialized = false
let nextId = 0
const pending = new Map()
const send = message => process.stdout.write(`${JSON.stringify(message)}\n`)
const toolsChanged = () => {if (initialized) {send({jsonrpc: "2.0", method: "notifications/tools/list_changed"})}}
const directory = join(homedir(), ".mythic", "opendaw-local")
const endpoint = join(directory, String(port))
const secret = randomUUID() + randomUUID()
const host = "127.0.0.1"
const publish = () => {
    mkdirSync(directory, {recursive: true, mode: 0o700})
    const temporary = join(directory, secret)
    writeFileSync(temporary, secret, {mode: 0o600})
    renameSync(temporary, endpoint)
}
const unavailable = text => ({content: [{type: "text", text}], isError: true})
const launch = {state: "idle", ticket: null, expires: 0}
const stopBrowser = () => {
    clearTimeout(launch.timer)
    if (launch.worker?.connected) {launch.worker.disconnect()}
    launch.worker = null
    launch.ticket = null
}
const expireBrowser = () => {
    clearTimeout(launch.timer)
    launch.timer = setTimeout(() => {
        stopBrowser()
        launch.state = "failed"
    }, 120000).unref()
}
const enabled = () => process.platform === "win32" && port === 8790 && existsSync(browserPath())
    && existsSync(join(directory, "background-enabled"))
const success = text => ({content: [{type: "text", text}], isError: false})
const startBrowser = async () => {
    const deadline = Date.now() + 600000
    while (Date.now() < deadline && enabled() && studio === null) {
        const snapshot = await revision()
        if (studio !== null || !enabled()) {break}
        if (typeof snapshot.generation !== "string" || !Number.isInteger(snapshot.revision)) {
            await delay(3000)
            continue
        }
        const ready = await fetch("http://127.0.0.1:8082/src/main.ts", {
            signal: AbortSignal.timeout(5000), redirect: "error"
        }).then(response => response.ok ? response.text() : "").catch(() => "")
        if (!ready.includes("AgentLaunch.capture()")) {
            await delay(3000)
            continue
        }
        if (studio !== null || !enabled()) {break}
        const ticket = randomUUID()
        launch.ticket = ticket
        launch.expires = Date.now() + 120000
        launch.state = "starting"
        const worker = startBrowserWorker(directory, `http://127.0.0.1:8082/#jackdaw-launch=${ticket}`)
        launch.worker = worker
        worker.on("error", error => log(error.message))
        worker.once("close", () => {
            if (launch.worker !== worker) {return}
            stopBrowser()
            launch.state = studio === null ? "failed" : "idle"
        })
        expireBrowser()
        return
    }
    launch.state = studio === null ? "unavailable" : "idle"
}
const openStudio = () => {
    if (agent !== null) {return success("Already connected. Check get_context for the project.")}
    if (!enabled()) {return unavailable("Background launch is disabled or the selected browser is unavailable.")}
    if (launch.worker && studio === null) {return success("Waiting for the background Studio to connect.")}
    if (studio === null && !["waiting", "starting"].includes(launch.state)) {
        launch.state = "waiting"
        startBrowser().catch(error => {
            launch.state = "failed"
            log(error.message)
        })
    }
    return success("Waiting for Studio. Poll agent_status until connected, then verify get_context.")
}
let owner = false
const forward = params => new Promise(resolve => {
    if (!existsSync(endpoint)) {
        resolve(unavailable("Port occupied by an older relay. Reconnect the owning MCP client."))
        return
    }
    const token = readFileSync(endpoint, "utf8")
    const peer = new WebSocket(`ws://${host}:${port}/client`, {headers: {"X-OpenDAW": token.slice(0, 36)}, handshakeTimeout: 2500})
    const timer = setTimeout(() => peer.terminate(), 120000)
    peer.once("message", proof => {
        if (String(proof) !== token.slice(36)) {
            peer.terminate()
            return
        }
        peer.send(JSON.stringify(params))
        peer.once("message", data => {
            resolve(JSON.parse(String(data)))
            peer.close()
        })
    })
    peer.on("error", error => log(error.message))
    peer.on("close", () => {
        clearTimeout(timer)
        resolve(unavailable("Relay unavailable. Outcome unknown. Check Studio before retrying."))
    })
})
const listen = () => {
    const server = new WebSocketServer({host, port, verifyClient: ({req}) =>
        req.url === "/" || (req.url === "/launch" && req.headers.origin === "http://127.0.0.1:8082")
        || (req.url === "/client" && !req.headers.origin && req.headers["x-opendaw"] === secret.slice(0, 36))})
    server.on("error", error => {
        if (error.code !== "EADDRINUSE") {throw error}
        setTimeout(listen, 2000).unref()
    })
    server.on("listening", () => {
        publish()
        owner = true
    })
    server.on("listening", () => log(`waiting for the studio on ws://127.0.0.1:${port}`))
    server.on("connection", (socket, request) => {
        socket.on("error", error => log(error.message))
        if (request.url === "/launch") {
            const timer = setTimeout(() => socket.terminate(), 5000)
            socket.once("close", () => clearTimeout(timer))
            socket.once("message", data => {
                if (studio === null && enabled() && Date.now() < launch.expires && String(data) === launch.ticket) {
                    launch.ticket = null
                    socket.send("approved")
                }
                socket.close()
            })
            return
        }
        if (request.url === "/client") {
            socket.send(secret.slice(36))
            socket.once("message", async data => {
                const result = await callTool(JSON.parse(String(data)))
                if (socket.readyState === WebSocket.OPEN) {socket.send(JSON.stringify(result))}
            })
            return
        }
        if (studio !== null) {
            socket.close(1013, "A studio is already connected")
            return
        }
        if (launch.ticket !== null) {stopBrowser()}
        launch.state = "idle"
        studio = socket
        log("studio connected")
        socket.on("message", data => {
            const message = JSON.parse(String(data))
            if (message.type === "agent") {
                clearTimeout(launch.timer)
                agent = {id: randomUUID(), automation: message.automation, refresh: message.refresh, instructions: message.instructions, tools: message.tools}
                toolsChanged()
            } else if (message.type === "tool-result") {
                const resolve = pending.get(message.id)
                pending.delete(message.id)
                resolve?.({text: message.text, isError: message.isError})
            }
        })
        socket.on("close", () => {
            studio = null
            if (launch.worker) {expireBrowser()}
            agent = null
            pending.forEach(resolve => resolve({text: "The studio disconnected.", isError: true}))
            pending.clear()
            toolsChanged()
            log("studio disconnected")
        })
    })
}
listen()
const callTool = params => {
    if (params.name === "open_studio") {return openStudio()}
    if (params.name === "agent_status") {return status()}
    return sendTool(params)
}
const sendTool = ({name, arguments: args}) => new Promise(resolve => {
    if (name === "refresh_studio" && (!agent?.automation || !agent?.refresh || pending.size > 0)) {
        resolve({text: "Refresh needs an idle Studio with local automation enabled. Check agent_status.", isError: true})
        return
    }
    if (agent === null || studio?.readyState !== WebSocket.OPEN) {
        resolve({text: notConnected, isError: true})
        return
    }
    const id = ++nextId
    pending.set(id, resolve)
    studio.send(JSON.stringify({id, kind: "tool", name, arguments: args ?? {}}))
}).then(({text, isError}) => ({content: [{type: "text", text}], isError}))
const handle = async ({method, params}) => {
    switch (method) {
        case "initialize":
            initialized = true
            return {
                protocolVersion: params.protocolVersion,
                capabilities: {tools: {listChanged: true}},
                serverInfo: {name: "opendaw", version: "0.0.1"},
                instructions: agent?.instructions ?? fallbackInstructions
            }
        case "ping":
            return {}
        case "tools/list":
            return {tools: [...(agent?.tools ?? catalog), ...controls]}
        case "tools/call":
            return owner ? callTool(params) : forward(params)
        default:
            throw {code: -32601, message: `Unknown method ${method}`}
    }
}
createInterface({input: process.stdin}).on("line", line => {
    if (line.trim().length === 0) {return}
    const message = JSON.parse(line)
    if (message.id === undefined) {return}
    Promise.resolve(message).then(handle).then(
        result => send({jsonrpc: "2.0", id: message.id, result}),
        error => send({jsonrpc: "2.0", id: message.id, error: {code: error.code ?? -32603, message: String(error.message ?? error)}}))
}).on("close", () => process.exit(0))
