import {defineConfig} from "vitest/config"
import * as path from "node:path"

export default defineConfig({
    test: {
        globals: true,
        environment: "jsdom",
        pool: "threads",
        poolOptions: {threads: {execArgv: process.allowedNodeEnvironmentFlags.has("--no-experimental-webstorage")
            ? ["--no-experimental-webstorage"] : []}},
        maxWorkers: 4,
        silent: true,
        testTimeout: 20_000
    },
    esbuild: {
        target: "ESNext"
    },
    resolve: {
        alias: {
            "@test-files": path.resolve(__dirname, "../../../test-files")
        }
    }
})
