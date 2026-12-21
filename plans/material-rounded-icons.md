# Material Rounded studio controls

Use the SVG geometry from @mui/icons-material 7.3.4 (Rounded) inside the existing symbol library. The 24-unit artboard scales with the existing em-sized viewport and currentColor follows the control state. Keep the original IDs so dynamic controls work without React. Preserve brand marks, specialist drawings and cursor artwork with fixed hotspots.

Compare symbol IDs and order with the previous library. Render each replacement at 12, 16, 24, 48 and 96 pixels and check for empty or clipped shapes. In Studio, check transport states, menus and call toggles at normal and increased zoom.

## Brand and specialist SVGs

Use GitHub, Instagram, LinkedIn and DirectionsRunRounded paths from the same MUI release. Keep WebCLAP identical to the paths in packages/app/manual/public/webclap.svg. Center the mark on a square canvas with padding. Adjust specialist view boxes around the painted bounds, including filter and Signalsmith strokes. Leave cursor hotspots unchanged.

Render the remaining 124 symbols at the same five sizes and check the painted bounds in an expanded viewport for overflow. Compare WebCLAP path data directly with the manual asset.
