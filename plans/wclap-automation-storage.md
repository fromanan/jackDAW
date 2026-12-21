# WCLAP automation storage

Reuse one record per declared parameter. Link pending records in first-write order and overwrite repeated values in place. Retain the unprocessed tail when an event batch fills. Remove unknown IDs on consumption and preserve queued host values across parameter discovery.

Alternate dry gain while coalescing interleaved wet and dry writes across blocks. Check the resulting audio and run the bridge and MIDI regressions.

## Browser load fixture

Give each instance a distinct UUID and verify unique handles. Reusing the zero UUID exercises composite sharing. Use one host per engine and independent plugin memories. In this browser, three fresh workers each allocated 124 live WASM memories before failure with initial sizes of one, sixteen and one pages respectively. The independent-host fixture requests 128 memories, while 64 audio-ports plugins on one host require 65. This observed threshold depends on the browser environment.
