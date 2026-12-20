#!/usr/bin/env node
// MCP server over stdio for an agent, the studio connects in over a WebSocket and provides tools and texts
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
        "Call begin_task with a short title before your first other openDAW tool call for a request, and end_task when you are done or give up.",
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
    {name: "agent_status", description: "Check relay, local development server and Studio connection without opening a task.",
        inputSchema: {type: "object", properties: {}}},
    {name: "refresh_studio", description: "Queue a safe development reload in an opted-in tab after end_task. Check agent_status for a new connection ID before editing.",
        inputSchema: {type: "object", properties: {}}}
]
const status = async () => {
    const development = await fetch("http://127.0.0.1:8082/__opendaw-dev-revision", {
        signal: AbortSignal.timeout(2000), redirect: "error"
    }).then(response => response.ok ? response.json() : {http: response.status}).then(value =>
        ({http: value.http, generation: value.generation, revision: value.revision})).catch(() => "unavailable")
    const snapshot = {port, development, connected: agent !== null, connectionId: agent?.id,
        automation: agent?.automation === true, refreshSupported: agent?.refresh === true, pending: pending.size}
    return {content: [{type: "text", text: JSON.stringify(snapshot)}], isError: false}
}
const notConnected = "No studio connected. Ask the user to connect the studio: openDAW menu > Connect Agent."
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
        req.url === "/" || (req.url === "/client" && !req.headers.origin && req.headers["x-opendaw"] === secret.slice(0, 36))})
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
        studio = socket
        log("studio connected")
        socket.on("message", data => {
            const message = JSON.parse(String(data))
            if (message.type === "agent") {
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
            agent = null
            pending.forEach(resolve => resolve({text: "The studio disconnected.", isError: true}))
            pending.clear()
            toolsChanged()
            log("studio disconnected")
        })
    })
}
listen()
const callTool = ({name, arguments: args}) => name === "agent_status" ? status() : new Promise(resolve => {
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
