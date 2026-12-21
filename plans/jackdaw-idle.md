# Jackdaw idle CPU

Limit concurrent Docker build tasks, Cargo jobs and Binaryen workers to two each. Forward the latter settings through Turbo strict mode for both WebAssembly builds. These settings control parallelism without changing the optimization flags.

After a quiet checkout scan, double the interval up to one minute. A longer configured interval stays intact. Changes restore the configured delay so a batch can settle. Check the lightweight local rebuild request every two seconds during the wait. Playback and failure retries keep their own scheduling. Use curl for the health probe to avoid launching a JavaScript runtime every 30 seconds.

Run `node --test .docker/jackdaw/idle.test.mjs` and the Docker release handoff test. Verify that explicit rebuilds interrupt long waits, the live release responds and a failed candidate leaves it available. Measure CPU from container usage deltas over wall time. Include a complete quiet scan and health checks. Identify compilations and offline bundle generation separately.
