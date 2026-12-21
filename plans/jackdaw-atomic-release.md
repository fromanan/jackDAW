# Jackdaw release transitions

An uncached tab can receive one release's HTML and request its lazy editor or playback worker after Docker switches slots. Index the prior slot's built files alongside the active bundle. Serve only exact indexed URLs and reserve the unversioned manifest and navigation for the active release.

When an update races first load, cache the tab's own manifest and files before installing the candidate. Serialize installs across tabs. Publish only after the batch succeeds and defer pruning while the two navigation pointers disagree or another window is present. The previous server slot bridges one handoff. Longer retention depends on successful browser storage.

Test an interrupted candidate and retry, a mixed pointer state, and concurrent tabs. During a Docker rebuild measure dashboard and project restore, hold a first-load dashboard across promotion, then load the editor and exercise transport. Check that a later navigation uses the replacement and the old tab stays usable offline.
