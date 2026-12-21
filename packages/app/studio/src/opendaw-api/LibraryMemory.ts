import {isDefined} from "@opendaw/lib-std"

export namespace LibraryMemory {
    export const scale = (): number => {
        const heap = Reflect.get(performance, "memory")
        const ratio = isDefined(heap) ? heap.usedJSHeapSize / heap.jsHeapSizeLimit : 0
        if (ratio >= 0.85) {return 0}
        const device = isDefined(globalThis.navigator) ? Reflect.get(navigator, "deviceMemory") : 0
        return ratio >= 0.7 || typeof device === "number" && device > 0 && device <= 2 ? 0.5 : 1
    }
}
