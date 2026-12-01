# Deleted project recovery

The local project browser keeps a copy of a deleted project's files in browser storage for seven days. The recovery copy is stored outside the active project list. A failed copy leaves the original in place. Restore uses the original project ID and clears its cloud deletion record on this device.

The project browser shows recoverable projects and their expiry dates. Storage cleanup retains its permanent deletion behavior. The app clears expired copies on startup and checks hourly while running. The project browser and Restore also check expiry directly.

To verify, create and save a project with a cover, delete it from the project browser, and check Recently deleted. Reload the page, restore it, and confirm that it opens with the same content and cover. The storage tests cover successful restoration, expiry at seven days, a failed backup, retry after a failed restore, and permanent deletion from storage cleanup.
