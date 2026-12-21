export namespace DevDiagnostics {
    export const state = {connection: "Polling", revision: 0, refresh: ""}
    const history: Array<string> = []
    export const record = (message: string): void => {
        history.unshift(message)
        if (history.length > 50) {history.pop()}
    }
    export const report = (): string => [state.connection + " · revision " + state.revision,
        state.refresh, ...history].filter(Boolean).join("\n")
}
