import type {ConfigEnv} from "vite"

export namespace StudioProfile {
    export type Name = "local" | "stage" | "prod"
    export type Settings = {name: Name, verbose: boolean}

    const canonical = (value: string): Name => {
        switch (value.trim().toLowerCase()) {
            case "local":
            case "development": return "local"
            case "stage":
            case "staging":
            case "qa": return "stage"
            case "prod":
            case "production":
            case "release": return "prod"
            default: throw new Error("Unknown Jackdaw profile. Choose local, stage or prod.")
        }
    }

    export const resolve = ({command, mode}: ConfigEnv, env = process.env): Settings => {
        const explicit = env.JACKDAW_PROFILE || env.VITE_JACKDAW_PROFILE
        const deployment = env.DEPLOY_ENV || (env.BRANCH_NAME === "main" ? "main" : "dev")
        const deployed = command === "build" && (env.DEPLOY_ENV || (env.CI === "true" && env.BRANCH_NAME))
        const target = deployment === "dev" ? "stage" : deployment === "main" ? "prod" : deployment
        const fallback = deployed && mode === "production" ? target : mode
        const name = canonical(explicit || fallback)
        const override = env.JACKDAW_VERBOSE ?? env.VITE_JACKDAW_VERBOSE
        if (override && !["0", "1"].includes(override)) {throw new Error("JACKDAW_VERBOSE must be 0 or 1.")}
        return {name, verbose: override ? override === "1" : name !== "prod"}
    }
}
