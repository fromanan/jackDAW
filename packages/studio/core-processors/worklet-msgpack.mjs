// Project storage runs outside AudioWorkletGlobalScope, which lacks the codec's text APIs.
function unavailable() {
    throw new Error("MessagePack project storage is unavailable in audio worklets")
}

export {unavailable as encode, unavailable as decode, unavailable as ExtData}
