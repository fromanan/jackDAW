import {Branding} from "@/Branding"
import css from "./Footer.sass?inline"
import {createElement, Frag, LocalLink, replaceChildren, RouteLocation} from "@opendaw/lib-jsx"
import {isAbsent, isDefined, isNotNull, Lifecycle, Nullable, RuntimeNotifier, Terminator, TimeSpan} from "@opendaw/lib-std"
import {StudioService} from "@/service/StudioService"
import {Surface} from "@/ui/surface/Surface"
import {AnimationFrame, Events, Html} from "@opendaw/lib-dom"
import {Runtime} from "@opendaw/lib-runtime"
import {FooterLabel} from "@/service/FooterLabel"
import {StudioPreferences} from "@opendaw/studio-core"
import {Colors} from "@opendaw/studio-enums"
import {AudioData} from "@opendaw/lib-dsp"
import {FooterItem} from "@/ui/FooterItem"
import {EngineAddresses} from "@opendaw/studio-adapters"
import {LatencyWarning} from "@/ui/LatencyWarning"
import {StorageUsage} from "@/storage/StorageUsage"
import {AudioPerformance} from "@/audio/AudioPerformance"
import {AudioHealth} from "@/audio/AudioHealth"
import {NativeOutput} from "@/audio/NativeOutput"
import {AudioOutputDiagnostics} from "@/audio/AudioOutputDiagnostics"

const className = Html.adoptStyleSheet(css, "footer")

type Construct = { lifecycle: Lifecycle, service: StudioService }

const dismissibleWarning = (anchor: HTMLElement, message: string, href: string, label: string) => {
    const state: { warning: Nullable<HTMLElement>, dismissed: boolean } = {warning: null, dismissed: false}
    const hide = () => {
        state.warning?.remove()
        state.warning = null
    }
    const show = () => {
        if (isNotNull(state.warning) || state.dismissed) {return}
        const warning: HTMLElement = (
            <LatencyWarning anchor={anchor} message={message} href={href} label={label} dismiss={() => {
                state.dismissed = true
                hide()
            }}/>
        )
        state.warning = warning
        anchor.appendChild(warning)
    }
    return {show, hide}
}

export const Footer = ({lifecycle, service}: Construct) => {
    const {audioContext, buildInfo, engine, projectProfileService} = service
    return (
        <footer className={className}>
            <FooterItem title="Online" onInit={({value}) => {
                const updateOnline = () => value.textContent = navigator.onLine ? "Yes" : "No"
                lifecycle.ownAll(
                    Events.subscribe(window, "online", updateOnline),
                    Events.subscribe(window, "offline", updateOnline))
                updateOnline()
            }}/>
            <FooterItem title="Agent" className="agent hidden" minWidth="10ch" onInit={({component, value}) => {
                component.title = "Click to disconnect the agent"
                const {agentConnection} = service
                lifecycle.ownAll(
                    agentConnection.catchupAndSubscribe(option => option.ifSome(connection =>
                        lifecycle.own(connection.state.catchupAndSubscribe(owner => {
                            const state = owner.getValue()
                            value.textContent = state === "connected" ? "Connected" : "Connecting"
                            component.classList.toggle("connected", state === "connected")
                            component.classList.toggle("hidden", state === "off")
                        })))),
                    Events.subscribe(component, "click", () => agentConnection.ifSome(connection => connection.disconnect())))
            }}/>
            <FooterItem className="name" title="Project"
                        onInit={({component, value}) => {
                            const profileLifecycle = lifecycle.own(new Terminator())
                            lifecycle.ownAll(
                                Events.subscribeDblDwn(component, event => {
                                    const optProfile = projectProfileService.getValue()
                                    if (optProfile.isEmpty()) {return}
                                    const profile = optProfile.unwrap()
                                    const name = profile.meta.name
                                    if (isDefined(name)) {
                                        Surface.get(component).requestFloatingTextInput(event, name)
                                            .then(name => profile.updateMetaData("name", name))
                                    }
                                }),
                                projectProfileService.catchupAndSubscribe(optProfile => {
                                    profileLifecycle.terminate()
                                    if (optProfile.nonEmpty()) {
                                        const profile = optProfile.unwrap()
                                        const updateName = (): void => {
                                            const savedName = profile.saved() ? profile.meta.name.trim() : ""
                                            const name = savedName || "Untitled"
                                            const dirty = profile.hasUnsavedChanges()
                                            const label = dirty ? `${name} (*)` : name
                                            const title = `${Branding.ProjectTitle} | ${label}`
                                            if (document.title !== title) {document.title = title}
                                            const hint = dirty ? "Unsaved project changes" : ""
                                            if (value.textContent === label && value.title === hint) {return}
                                            value.textContent = label
                                            value.title = hint
                                            value.setAttribute("aria-label", dirty ? `${name}, unsaved changes` : name)
                                        }
                                        updateName()
                                        profileLifecycle.ownAll(profile.subscribeMetaData(updateName),
                                            Runtime.scheduleInterval(updateName, 250))
                                    } else {
                                        document.title = Branding.ProjectTitle
                                        value.textContent = "⏏︎"
                                        value.title = ""
                                        value.removeAttribute("aria-label")
                                    }
                                }))
                        }}/>
            <div className="save-status" role="status" onInit={element => {
                lifecycle.own(projectProfileService.pendingSaves.catchupAndSubscribe(owner => {
                    const saving = owner.getValue() > 0
                    element.classList.toggle("saving", saving)
                    element.textContent = saving ? "Saving…" : ""
                }))
            }}/>
            <FooterItem title="SampleRate">{`${audioContext.sampleRate / 1000}k`}</FooterItem>
            <FooterItem title="Output" minWidth="6ch"
                        onInit={({component, value}) => {
                            const monitor = AudioHealth.latencyMonitor()
                            const profile = AudioHealth.active()
                            const {show, hide} = dismissibleWarning(component,
                                "High output latency", "/manuals/latency", "How to reduce it")
                            lifecycle.ownAll(
                                Runtime.scheduleInterval(() => {
                                    const native = NativeOutput.status(service).unwrapOrNull()
                                    if (isNotNull(native)) {
                                        value.textContent = native.label
                                        value.style.color = ""
                                        component.title = native.details
                                        hide()
                                        return
                                    }
                                    const {baseLatencyMs, outputLatencyMs} = AudioOutputDiagnostics.output(audioContext)
                                    const outputKnown = isNotNull(outputLatencyMs) && outputLatencyMs > 0
                                    const highLatency = monitor(outputLatencyMs, StudioPreferences.settings.engine["latency-warning-threshold"],
                                        performance.now(), audioContext.state === "running" && !document.hidden)
                                    value.textContent = outputKnown ? `${outputLatencyMs.toFixed(1)}ms` : "N/A"
                                    value.style.color = highLatency ? Colors.orange.toString() : ""
                                    const buffering = isAbsent(baseLatencyMs) ? "" : ` · Browser buffering ${baseLatencyMs.toFixed(1)} ms`
                                    component.title = `Audio Buffer · ${profile.name} (${profile.ms} ms requested)${buffering}`
                                    if (highLatency) {show()} else {hide()}
                                }, 1000),
                                {terminate: hide}
                            )
                        }}>N/A</FooterItem>
            <FooterItem title="Dropouts" minWidth="4ch" className="clickable"
                        onInit={({component, value}) => {
                            lifecycle.own(Events.subscribe(component, "click", () => AudioPerformance.show(service)))
                            const monitor = AudioHealth.monitor()
                            const profile = AudioHealth.active()
                            const update = () => {
                                const stats = AudioOutputDiagnostics.playback(audioContext)
                                AudioPerformance.sample(service, stats)
                                const native = NativeOutput.status(service).unwrapOrNull()
                                if (isNotNull(native)) {
                                    value.textContent = "N/A"
                                    component.title = native.details
                                    return
                                }
                                const timing = engine.worklet.map(worklet => worklet.renderTiming.measurements).unwrapOrNull()
                                value.textContent = isNotNull(stats) ? String(stats.underrunEvents) : "N/A"
                                const lost = isNotNull(stats) ? (stats.underrunDurationMs?.toString() ?? "unknown") + " ms lost since startup" : "Counters unavailable"
                                const load = isNotNull(timing)
                                    ? engine.cpuLoad.getValue().toFixed(1) + "% DSP, " + timing.overBudgetBlocks +
                                        "/" + timing.measuredBlocks + " recent blocks over budget"
                                    : "DSP timing off or unavailable"
                                component.title = profile.name + " (" + profile.ms + " ms target) · " + lost + " · " + load
                                const playing = engine.isPlaying.getValue() && audioContext.state === "running" && !document.hidden
                                if (monitor(stats?.underrunEvents ?? -1, performance.now(), playing)) {
                                    RuntimeNotifier.notify({message: "Recurring audio dropouts. " + AudioHealth.recommendation(), icon: "Warning"})
                                }
                            }
                            update()
                            lifecycle.own(Runtime.scheduleInterval(update, 1000))
                        }}>N/A</FooterItem>
            <FooterItem title="PDC" minWidth="6ch"
                        onInit={({component, value}) => {
                            const {show, hide} = dismissibleWarning(component,
                                "Delay compensation capped at 100 ms", "/manuals/delay-compensation", "Learn more")
                            lifecycle.ownAll(
                                engine.compensationLatency.catchupAndSubscribe(owner => {
                                    const seconds = owner.getValue()
                                    component.classList.toggle("hidden", seconds <= 0.0)
                                    value.textContent = `${(seconds * 1000.0).toFixed(1)}ms`
                                }),
                                engine.compensationExceeded.catchupAndSubscribe(owner =>
                                    value.style.color = owner.getValue() ? Colors.orange.toString() : ""),
                                Runtime.scheduleInterval(() => {
                                    const visible = component.isConnected && !component.classList.contains("hidden")
                                    if (visible && engine.compensationExceeded.getValue()) {show()} else {hide()}
                                }, 1000),
                                {terminate: hide}
                            )
                        }}>0.0ms</FooterItem>
            <FooterItem title="CPU Load" minWidth="4ch"
                        onInit={({component, value}) => {
                            lifecycle.own(engine.preferences.catchupAndSubscribe(enabled => {
                                component.classList.toggle("hidden", !enabled)
                            }, "debug", "dspLoadMeasurement"))
                            lifecycle.own(engine.cpuLoad.catchupAndSubscribe(owner => {
                                const percent = owner.getValue()
                                value.textContent = `${percent}%`
                                value.style.color = percent >= 100 ? Colors.red.toString()
                                    : percent > 75 ? Colors.orange.toString() : ""
                            }))
                        }}>0%</FooterItem>
            <FooterItem title="Memory" minWidth="7ch"
                        onInit={({value}) => {
                            const runtime = lifecycle.own(new Terminator())
                            const megabytes = (bytes: number) => (bytes / (1024 * 1024)).toFixed(0)
                            lifecycle.own(projectProfileService.catchupAndSubscribe(optProfile => {
                                runtime.terminate()
                                if (optProfile.isEmpty()) {
                                    value.textContent = "N/A"
                                    return
                                }
                                const {project} = optProfile.unwrap()
                                runtime.own(project.liveStreamReceiver
                                    .subscribeFloats(EngineAddresses.HEAP, values =>
                                        value.textContent =
                                            `${megabytes(values[0])}/${megabytes(values[2])}M`))
                            }))
                        }}>N/A</FooterItem>
            <FooterItem title="Storage" minWidth="11ch" className="clickable"
                        onInit={({component, value}) => {
                            const render = () => {
                                if (StorageUsage.isScanning().getValue()) {
                                    value.textContent = "scanning..."
                                    value.style.color = ""
                                    return
                                }
                                StorageUsage.observable().match({
                                    none: () => {
                                        value.textContent = "N/A"
                                        value.style.color = ""
                                    },
                                    some: bytes => {
                                        value.textContent = StorageUsage.format(bytes)
                                        value.style.color = StorageUsage.isCritical(bytes) ? Colors.red.toString() : ""
                                    }
                                })
                            }
                            lifecycle.ownAll(
                                StorageUsage.observable().catchupAndSubscribe(render),
                                StorageUsage.isScanning().subscribe(render),
                                Runtime.scheduleInterval(() => {
                                    if (document.visibilityState === "visible") {StorageUsage.refresh().finally()}
                                }, 60_000),
                                Events.subscribe(component, "click", () => RouteLocation.get().navigateTo("/storage")))
                            component.title = `Browser storage used by ${Branding.ProjectName}, click to clean up`
                            service.firstWorkspacePaint.then(async () => {
                                if (component.isConnected) {await StorageUsage.refresh()}
                            }).catch(console.warn)
                        }}>N/A</FooterItem>
            <FooterItem title="FPS"
                        onInit={({component, value}) => {
                            const lifeSpan = lifecycle.own(new Terminator())
                            lifecycle.own(StudioPreferences.catchupAndSubscribe(show => {
                                component.classList.toggle("hidden", !show)
                                if (show) {
                                    let frame = 0 | 0
                                    let lastTime = Date.now()
                                    lifeSpan.own(AnimationFrame.add(() => {
                                        if (Date.now() - lastTime >= 1000) {
                                            value.textContent = String(frame)
                                            lastTime = Date.now()
                                            frame = 0
                                        } else {frame++}
                                    }))
                                } else {
                                    lifeSpan.terminate()
                                }
                            }, "debug", "footer-show-fps-meter"))
                        }}>0</FooterItem>
            <FooterItem title="Samples (GC)"
                        onInit={({component, value}) => {
                            const lifeSpan = lifecycle.own(new Terminator())
                            lifecycle.own(StudioPreferences.catchupAndSubscribe(show => {
                                component.classList.toggle("hidden", !show)
                                if (show) {
                                    lifeSpan.own(Runtime.scheduleInterval(() => {
                                        value.textContent = AudioData.count().toString()
                                    }, 1000))
                                } else {
                                    lifeSpan.terminate()
                                }
                            }, "debug", "footer-show-samples-memory"))
                        }}>0</FooterItem>
            <div style={{display: "contents"}}
                 onInit={element => {
                     const lifeSpan = lifecycle.own(new Terminator())
                     lifecycle.own(StudioPreferences.catchupAndSubscribe(show => {
                         element.classList.toggle("hidden", !show)
                         if (show) {
                             replaceChildren(element, (
                                 <Frag>
                                     <FooterItem title="Build Version">{buildInfo.uuid}</FooterItem>
                                     <FooterItem title="Build Time"
                                                 onInit={({value}) => {
                                                     const buildDateMillis = new Date(buildInfo.date).getTime()
                                                     const update = () => value.textContent =
                                                         TimeSpan.millis(buildDateMillis - new Date().getTime()).toUnitString()
                                                     lifeSpan.own(Runtime.scheduleInterval(update, 1000))
                                                     update()
                                                 }}/>
                                 </Frag>
                             ))
                         } else {
                             replaceChildren(element)
                             lifeSpan.terminate()
                         }
                     }, "debug", "footer-show-build-infos"))
                 }}/>
            <div style={{display: "contents"}}
                 onInit={element => service.registerFooter((): FooterLabel => {
                     let titleRef!: HTMLElement
                     let valueRef!: HTMLElement
                     const item: HTMLElement = <FooterItem title="" onInit={({title, value}) => {
                         titleRef = title
                         valueRef = value
                     }}/>
                     element.appendChild(item)
                     return {
                         setTitle: (text: string) => titleRef.textContent = text,
                         setValue: (text: string) => valueRef.textContent = text,
                         terminate: () => {if (item.isConnected) {item.remove()}}
                     } satisfies FooterLabel
                 })}/>
            <div style={{flex: "1"}}/>
            <div style={{color: Colors.cream.toString()}}>
                <LocalLink href="/privacy">Privacy</LocalLink> · <LocalLink href="/imprint">Imprint</LocalLink>
            </div>
        </footer>
    )
}
