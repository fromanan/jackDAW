# Jackdaw dependency cache

The Linux build tree has no Git checkout. Sync the root ignore rules so Turbo excludes generated output and its own logs when hashing packages. Keep the existing dependency graph and rebuild checks.

In the container, run `node_modules/.bin/turbo run build --filter=@opendaw/app-studio^... --dry=json` from /work/src. Check that package inputs omit dist, node_modules, .turbo and TypeScript build state. Confirm that source files and Rust inputs remain. After a successful build, repeat without edits and check for cache hits and a responding Studio on port 8082.
