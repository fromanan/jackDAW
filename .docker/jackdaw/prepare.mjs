import {execFileSync, spawn} from "node:child_process"
import {once} from "node:events"
import {pipeline} from "node:stream/promises"
import {fileURLToPath} from "node:url"

const project = process.argv[2]
if (!project || !/^[a-z0-9][a-z0-9_-]+$/.test(project) || project === "jackdaw") {
    throw new Error("Supply an isolated Compose project name")
}
const cwd = fileURLToPath(new URL(".", import.meta.url))
const base = process.env.JACKDAW_BASE_IMAGE ?? "jackdaw/studio-dev:dev"
const image = process.env.JACKDAW_PREPARED_IMAGE ?? "jackdaw/studio-dev:prepared"
if (base === image) {throw new Error("Use distinct base and prepared tags")}
const options = {cwd, windowsHide: true}
const compose = ["compose", "-p", project, "-f", "compose.yaml", "-f", "prepared.yaml"]
const inspect = args => execFileSync("docker", args, {...options, encoding: "utf8"}).trim()
if (inspect([...compose, "ps", "--status", "running", "-q"])) {throw new Error("Stop the isolated project first")}
const builder = inspect([...compose, "ps", "-aq", "builder"])
if (!builder) {throw new Error("Missing builder")}
const toolchain = "node --version && rustc -V && rustc +nightly -V && wasm-opt --version"
const versions = tag => inspect(["run", "--rm", "--network", "none", "--entrypoint", "sh", tag, "-c", toolchain])
const source = inspect(["inspect", "--format", "{{.Image}}", builder])
if (source !== inspect(["image", "inspect", "--format", "{{.Id}}", base]) && versions(source) !== versions(base)) {
    throw new Error("Rebuild with the current toolchain before packaging")
}
const archive = spawn("docker", [...compose, "run", "--rm", "-T", "--no-deps", "snapshot"],
    {...options, stdio: ["ignore", "pipe", "inherit"]})
const build = spawn("docker", ["build", "-t", image, "--build-arg", "BASE_IMAGE=" + base, "-f", "Prepared.Dockerfile", "-"],
    {...options, stdio: ["pipe", "inherit", "inherit"]})
const [, [exportCode], [buildCode]] = await Promise.all([
    pipeline(archive.stdout, build.stdin), once(archive, "close"), once(build, "close")
])
if (exportCode !== 0 || buildCode !== 0) {throw new Error("Prepared image build failed")}
