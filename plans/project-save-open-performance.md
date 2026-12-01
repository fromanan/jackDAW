# Faster Studio project saves and opens

The project codec keeps the existing binary layout. The writer fills length prefixes in the output buffer and the reader uses bounded views, so one damaged record cannot consume an adjacent record. Project saves send ordered file writes as one storage worker request. Metadata is written last, and a failed first save removes the new project directory before quota recovery runs. Read replies transfer the worker-owned file bytes. Save messages retain an independent snapshot for quota retries.

Project open checks only the referenced local asset IDs before consulting the factory catalog. Local WebCLAP checks overlap while missing-plugin dialogs remain sequential. Cover loading overlaps dependency checks, and migration visitors are reused while preserving repair order.

## Acceptance

- Save, autosave, Save As and reopen a project with and without a cover. Record the encode and storage durations from ProjectSave.
- Open a locally sourced project with an unavailable factory catalog. Then open a factory-sourced project and verify the existing unavailable-catalog warning and missing-asset behavior.
- Open a project using legacy audio, local WebCLAP plugins, and a cover. Compare ProjectLoad checkpoints and confirm the same assets and repair results.
- Exercise quota failure on a first save and an overwrite. Check cleanup of a partial first save, attachment of the correct cover, and the dirty state after edits during an in-flight save.
- Run the codec, worker and project storage regressions. Time the same representative project before and after in the same browser.
