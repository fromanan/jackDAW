# Incremental Jackdaw audio builds

Use one Cargo invocation for the stock devices with the same target, toolchain and PIC flags. Leave Cargo artifacts intact. Store the optimized module next to its exact compiler input and Binaryen version and flags under the ignored target directory. Invalidate the options marker before replacing either file. A changed input, changed optimizer, missing output or missing engine symbol map requires optimization.

Verify the Docker dependency build, compare all cached inputs with their source binaries, and exercise the engine tests. Repeat with an unchanged build and check the optimizer count. Keep the package layout and unoptimized fallback intact.
