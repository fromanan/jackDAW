# Experimental image for the Jackdaw (openDAW Studio) dev server.
# The checkout is bind-mounted read-only and synced into the /work volume;
# this image only carries Node, the Rust/WASM toolchain, rsync and the worker.
FROM node:25-bookworm-slim

ARG BINARYEN_VERSION=120

RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential ca-certificates curl git rsync tzdata \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /opt/binaryen /work \
 && curl -sSfL "https://github.com/WebAssembly/binaryen/releases/download/version_${BINARYEN_VERSION}/binaryen-version_${BINARYEN_VERSION}-x86_64-linux.tar.gz" \
    | tar -xz -C /opt/binaryen --strip-components=1 \
 && chown node:node /work

# Same toolchain as .github/workflows/deploy.yml: stable + nightly (rust-src for
# -Zbuild-std), the wasm32 target on both, and binaryen's wasm-opt.
# Rust stays in the node user's default ~/.rustup and ~/.cargo: turbo's strict env
# mode does not pass RUSTUP_HOME or CARGO_HOME to the package builds.
# The cargo registry links into the volume, so a new container reuses it.
USER node
ENV PATH=/home/node/.cargo/bin:/opt/binaryen/bin:$PATH
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \
    | sh -s -- -y --no-modify-path --profile minimal --default-toolchain stable \
 && rustup target add wasm32-unknown-unknown \
 && rustup toolchain install nightly --profile minimal --component rust-src \
 && rustup target add wasm32-unknown-unknown --toolchain nightly \
 && ln -s /work/cargo-registry /home/node/.cargo/registry

USER root
COPY app/ /app/
RUN command -v ionice
RUN printf '#!/bin/sh\nexec node /app/jackdawctl.mjs rebuild "$@"\n' > /usr/local/bin/rebuild \
 && printf '#!/bin/sh\nexec node /app/jackdawctl.mjs status "$@"\n' > /usr/local/bin/jackdaw-status \
 && chmod 0755 /usr/local/bin/rebuild /usr/local/bin/jackdaw-status

# The npm cache lives in the volume too. maxsockets keeps npm ci from timing out
# through Docker Desktop's network.
ENV npm_config_cache=/work/npm-cache \
    npm_config_update_notifier=false \
    npm_config_fund=false \
    npm_config_audit=false \
    npm_config_maxsockets=4 \
    npm_config_fetch_retries=5 \
    npm_config_fetch_timeout=600000 \
    TURBO_TELEMETRY_DISABLED=1 \
    TURBO_CONCURRENCY=2 \
    BINARYEN_CORES=2 \
    CARGO_BUILD_JOBS=2 \
    TZ=America/New_York \
    JACKDAW_PORT=8082

USER node
WORKDIR /work
RUN mkdir -p /work/src /work/mirror /work/crates
EXPOSE 8082

HEALTHCHECK --interval=30s --timeout=5s --start-period=30m --retries=3 \
  CMD exec curl --disable --noproxy '*' --fail --silent --show-error --max-time 4 --output /dev/null \
      --header "Host: localhost:${JACKDAW_PORT}" "http://127.0.0.1:${JACKDAW_PORT}/"

ENTRYPOINT ["node", "/app/supervisor.mjs"]
