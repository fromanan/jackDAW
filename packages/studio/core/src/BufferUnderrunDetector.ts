import {int, RuntimeNotifier, Terminable, Terminator} from "@opendaw/lib-std"
import {Runtime} from "@opendaw/lib-runtime"
import {EngineFacade} from "./EngineFacade"
import {StudioPreferences} from "./StudioPreferences"

export class BufferUnderrunDetector implements Terminable {
    static readonly CONSECUTIVE_THRESHOLD: int = 10
    static readonly #MIN_UNDERRUN_RATIO = 0.1
    static readonly #POLL_INTERVAL_MS = 1_000
    static readonly #MAX_OBSERVATION_INTERVAL_MS = 3_000
    static readonly #DIAGNOSTIC_INTERVAL_MS = 5_000

    readonly #terminator = new Terminator()
    readonly #pollLifecycle: Terminator
    readonly #playbackStats: AudioPlaybackStats
    readonly #engine: EngineFacade

    #lastEvents: int = 0
    #lastUnderrunDuration = 0
    #lastTotalDuration = 0
    #consecutiveSevereChecks: int = 0
    #lastStatsAt = 0
    #lastDiagnosticAt = Number.NEGATIVE_INFINITY

    constructor(playbackStats: AudioPlaybackStats, engine: EngineFacade) {
        this.#playbackStats = playbackStats
        this.#engine = engine
        this.#pollLifecycle = this.#terminator.own(new Terminator())
        this.#terminator.own(engine.isPlaying.catchupAndSubscribe(owner =>
            owner.getValue() ? this.#startPolling() : this.#stopPolling()))
    }

    #startPolling(): void {
        this.#pollLifecycle.terminate()
        this.#lastEvents = this.#playbackStats.underrunEvents
        this.#lastUnderrunDuration = this.#playbackStats.underrunDuration
        this.#lastTotalDuration = this.#playbackStats.totalDuration
        this.#consecutiveSevereChecks = 0
        this.#lastStatsAt = performance.now()
        this.#pollLifecycle.own(Runtime.scheduleInterval(() => this.#poll(), BufferUnderrunDetector.#POLL_INTERVAL_MS))
    }

    #stopPolling(): void {this.#pollLifecycle.terminate()}

    #poll(): void {
        const {underrunEvents, underrunDuration, totalDuration} = this.#playbackStats
        const observedSeconds = totalDuration - this.#lastTotalDuration
        if (observedSeconds === 0) {return}
        const now = performance.now()
        const observationIntervalMs = now - this.#lastStatsAt
        const newUnderruns = underrunEvents - this.#lastEvents
        const underrunSeconds = underrunDuration - this.#lastUnderrunDuration
        this.#lastStatsAt = now
        this.#lastEvents = underrunEvents
        this.#lastUnderrunDuration = underrunDuration
        this.#lastTotalDuration = totalDuration
        if (observedSeconds < 0 || underrunSeconds < 0 || newUnderruns < 0) {
            this.#consecutiveSevereChecks = 0
            return
        }
        const missingRatio = underrunSeconds / observedSeconds
        const timelyObservation = observationIntervalMs <= BufferUnderrunDetector.#MAX_OBSERVATION_INTERVAL_MS
        this.#consecutiveSevereChecks = timelyObservation && missingRatio >= BufferUnderrunDetector.#MIN_UNDERRUN_RATIO
            ? this.#consecutiveSevereChecks + 1 : 0
        const stopEnabled = StudioPreferences.settings.engine["stop-playback-when-overloading"]
        const shouldStop = stopEnabled && this.#consecutiveSevereChecks >= BufferUnderrunDetector.CONSECUTIVE_THRESHOLD
        if (newUnderruns === 0 && underrunSeconds === 0) {return}
        const stoppingPlayback = shouldStop && this.#handleOverload()
        const shouldLog = stoppingPlayback || now - this.#lastDiagnosticAt >= BufferUnderrunDetector.#DIAGNOSTIC_INTERVAL_MS
        if (shouldLog || StudioPreferences.settings.debug["enable-debug-menu"]) {
            const details = {
                newUnderruns,
                totalUnderruns: underrunEvents,
                underrunSeconds,
                observedSeconds,
                missingRatio,
                observationIntervalMs,
                timelyObservation,
                consecutiveSevereChecks: this.#consecutiveSevereChecks,
                playhead: this.#engine.position.getValue(),
                documentVisibility: document.visibilityState,
                sampleRate: this.#engine.sampleRate,
                browserLatencyMs: {
                    average: this.#playbackStats.averageLatency * 1_000,
                    minimum: this.#playbackStats.minimumLatency * 1_000,
                    maximum: this.#playbackStats.maximumLatency * 1_000
                },
                compensationLatencyMs: this.#engine.compensationLatency.getValue() * 1_000,
                renderTiming: this.#engine.worklet.map(worklet => worklet.renderTiming).unwrapOrNull(),
                stopEnabled
            }
            if (shouldLog) {
                console.warn(stoppingPlayback ? "[openDAW audio] Stopping playback after sustained dropouts"
                    : "[openDAW audio] Output underruns detected", details)
                this.#lastDiagnosticAt = now
            } else {
                console.debug("[openDAW audio] Output underruns detected", details)
            }
        }
    }

    #handleOverload(): boolean {
        if (!this.#engine.stopOnOverload()) {return false}
        this.#stopPolling()
        RuntimeNotifier.notify({message: "Audio dropout. Playback stopped.", icon: "Info"})
        return true
    }

    terminate(): void {this.#terminator.terminate()}
}