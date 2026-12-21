# WCLAP MIDI output storage

Allocate a reusable span for each declared note effect at load. Limit retained output to the 256 records accepted by the Rust MIDI device. Keep the valid count separate from each caller's output limit so composite cells can replay the same span. Invalidate the cache before processing a different span and on reset.

Exercise Note Lab with a zero-capacity first read, a second cell reading the original event, a silent span, a new note and a reset with the same serial. Check offset and pitch as well as event counts.
