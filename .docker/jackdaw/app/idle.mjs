export const scanSchedule = (seconds, requested) => {
    const base = seconds * 1000
    const ceiling = Math.max(base, 60000)
    const state = {interval: base, remaining: 0}
    return {
        observe(active) {
            state.interval = active ? base : Math.min(ceiling, state.interval * 2)
            state.remaining = state.interval
        },
        async wait(sleep, stopping) {
            while (state.remaining > 0 && !stopping() && !requested()) {
                const duration = Math.min(state.remaining, 2000)
                await sleep(duration)
                state.remaining -= duration
            }
        }
    }
}
