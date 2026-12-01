import {Fonts} from "@/ui/Fonts"
import {Lazy} from "@opendaw/lib-std"

export class FontLoader {
    @Lazy
    static async load() {
        return Promise.all(Object.values(Fonts).map(async properties => {
            const font = new FontFace(properties["font-family"], `url("${properties.src}")`, {
                display: "block",
                weight: String(properties["font-weight"]),
                style: properties["font-style"]
            })
            await font.load().then(loaded => document.fonts.add(loaded)).catch(console.error)
        }))
    }
}