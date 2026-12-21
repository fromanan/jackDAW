# Jackdaw startup with a prepared release

Repeated reloads of localhost with an active service worker could enter the
development server during offline cache population. In a fresh browser the
first Studio page used the bundle, then a reload fetched over 1,300 resources
and took 10 seconds to show the workspace.

Index the builder's release before the server listens. Route localhost page
requests to that release even when a worker forwards them without navigation
headers. Keep the numeric automation origin and explicit dev query on Vite.
Skip speculative development transforms on prepared servers. Allow browser
reuse of assets under each unique release ID while keeping HTML and the
manifest uncached by the HTTP cache.

Run both OfflineStudio test files and the Studio type check in disposable
tests after sync. On the live localhost URL, use a fresh browser profile,
wait for the New Project button and removal of the preloader, then reload
after the worker activates. Check the module URL on every load and reject
development fallback, failed requests or missing cross-origin isolation.
Leave the page open while sampling the CPU counters of the runtime, builder
and disposable tests. Report the overlap separately from navigation and
release handoff. Verify the browser and disposable test container exit.
