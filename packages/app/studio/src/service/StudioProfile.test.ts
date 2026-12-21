import {expect, it, vi} from "vitest"
import {build, preview} from "vite"
import {copyFile, mkdir, mkdtemp, readFile, rm, writeFile} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {DevServerDiagnostics} from "../../dev/DevServerDiagnostics"
import {StudioProfile} from "../../dev/StudioProfile"

const serve = {command: "serve", mode: "development"} as const
const bundle = {command: "build", mode: "production"} as const

it.each([
    ["local", "local", true], ["Development", "local", true],
    ["stage", "stage", true], ["staging", "stage", true], ["QA", "stage", true],
    ["prod", "prod", false], ["release", "prod", false], ["production", "prod", false]
] as const)("resolves %s independently of build optimizations", (alias, name, verbose) => {
    for (const config of [serve, bundle]) {
        expect(StudioProfile.resolve(config, {JACKDAW_PROFILE: alias})).toEqual({name, verbose})
    }
})

it("maps deployment targets and honors explicit overrides", () => {
    expect(StudioProfile.resolve(serve, {})).toEqual({name: "local", verbose: true})
    expect(StudioProfile.resolve(bundle, {})).toEqual({name: "prod", verbose: false})
    expect(StudioProfile.resolve(bundle, {CI: "true", BRANCH_NAME: "main"}).name).toBe("prod")
    expect(StudioProfile.resolve(bundle, {CI: "true", BRANCH_NAME: "develop"}).name).toBe("stage")
    expect(StudioProfile.resolve(bundle, {DEPLOY_ENV: "dev", BRANCH_NAME: "main"}).name).toBe("stage")
    expect(StudioProfile.resolve({...bundle, mode: "qa"}, {}).name).toBe("stage")
    expect(StudioProfile.resolve(serve, {JACKDAW_VERBOSE: "0"}).verbose).toBe(false)
    expect(StudioProfile.resolve(bundle, {JACKDAW_VERBOSE: "1"}).verbose).toBe(true)
    expect(() => StudioProfile.resolve(serve, {JACKDAW_PROFILE: "typo"})).toThrow("Unknown Jackdaw profile")
    expect(() => StudioProfile.resolve(bundle, {JACKDAW_VERBOSE: "yes"})).toThrow("0 or 1")
})

it.each(["local", "stage", "prod"])("builds and serves a %s page with matching diagnostics", async profile => {
    const root = await mkdtemp(join(tmpdir(), "jackdaw-profile-"))
    vi.stubEnv("JACKDAW_LOG_DIR", root)
    const diagnostics = DevServerDiagnostics.create(StudioProfile.resolve(bundle, {JACKDAW_PROFILE: profile}))
    vi.unstubAllEnvs()
    const config = {root, configFile: false, mode: "production", plugins: [diagnostics.plugin]} as const
    await mkdir(join(root, "dev")).then(async () => {
        await copyFile("dev/BootDiagnostics.js", join(root, "dev/BootDiagnostics.js"))
        await writeFile(join(root, "index.html"), "<html><head></head><body></body></html>")
        await build({...config, plugins: [...config.plugins]})
        const server = await preview({...config, plugins: [...config.plugins], preview: {host: "127.0.0.1", port: 0}})
        await fetch(server.resolvedUrls?.local[0] ?? "", {headers: {"Sec-Fetch-Dest": "document"}})
            .then(async response => {
                const html = await response.text()
                expect(html).toContain(`name="jackdaw-profile" content="${profile}"`)
                expect(html.includes("studio-boot-ready")).toBe(profile !== "prod")
                expect(response.headers.has("server-timing")).toBe(profile !== "prod")
            }).finally(() => server.close())
        await diagnostics.drain()
        const output = await readFile(join(root, "server.log"), "utf8")
        expect(output).toContain(`profile=${profile}`)
        expect(output.includes("socket #1 connected")).toBe(profile !== "prod")
    }).finally(() => rm(root, {recursive: true}))
})
