/// <reference types="vite/client" />

declare module "*.sass?inline" {
    const css: string
    export default css
}

interface ImportMetaEnv {
    readonly BUILD_UUID: string
    readonly BUILD_DATE: number
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}