# Bounded note input

Allocate type, pitch and velocity storage once per loaded plugin. Use the CLAP field widths and the existing 128-note limit. Clear the count after delivery and on reset so repeated bursts do not rebuild an array or allocate a record per note.

Send 129 notes to Note Lab and check the cap and last pitch. Follow with a note-off and a different velocity, then reset with a pending note and verify silence.

## Browser stress check

At 48 kHz, run 12 distinct Basics reverbs, writing ten parameters per instance per 128-frame block. Run four competing compute workers. Alternate 128 note-ons with 128 note-offs in Note Lab, verifying the output event count each block. In a 30-second AudioWorklet run with the existing 128-block reserve held active, 61 of 9,000 timed blocks exceeded 2.67 ms. The median was 1.165 ms and the maximum was 17.51 ms. The ring reported no gaps and browser output reported no underruns. This fixture exercises plugin rendering and queue delivery without the Studio UI.

In a separate paired control without Note Lab, pause the producer for 120 ms at blocks 2,200 and 6,700 and increase the reserve at block 4,200. The normal queue drained from 25 to zero and recorded one gap. The larger queue drained from 124 to 75 with no gap. Longer lookahead can delay interactive edits, so this test does not change the default.

A Node control using the same 12 reverbs found one recorded GC overlap among 176 late blocks. Browser weak-reference clearance only narrows the window of a collection. Neither measurement identifies the cause of an individual browser delay.
