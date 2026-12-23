# Audit profile: OpenDaw (Jackdaw)

The `audit` skill reads this file at intake. It holds the facts about this repository that the shared audit definitions cannot know.

- Repository: `C:\Users\fromanan\Dev\Source\Media\OpenDaw` (Git). It is a fork: `origin` is the Jackdaw fork, `upstream` is openDAW.
- Integration branch: `develop`. Work and commit directly on `develop` in the existing checkout. No task branches or linked worktrees unless the user asks for one. `main` is merged only by the user.

## Reports

- Report folder: `.ai/audits/` (tracked; only `.ai/outputs/` is ignored).
- File name: `<subject>-audit-YYYY-MM-DD.md`, with the ledger beside it as `<report-name>.ledger.tsv`.
- Do not add reports to the top-level `audits/` folder. It comes from upstream, and files added there travel into any upstream merge or pull request.
- `plans/` is for design, plan and acceptance-test documents, not audit reports.
- Packaging or allowlist step for new report files: none.
- Changelog entry: none. `UPDATE.md` is upstream's deploy checklist, not a changelog.

## Verification targets

| Proof layer | Disposable target | Notes |
|---|---|---|
| Runtime | `docker compose -f .docker/jackdaw/compose.yaml run --rm -T tests <command>` | Run after the builder has synced. The test service copies the tree into its own disposable filesystem. |
| Rendered | none: verification stops at fixtures | The live `jackdaw` service on port 8082 is the user's running Studio. |
| Live service | none: verification stops at fixtures | A separate Compose project (`-p <name>`) on a free loopback port exists for packaging only. |

Checks for touched packages:

- `npx tsc --noEmit -p packages/<path>`
- `npx turbo run test --filter=@opendaw/<package>`
- After a change in `crates/`: `npx turbo run test:rust --filter=@opendaw/studio-core-wasm`. Slow render and fuzz tests: `npm run test:slow -w @opendaw/studio-core-wasm`.
- After a box schema change in `packages/studio/forge-boxes`: `npm run build`, then commit the regenerated boxes and `crates/studio-boxes/src/registry.rs`.

## Standing exclusions

- Excluded from sweeps: `node_modules`, `dist`, `.turbo`, `.ai/outputs/` (local, regenerable, holds chunk receipts).
- Generated sources are not audited as authored code: `packages/studio/boxes/src/**`, `packages/lib/box-forge/test/gen/**`.
- Keep credentials, private product source, customer data and privileged legal advice out of `.ai`.

## Priorities

- Past requests put real-time audio, WASM memory, DSP scheduling and playback stability first.
- A full audit covers the whole codebase from one coverage map and one ledger. It does not narrow to one metric.
- Fix every sibling call site with the same problem in one pass. Existing behaviour stays identical.

## Shared resources

- The single `develop` checkout and its Git index are shared by many concurrent sessions. Stage only your own files by exact path. Preserve other agents' edits.
- The live `jackdaw` service. Keep builds and automated tests out of it. Queue builds with `docker compose -f .docker/jackdaw/compose.yaml exec -T builder rebuild`.
- Port 8082 is shared by `run-server.bat` and the container.

## Handoffs

- Tests: the session that makes the fix runs the checks above.
- Release verification: `.ai/workflows/verify-agpl-release.md`. Record results in `.ai/tasks/jackdaw-agpl.md`.
- Upstream pull requests target `next-release`, small and focused, with the process documented in `plans/`.

## Evidence delivery

- Local, regenerable review artifacts: `.ai/outputs/` (ignored).
- Benchmarks: give before and after tables, and state single-run or loaded-machine limits.
