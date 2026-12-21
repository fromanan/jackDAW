type Start = {type: "start", backend: string, buffer: SharedArrayBuffer}
type Select = {type: "select", index: number, rate: number, ms: number}

const socket = new WebSocket("ws://127.0.0.1:8792/jackdaw/v1")
const fail = (message: string) => {
    self.postMessage({type: "error", message})
    socket.close()
}
const pump = async (buffer: SharedArrayBuffer) => {
    const header = new Int32Array(buffer, 0, 4)
    const slots = Array.from({length: 32}, (_, index) => new Float32Array(buffer, 16 + index * 1024, 256))
    const block = new Float32Array(256)
    while (socket.readyState === WebSocket.OPEN && Atomics.load(header, 3) === 0) {
        const read = Atomics.load(header, 1)
        if (read === Atomics.load(header, 0)) {
            await Atomics.waitAsync(header, 0, read, 500).value
            continue
        }
        if (socket.bufferedAmount > 32768) {return fail("Native audio connection stalled")}
        block.set(slots[read & 31])
        Atomics.store(header, 1, read + 1)
        socket.send(block)
        if ((read & 31) === 31) {await new Promise(resolve => setTimeout(resolve, 0))}
    }
}
self.onmessage = ({data}: MessageEvent<Start | Select>) => {
    if (data.type === "select") {
        socket.send(JSON.stringify([data.index, data.rate, data.ms]))
        return
    }
    const start = () => socket.send(data.backend)
    if (socket.readyState === WebSocket.OPEN) {start()} else {socket.onopen = start}
    socket.onmessage = event => {
        const reply = JSON.parse(event.data)
        self.postMessage(reply)
        if (reply.type === "ready") {void pump(data.buffer).catch(error => fail(String(error)))}
    }
}
socket.onclose = () => fail("Native audio disconnected. Start the JackDAW audio host and try again.")
export {}
