import {isNull, UUID} from "@opendaw/lib-std"
import type {StudioService} from "@/service/StudioService"
import {DevReload} from "@/service/DevReload"
import {AudioHealth} from "./AudioHealth"

export namespace AudioResume {
    const PositionKey = "opendaw.audio.resume"

    export const install = (service: StudioService): void => {
        window.addEventListener("pagehide", () => {
            if (!DevReload.isApproved() || AudioHealth.selected() === AudioHealth.active()) {return}
            service.projectProfileService.getValue().ifSome(profile => {
                sessionStorage.setItem(PositionKey, UUID.toString(profile.uuid) + ":" + service.engine.position.getValue())
            })
        })
        const resume = sessionStorage.getItem(PositionKey)
        sessionStorage.removeItem(PositionKey)
        if (!isNull(resume)) {
            const [uuid, pulses] = resume.split(":")
            const position = Number(pulses)
            const restorePosition = () => service.projectProfileService.getValue().ifSome(profile => {
                if (UUID.toString(profile.uuid) === uuid && Number.isFinite(position) && position >= 0 &&
                    !service.engine.isPlaying.getValue() && !profile.project.isRecording()) {
                    service.engine.setPosition(position)
                }
            })
            if (service.playbackReady.getValue()) {
                restorePosition()
            } else {
                const subscription = service.playbackReady.subscribe(owner => {
                    if (!owner.getValue()) {return}
                    subscription.terminate()
                    restorePosition()
                })
            }
        }
    }
}
