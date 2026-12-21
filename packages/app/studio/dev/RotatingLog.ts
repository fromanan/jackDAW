import {appendFile, mkdir, rename, stat} from "node:fs/promises"
import {join} from "node:path"

export class RotatingLog {
    readonly #directory: string
    readonly #path: string
    readonly #limit: number
    #size = -1
    #pending = ""
    #writing = false
    #warned = false
    #drain = Promise.resolve()

    constructor(
        directory: string,
        channel: "server" | "client",
        limit = 5 * 1024 * 1024
    ) {
        this.#directory = directory
        this.#path = join(directory, channel + ".log")
        this.#limit = limit
    }

    write(line: string): void {
        if (this.#pending.length >= 512 * 1024) {
            if (!this.#warned) {console.warn("[Jackdaw] Log backlog full, dropping records", this.#path)}
            this.#warned = true
            return
        }
        this.#pending += line + "\n"
        if (this.#writing) {return}
        this.#writing = true
        this.#drain = this.#flush()
    }

    drain(): Promise<void> {return this.#drain}

    async #flush(): Promise<void> {
        while (this.#pending.length > 0) {
            const batch = this.#pending
            this.#pending = ""
            await this.#append(batch).catch(error => {
                this.#size = -1
                if (!this.#warned) {console.warn("[Jackdaw] Log write failed", this.#path, error)}
                this.#warned = true
            })
        }
        this.#writing = false
    }

    async #append(batch: string): Promise<void> {
        if (this.#size < 0) {
            await mkdir(this.#directory, {recursive: true, mode: 0o700})
            this.#size = await stat(this.#path).then(entry => entry.size, (error: NodeJS.ErrnoException) => {
                if (error.code === "ENOENT") {return 0}
                throw error
            })
        }
        const bytes = Buffer.byteLength(batch)
        if (this.#size > 0 && this.#size + bytes > this.#limit) {
            for (let index = 4; index > 0; index--) {
                const source = index === 1 ? this.#path : this.#path + "." + (index - 1)
                await rename(source, this.#path + "." + index).catch((error: NodeJS.ErrnoException) => {
                    if (error.code !== "ENOENT") {throw error}
                })
            }
            this.#size = 0
        }
        await appendFile(this.#path, batch, {mode: 0o600})
        this.#size += bytes
        this.#warned = false
    }
}
