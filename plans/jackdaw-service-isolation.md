# Jackdaw service isolation

Keep the published Studio available independently of build and test load. The builder syncs the checkout and prepares the inactive release with its offline bundle. A Unix socket serializes requests to the live router. Its saved pointer is authoritative even if the builder exits before receiving the promotion response. A fresh query precedes each snapshot so an interrupted publication cannot cause the builder to overwrite an active release.

The live container masks the compilation tree and has no checkout mount. Tests copy the source volume subdirectory read-only into a private working tree and exit without changing the shared cache, release or project files.

Run the handoff fixture with `--split` to exercise a builder restart, failed compilation, bad engine, successful publication and subsequent frontend change. Verify the Compose test service runs the offline tests with its input mounted read-only. Check the active slot's manifest, page, engine and process list. Sample the live container's CPU counter while the other containers do real work, keeping promotion and browser requests distinct from idle time.
