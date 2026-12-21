# Studio workspace preload

The desktop boot path imports App after evaluating main and opening the audio context.
Use the emitted dynamic entry to let the browser fetch and compile App alongside main.
Keep evaluation in boot and leave optional pages lazy.

Check the bundled root and /create for one App modulepreload matching the versioned
import in main. Check that the offline bootstrap remains present. Compare a cold
visit and reload in a browser with the same project and release cache state.
