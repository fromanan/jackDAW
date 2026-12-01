import {defineConfig} from "vitest/config"

export default defineConfig({
    test: {
        pool: "forks",
        poolOptions: {forks: {execArgv: process.allowedNodeEnvironmentFlags.has("--no-experimental-webstorage")
            ? ["--no-experimental-webstorage"] : []}},
        maxWorkers: 4,
        silent: true,
        testTimeout: 20_000
    }
})
