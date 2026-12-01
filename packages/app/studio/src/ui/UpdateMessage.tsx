import css from "./UpdateMessage.sass?inline"
import {Html} from "@opendaw/lib-dom"
import {createElement} from "@opendaw/lib-jsx"
import {isNull} from "@opendaw/lib-std"
import {TextButton} from "@/ui/components/TextButton"
import {StudioService} from "@/service/StudioService"

const className = Html.adoptStyleSheet(css, "UpdateMessage")

export const UpdateMessage = ({service}: { service: StudioService }) => {
    const state = {pending: false}
    const saveAndReload = async (): Promise<boolean> => {
        const profileService = service.projectProfileService
        const project = profileService.getValue().map(profile => profile.project).unwrapOrNull()
        const ready = (): boolean => profileService.getValue().mapOr(
            profile => project === profile.project && !profile.hasUnsavedChanges(), isNull(project))
        if (!await profileService.save()) {return false}
        if (!ready()) {return false}
        location.reload()
        return true
    }
    const onClick = (): void => {
        if (state.pending) {return}
        state.pending = true
        saveAndReload().then(reloading => state.pending = reloading, error => {
            state.pending = false
            console.warn("Could not save and reload", error)
        })
    }
    return (
        <div className={className}>
            <span>Update available!</span>
            <TextButton onClick={onClick}>Save and reload</TextButton>
        </div>
    )
}
