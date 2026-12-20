import {DefaultObservableValue} from "@opendaw/lib-std"

export namespace PreviewKeys {
    export const addRange = (keys: Set<number>, low: number, high: number): void => {
        for (let pitch = low; pitch <= high; pitch++) {keys.add(pitch)}
    }

    export const publish = async (available: DefaultObservableValue<ReadonlySet<number>>, keys: ReadonlySet<number>,
                                  loads: ReadonlyArray<Promise<void>>): Promise<boolean> => {
        const pending = available.getValue()
        await Promise.all(loads)
        if (available.getValue() !== pending) {return false}
        available.setValue(keys)
        return true
    }
}
