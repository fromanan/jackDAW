import {Exec, isNull, Option} from "@opendaw/lib-std"

export namespace AgentLaunch {
    const key = "jackdaw.pending.launch"
    const launch: {ticket: Option<string>} = {ticket: Option.None}

    export const capture = (): void => {
        if (!import.meta.env.DEV || location.origin !== "http://127.0.0.1:8082") {return}
        if (!navigator.userAgent.includes("HeadlessChrome")) {return}
        const pending = sessionStorage.getItem(key)
        const match = /^#jackdaw-launch=([0-9a-f-]{36})$/.exec(location.hash || pending || "")
        if (isNull(match)) {return}
        sessionStorage.setItem(key, match[0])
        history.replaceState(history.state, "", location.pathname + location.search)
        launch.ticket = Option.wrap(match[1])
    }

    export const claim = (url: string, approve: Exec): void => {
        launch.ticket.ifSome(ticket => {
            launch.ticket = Option.None
            sessionStorage.removeItem(key)
            const socket = new WebSocket(url + "/launch")
            socket.onopen = () => socket.send(ticket)
            socket.onmessage = event => {
                if (event.data === "approved") {
                    localStorage.setItem("jackdaw.agent.background", "1")
                    approve()
                }
            }
            socket.onerror = () => console.warn("Could not verify the background Studio request")
        })
    }
}
