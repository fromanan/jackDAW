import {Branding} from "@/Branding"

// Escape hatch for AUTOMATED browser sessions (set `localStorage["opendaw-suppress-unload-guard"]`):
// swallow every beforeunload prompt so scripted reloads never hang on the native dialog.
if (localStorage.getItem("opendaw-suppress-unload-guard") !== null) {
    window.addEventListener("beforeunload", event => event.stopImmediatePropagation(), {capture: true})
}
import {isDefined, Progress, RuntimeNotification, RuntimeNotifier, Terminator, tryCatch, UUID} from "@opendaw/lib-std"
import {StudioService} from "@/service/StudioService"
import {SampleMetaData, SoundfontMetaData} from "@opendaw/studio-adapters"
import {Dialogs} from "@/ui/components/dialogs.tsx"
import {installCursors} from "@/ui/Cursors.ts"
import type {BuildInfo} from "./BuildInfo"
import {Surface} from "@/ui/surface/Surface.tsx"
import {Layers} from "@/ui/surface/Layers.tsx"
import {replaceChildren} from "@opendaw/lib-jsx"
import {
    AudioContexts,
    AudioWorklets,
    BufferUnderrunDetector,
    CloudAuthManager,
    ContextMenu,
    FactoryCatalog,
    GlobalSampleLoaderManager,
    GlobalSoundfontLoaderManager,
    Workers
} from "@opendaw/studio-core"
import {OpenPresetAPI, OpenSampleAPI, OpenSoundfontAPI, WclapCatalog} from "@/opendaw-api"
import {testFeatures} from "@/features.ts"
import {MissingFeature} from "@/ui/MissingFeature.tsx"
import {Promises} from "@opendaw/lib-runtime"
import {AnimationFrame, Browser, Html, ShortcutManager} from "@opendaw/lib-dom"
import {AudioOutputDevice} from "@/audio/AudioOutputDevice"
import {AudioResume} from "@/audio/AudioResume"
import {AudioHealth} from "@/audio/AudioHealth"
import {AudioOutputDiagnostics} from "@/audio/AudioOutputDiagnostics"
import {FontLoader} from "@/ui/FontLoader"
import {ErrorHandler} from "@/errors/ErrorHandler.ts"
import {ReportNames} from "@/errors/ReportNames"
import {AudioData} from "@opendaw/lib-dsp"
import {ChainedSampleProvider, ChainedSoundfontProvider, ChainedWclapProvider} from "@opendaw/studio-p2p"
import {IconSymbol, initializeColors, setColorScheme} from "@opendaw/studio-enums"
import {SampleStorage, StudioPreferences, WclapStorage} from "@opendaw/studio-core"
import {StudioShortcutManager} from "@/service/StudioShortcutManager"
import {Menu} from "@/ui/components/Menu"
import {TouchContextMenu} from "@/ui/TouchContextMenu"
import {WasmEngine} from "@opendaw/studio-core-wasm"
import {MasteringDeviceBoxType, MasteringDeviceUrl} from "@opendaw/studio-matchering/device-url"
import {CustomServerDialogs} from "@/custom-server/CustomServerDialogs"
import {StorageFull} from "@/storage/StorageFull"
import {StorageUsage} from "@/storage/StorageUsage"

if ("stackTraceLimit" in Error) {Error.stackTraceLimit = 50}

const showAudioStartupFailure = (message: string, context?: AudioContext): void => {
    context?.close().catch(error => console.warn("[openDAW audio] Could not close failed audio context", error))
    document.querySelector("#preloader")?.remove()
    alert(message)
}

export const boot = async ({workersUrl, workletsUrl, wasmProcessorUrl, wasmOfflineWorkerUrl}: {
    workersUrl: string, workletsUrl: string
    wasmProcessorUrl: string, wasmOfflineWorkerUrl: string
}) => {
    console.debug("booting...")
    console.debug(location.origin)
    FontLoader.load().catch(console.error)
    const testFeaturesResult = await Promises.tryCatch(testFeatures())
    if (testFeaturesResult.status === "rejected") {
        document.querySelector("#preloader")?.remove()
        replaceChildren(document.body, MissingFeature({error: testFeaturesResult.error}))
        return
    }
    console.debug("isLocalHost", Browser.isLocalHost())
    console.debug("agent", Browser.userAgent)
    const fallbackRate = Browser.isFirefox() ? undefined : 48000
    const audioOptions: AudioContextOptions = {sampleRate: AudioHealth.rate(fallbackRate), latencyHint: AudioHealth.start()}
    const attempt = tryCatch(() => new AudioContext(audioOptions))
    const {status: audioContextStatus, value: context, error: audioContextError} = (() => {
        if (attempt.status === "success" || audioOptions.sampleRate === fallbackRate) {return attempt}
        console.warn("Could not open the requested audio rate. Retrying the default.", attempt.error)
        audioOptions.sampleRate = fallbackRate
        return tryCatch(() => new AudioContext(audioOptions))
    })()
    if (audioContextStatus === "failure") {
        console.error("[openDAW audio] Could not create audio context", audioContextError, audioOptions)
        return showAudioStartupFailure("Something went wrong while opening the audio device. Refresh the page to try again.")
    }
    AudioOutputDiagnostics.observe(context, audioOptions)
    if (context.sampleRate < 44100) {
        console.warn("[openDAW audio] Unsupported output sample rate", AudioOutputDiagnostics.output(context))
        return showAudioStartupFailure(
            `Your browser runs audio at ${context.sampleRate} Hz. ${Branding.ProjectName} needs at least 44100 Hz. ` +
            "Change the output device or its sample rate, then refresh the page.", context)
    }
    console.debug(`Error.stackTraceLimit: ${Error.stackTraceLimit ?? "N/A"}`)
    // purge identifiers written by the old client-side counting (§25 TDDDG)
    localStorage.removeItem("__id__")
    localStorage.removeItem("reported-latencies")
    AudioWorklets.install(workletsUrl)
    WasmEngine.install({
        processorUrl: wasmProcessorUrl,
        offlineWorkerUrl: wasmOfflineWorkerUrl,
        wasmUrl: `${import.meta.env.BASE_URL}wasm-engine`,
        extraDevices: [{url: MasteringDeviceUrl, boxType: MasteringDeviceBoxType}]
    })
    const app = Promises.tryCatch(import("@/ui/App.tsx"))
    const output = Promises.tryCatch(AudioOutputDevice.create(context))
    const {promise: firstWorkspacePaint, resolve: workspacePainted} = Promise.withResolvers<void>()
    if (import.meta.env.DEV) {
        const {DevWorker} = await import("@/service/DevWorker")
        await DevWorker.install(workersUrl)
    } else {
        await Workers.install(workersUrl)
    }
    if (import.meta.env.DEV || import.meta.env.BASE_URL.startsWith("/__jackdaw/")) {
        firstWorkspacePaint.then(() => import("@/script/AgentLibrary")).then(({AgentLibrary}) => AgentLibrary.install())
            .catch(error => console.warn("Saved project sync unavailable", error))
    }
    const audioModulesReady = Promises.tryCatch(Promise.all([
        AudioWorklets.createFor(context),
        firstWorkspacePaint.then(() => WasmEngine.ensureReady(context))
    ]).then(([, wasmReady]) => {
        if (!wasmReady) {throw new Error("Could not load the audio engine modules")}
    }))
    const buildInfo: BuildInfo = {
        uuid: import.meta.env.BUILD_UUID,
        date: import.meta.env.BUILD_DATE,
        env: import.meta.env.PROD ? "production" : "development"
    }
    if (context.state === "suspended") {
        const resumeOnClick = async () => {
            if (!await AudioContexts.resume(context)) {return}
            window.removeEventListener("click", resumeOnClick, {capture: true})
        }
        window.addEventListener("click", resumeOnClick, {capture: true})
    }
    const devices = await output
    if (devices.status === "rejected") {throw devices.error}
    const audioDevices = devices.value
    FactoryCatalog.install({
        samples: () => OpenSampleAPI.get().all(),
        soundfonts: () => OpenSoundfontAPI.get().all(),
        presets: () => OpenPresetAPI.get().list()
    })
    const chainedSampleProvider = new ChainedSampleProvider({
        fetch: async (uuid: UUID.Bytes, progress: Progress.Handler): Promise<[AudioData, SampleMetaData]> =>
            OpenSampleAPI.get().load(uuid, progress)
    })
    const chainedSoundfontProvider = new ChainedSoundfontProvider({
        fetch: async (uuid: UUID.Bytes, progress: Progress.Handler): Promise<[ArrayBuffer, SoundfontMetaData]> =>
            OpenSoundfontAPI.get().load(uuid, progress)
    })
    const chainedWclapProvider = new ChainedWclapProvider()
    WclapStorage.installRemote(id => WclapCatalog.get().load(id)
        .catch(() => chainedWclapProvider.fetch(UUID.parse(id), Progress.Empty)))
    SampleStorage.get().format = "smallest"
    const sampleManager = new GlobalSampleLoaderManager(chainedSampleProvider, {retain: "while-used"})
    const soundfontManager = new GlobalSoundfontLoaderManager(chainedSoundfontProvider)
    const cloudAuthManager = CloudAuthManager.create({
        Dropbox: "jtehjzxaxf3bf1l",
        GoogleDrive: "628747153367-gt1oqcn3trr9l9a7jhigja6l1t3f1oik.apps.googleusercontent.com",
        SoundCloud: "t2NZPSxHxTi38C9g6gCMfMr7V1zjdEPa"
    }, () => CustomServerDialogs.connect())
    const service: StudioService = new StudioService(context, new AudioWorklets(context), audioModulesReady,
        firstWorkspacePaint, audioDevices,
        sampleManager, soundfontManager, chainedSampleProvider, chainedSoundfontProvider, chainedWclapProvider,
        cloudAuthManager, buildInfo)
    const titleLifecycle = new Terminator()
    service.projectProfileService.catchupAndSubscribe(optProfile => {
        titleLifecycle.terminate()
        if (optProfile.isEmpty()) {
            document.title = Branding.ProjectTitle
            return
        }
        const profile = optProfile.unwrap("active project")
        const updateTitle = (): void => {
            const name = profile.saved() ? profile.meta.name.trim() : ""
            document.title = `${Branding.ProjectTitle} | ${name || "Untitled"}`
        }
        updateTitle()
        titleLifecycle.own(profile.subscribeMetaData(updateTitle))
    })
    if (import.meta.env.DEV) {AudioResume.install(service)}
    if (isDefined(context.playbackStats)) {
        new BufferUnderrunDetector(context.playbackStats, service.engine)
    }
    const errorHandler = new ErrorHandler(buildInfo, () => service.recovery.createBackupCommand(),
        () => ReportNames.collectNames(service))
    service.engineErrors.subscribe(event => errorHandler.reportEngineError(event, WasmEngine.recentUpdates()))
    const surface = Surface.main({
        config: (surface: Surface) => surface.ownAll(
            ContextMenu.install(surface.owner, (menuItem, {clientX, clientY, target}, watch) => {
                Html.unfocus(surface.owner)
                const offset = 2
                const x: number = clientX - offset
                const y: number = clientY
                const menu = Menu.create(menuItem)
                menu.moveTo(x, y)
                menu.attach(target instanceof Element ? Layers.get(target).flyout : surface.flyout)
                menu.own(watch(() => menu.terminate()))
                if (target instanceof Element) {
                    menu.own(AnimationFrame.add(() => {if (!target.isConnected) {menu.terminate()}}))
                }
            }),
            TouchContextMenu.install(surface.owner))
    }, errorHandler)
    Surface.subscribeKeyboard("keydown", event => ShortcutManager.get().handleEvent(event), Number.MAX_SAFE_INTEGER)
    StudioPreferences.catchupAndSubscribe(({"color-scheme": scheme}) => {
        setColorScheme(scheme)
        Surface.forEach(surface => initializeColors(surface.owner.document.documentElement))
    }, "appearance")
    RuntimeNotifier.install({
        info: (request) => Dialogs.info(request),
        approve: (request) => Dialogs.approve({...request, reverse: true}),
        progress: (request): RuntimeNotification.ProgressUpdater => Dialogs.progress(request),
        notify: ({message, icon, origin}) => Surface.get(origin)
            .toast(message, isDefined(icon) ? IconSymbol.fromName(icon) : IconSymbol.Notification)
    })
    StorageFull.install(service.assetCache, () => StorageUsage.refresh().finally())
    AnimationFrame.start(window)
    const startupStatus = document.querySelector("#preloader header span")
    if (isDefined(startupStatus)) {startupStatus.textContent = "Restoring workspace…"}
    const [appResult] = await Promise.all([app, service.recoveryReady])
    if (appResult.status === "rejected") {throw appResult.error}
    const {App} = appResult.value
    StudioShortcutManager.install(service)
    replaceChildren(surface.ground, App(service))
    document.querySelector("#preloader")?.remove()
    const paintTimeout = window.setTimeout(workspacePainted, 250)
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        clearTimeout(paintTimeout)
        workspacePainted()
    }))
    installCursors()
    firstWorkspacePaint.then(() => import("@/BackgroundStartup")).then(({BackgroundStartup}) => BackgroundStartup.start(service))
        .catch(error => console.warn("Background startup failed", error))
}
