# Jackdaw offline startup

On localhost the recovery worker opens a complete cached production build immediately for / and /create. Use /?dev=1 for live Vite modules. The automation origin stays on the development client. The first visit in each browser profile needs a working server until the console reports “Jackdaw ready offline”.

The Vite plugin starts building when the Docker release begins listening. It serves the prepared bundle directly on a first visit once ready. Each snapshot has its own URL prefix. The browser checks after loading, on reconnection and once a minute. A Web Lock deduplicates simultaneous checks. Cache.addAll must finish before the new entry point becomes preferred. No running tab is reloaded. The worker preserves isolation headers for audio and ignores Vite’s Origin variation only for versioned static files. Older versions remain available while another tab might still use them.

## Acceptance

1. Open localhost on the Studio port in a fresh profile. Check the ready message and confirm the cache contains the engine, audio worklets, fonts, scripts and styles.
2. Disable networking and navigate to / and /create. Confirm cross-origin isolation, create a project, dismiss the tour and play until the bar counter advances.
3. Interrupt a subsequent snapshot download and confirm the earlier version still opens offline. Finish another update during playback. Confirm the document stays loaded, the bar counter advances and the old editor chunk remains accessible. Check the next tab uses the new build and /?dev=1 still loads development modules.
4. Fail a development module after the HTML loads. Confirm the browser opens the cached client once and clears the recovery query without discarding other parameters.

Remote libraries, collaboration and server-backed saves require a connection. Clearing site storage removes the offline copy.
