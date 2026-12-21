#!/bin/sh
set -eu
mkdir -p /work/src /work/cargo-registry
rsync -a --exclude=/crates/target/ --exclude=.turbo/ --exclude=.vite/ /source/ /work/src/
cd /work/src
if [ "$#" -eq 0 ]; then
    set -- node_modules/.bin/vitest run packages/app/studio/src/script/OfflineStudio.test.ts
fi
exec "$@"
