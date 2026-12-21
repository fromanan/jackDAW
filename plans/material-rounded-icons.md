# Material Rounded studio controls

Use the SVG geometry from @mui/icons-material 7.3.4 (Rounded) inside the existing symbol library. The 24-unit artboard scales with the existing em-sized viewport and currentColor follows the control state. Keep the original IDs so dynamic controls work without React. Preserve brand marks, specialist drawings and cursor artwork with fixed hotspots.

Compare symbol IDs and order with the previous library. Render each replacement at 12, 16, 24, 48 and 96 pixels and check for empty or clipped shapes. In Studio, check transport states, menus and call toggles at normal and increased zoom.

## Brand and specialist SVGs

Use GitHub, Instagram, LinkedIn and DirectionsRunRounded paths from the same MUI release. Keep WebCLAP identical to the paths in packages/app/manual/public/webclap.svg. Center the mark on a square canvas with padding. Adjust specialist view boxes around the painted bounds, including filter and Signalsmith strokes. Leave cursor hotspots unchanged.

Render the remaining 124 symbols at the same five sizes and check the painted bounds in an expanded viewport for overflow. Compare WebCLAP path data directly with the manual asset.

## Small controls

Use Material Rounded paths for waveform, mixing, vinyl, meter, EQ, bus, generator, audio device, cloud, embedded window, pad grid and cable. Reduce instrument drawings, tape reel, dial and wave folding to distinct silhouettes. Reuse the waveform in sample rows. Set menu glyphs to 16px with 3px side margins to avoid fractional sizing at default zoom.

Compare the old and new drawings side by side. Check menu headers, commands and sliders for aligned labels, then verify sample names and waveform icons remain visible together.

## Instrument silhouettes and Fold

Use the generated six-glyph reference to draw native SVG paths for a horizontal fretboard with note positions, acoustic and electric guitars, a drum kit, saxophone and tape reel. Keep the existing BassGuitar identifier for saved projects. Use Material Rounded CloudQueue, CloseFullscreen and Waves for cloud, embedded panels and Fold.

Compare the nine symbols against the previous revision at small sizes. Check for clear guitar cutaways, a visible sound hole, separate toms and cymbals, a curved saxophone bell and three reel openings.

## 20px default

Set the shared SVG font size with a low-specificity selector so compact and oversized controls can still set their own size. Let menu items and the bus picker inherit it. Give the catalog labels more space. Simplify drum hardware, the saxophone bell and the fretboard, then strengthen the waveform strokes.

At 100% zoom, check the Icons page and Create Aux Bus dialog in Helium. Measure the SVG boxes at 20px, inspect the controls for clipping and compare the silhouettes with the previous captures. The isolated preview loads the five changed modules from the local checkout.

## Mixer and timeline controls

Keep M and S as rounded strokes within the shared 24-unit artboard. Fit each inside a 20px frame in channel strips and track headers. Use MUI ViewAgendaRounded and GridViewRounded for primary tracks and clips. Draw a solid pointer, range brackets and an arrow toward the playhead. Use the shared 20px size for the timeline tools and keep clip launch controls within the existing column width.

Open Orange 3 at 100% zoom. Check inactive controls, mute Playfield and solo Vaporisateur. Switch between Mixer and Timeline and confirm the same orange M and yellow S, with labels, frame edges and clip numbers visible. Run Studio tests and type-check both packages.
