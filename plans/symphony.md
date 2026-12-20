# Symphony in the Sampler

Use the [VSCO 2 CE 1.1.0 recordings and mappings](https://github.com/sgossner/VSCO-2-CE/releases/tag/1.1.0)
by Sam Gossner and Simon Dalzell, released under [CC0](https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE).
Pin the release tree and fetch only one instrument at a time. Parse individual patches with the existing SFZ
reader, deduplicate paths, and import WAVs into Multi Samples in bounded batches. Replace the mapping in a
single edit after all samples succeed. A failed import can leave previously stored WAVs in local storage.

The Articulation menu enables the matching Symphony groups and disables the others in one edit.
Group names starting with `Symphony · ` identify the choices. Renaming a group outside that convention
detaches it from switching. Inactive groups keep their samples, so hide unused-sample cleanup while switching
is available. Patches share the first patch's device envelope. Switching is manual and affects new notes.

## Acceptance

1. Open Sample Zones in a Sampler and choose Symphony · VSCO 2 CE, Strings, Violins.
   Cancel once and verify the previous mapping remains. Confirm and check the local samples.
2. Play the same notes with Sustain, Pizzicato, Spiccato and Tremolo. Switch offline and undo one switch.
   Save and reopen the project. Check the active choice and the other three choices.
3. Load Harp and verify the selector disappears. Interrupt a different download and verify Harp still plays.
4. Run Symphony.test.ts with VSCO_LIVE=1 to check the pinned SFZ files and a WAV per instrument.
   The offline tests exercise sample remapping, switching and errors.
