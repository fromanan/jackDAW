import {DefaultObservableValue} from "@opendaw/lib-std"

export namespace PreviewKeys {
    export type Layer = {name: string, low: number, high: number}

    export const velocity = (layers: ReadonlyArray<Layer>, position: number): number => {
        const desired = Math.round(Math.min(1, Math.max(0, position)) * 126) + 1
        if (layers.length === 0) {return desired / 127}
        const nearest = layers.map(({low, high}) => Math.max(1, Math.min(high, Math.max(low, desired))))
            .reduce((best, value) => Math.abs(value - desired) < Math.abs(best - desired) ? value : best)
        return nearest / 127
    }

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
