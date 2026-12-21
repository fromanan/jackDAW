# Jackdaw AGPL implementation plan

Status is proposed. This plan covers browser, offline, native and hosted distribution. It does not certify the current build or grant permission to distribute proprietary code. Track progress in the [work list](../.ai/tasks/jackdaw-agpl.md) and record decisions in the [boundary review](../.ai/decisions/commercial-boundary.md).

## Outcome and constraints

Anyone entitled to Jackdaw source can obtain the exact covered version, modify it, rebuild it and run a useful local DAW without our private repositories. A customer can separately purchase a plugin or use a hosted service. Removing either leaves projects recoverable. If the actual integration creates one covered work, release the combined work under compatible terms, obtain sufficient additional rights, or omit that integration.

Use the repository [license](../LICENSE) and [AGPL text](https://choosealicense.com/licenses/agpl-3.0/) as the baseline. Review sections 0–1 for scope and corresponding source, 4–6 for conveying copies, 7 and 10 for additional terms and downstream rights, and 13 for remote interaction. Have counsel assess actual products and delivery channels. Separate repositories, WASM, processes, HTTP and standard interfaces are evidence about independence. None automatically settles coverage.

### Proposed ownership

| Ship with covered source | Evaluate independently before proprietary release |
| --- | --- |
| Studio, worklets, workers, engine, modified stock devices, schema generators and build scripts | Independently authored DSP, plugin UI and plugin packaging |
| WebCLAP ABI bridge, host UI, missing-device handling and provider client | Separate plugin catalog, entitlement records and delivery service |
| Jackdaw native audio helper linked to the engine | Independently implemented billing, storage and processing services |
| Client protocol definitions and usable local configuration | Service infrastructure, production credentials and private customer data remain outside the source archive |

Never put secrets in a build input that users need to rebuild. Supply public defaults or a local substitute. Preserve the licenses of third-party components.

## 1. Establish provenance before moving code

**Owner — release engineering with product counsel.** Start here. Source delivery and standalone prototypes can proceed while particular rights are under review.

1. Pin the release revision and inventory browser bundles, lazy imports, cached snapshots, native executables, server deployments, plugin archives and assets. Record source path, author or supplier, license evidence, modifications, dependency edges, delivery channel and required notices per component. Reconcile npm and Cargo lockfiles against actual packaged artifacts.
2. Trace [native audio](../crates/native-audio/Cargo.toml) to the engine and include its linked code, build inputs and packaging instructions. Review optional driver SDK terms separately. Inventory ported Compressor and Matchering code, samples, fonts, artwork and upstream catalog assets. Check the [README](../README.md) exclusions before relying on any alternative license.
3. Review [agent-relay](../packages/server/agent-relay/package.json), [yjs-server](../packages/server/yjs-server/package.json) and local additions file by file. Identify upstream copies, contributor grants and imports. The relay's private package flag says nothing about rights. Verify the scope of the Yjs package's ISC declaration. Preserve attribution. Leave uncertain code in place pending review.
4. Produce a reviewed component list and dependency diagram. Distinguish code conveyed to users from code run solely on a server. Assess modified network-facing AGPL services independently under section 13. Record third-party notice and source obligations for each delivery method.

**Exit test.** Every shipped file and network-loaded executable maps to a reviewed component. Exclude unresolved commercial components from the candidate. Block the affected distribution if a required component remains unresolved.

## 2. Deliver matching source for every covered build

**Owner — build and Studio maintainers.** Implement before external testing, including trials.

1. Generate a release manifest from a clean revision. Bind build ID, commit, platform, enabled features, artifact digests, source digest and immutable source URL. Reject unrecorded local changes. Retain the manifest with each [Jackdaw deployment](../.docker/jackdaw/README.md) and offline snapshot.
2. Assemble corresponding source in the preferred form for modification. Include modified TypeScript and Rust, ABI definitions, schemas, generators, lockfiles, toolchain versions, build and installation scripts, patches, notices and instructions. Include required non-system dependencies or their corresponding source as applicable. Review installation information under section 6 for any qualifying User Product. Test extraction without Git history or private registry credentials.
3. Publish and verify the archive before enabling its executable build. For downloads use equivalent source access alongside the object code under section 6(d). Address browser-delivered JS and WASM too. Review other delivery methods separately before use. A link to upstream or a moving branch cannot identify our changes.
4. Add a prominent **Source & licenses** action in the editor as well as the [dashboard](../packages/app/studio/src/ui/dashboard/Links.tsx). Keep applicable legal notices, warranty information, license text, copyright attribution, modification notices and relevant dates. Include native installer and About links. An offline build should show its version, local notices and a copyable matching URL.
5. Offer all users interacting remotely with the modified program no-charge access to its corresponding source. Cover guests, trials, collaborators and direct editor links. Prefer public versioned archives for simplicity. If authenticated, ensure nobody entitled to source must upgrade, renew or accept restrictive terms. Retain old archives while their builds remain accessible and for any longer applicable obligations.
6. Separate service and plugin purchase terms from AGPL rights. Do not impose an NDA, redistribution ban or license check on the covered code. Review branding independently. Keep the source offer usable when billing or the marketplace is down.

**Exit test.** Download the offered source for current and previous versions, including a cached build after upgrade. Rebuild in a clean environment, run local editing and rendering, and compare build metadata. Investigate unexplained differences. A missing archive prevents promotion.

## 3. Separate service implementation from the client

**Owner — platform team.** Start with a local fixture after the inventory. Keep the existing local workflow usable throughout.

1. Trace the Studio API clients starting at [OpenWclapAPI](../packages/app/studio/src/opendaw-api/OpenWclapAPI.ts). Document upstream URLs, collaboration endpoints, authentication assumptions and offline fallbacks. Keep upstream community content distinct from the paid catalog. Verify hosting and redistribution permissions.
2. Keep [AgentLibraryServer](../packages/app/studio/dev/AgentLibraryServer.ts) and its imported Studio protocol with the covered development tooling. Avoid transplanting this middleware into a private service. Define a small, documented provider interface with configurable endpoints and an offline implementation.
3. Implement new accounts, billing, entitlements, object storage and optional processing independently. Exchange versioned requests such as catalog queries, asset IDs, media files and job results. Avoid importing Studio internals, sharing engine memory or requiring a private implementation of a core editing operation. Review any tightly coupled graph synchronization or remote execution separately.
4. Supply a public mock provider with synthetic catalog, authorized download, denial, timeout and incompatible-version responses. Keep the private service separately buildable. Check both dependency graphs for copied AGPL code, generated clients, linked libraries and private workspace imports.
5. Authorize every commercial asset request on the server. Return short-lived download access after entitlement checks. Keep provider credentials and payment secrets server-side. Persist stable references only. Define explicit offline license behavior for purchased and subscription products before rollout.

**Exit test.** With all commercial endpoints blocked, create, save, reopen and render a stock project. Replace the production provider with the fixture without rebuilding the engine. Verify access denial for a different account even when a modified client requests the asset directly.

## 4. Qualify one independent plugin first

**Owner — audio team and counsel.** Use a synthetic test plugin until the rights review is complete.

1. Build an original effect in an independent project using appropriately licensed CLAP/WebCLAP tooling. Maintain its own DSP, UI, tests, presets and build pipeline. Check SDK and transitive licenses. Avoid copying stock device implementations, adapters, box schemas or host headers without an independent grant.
2. Keep [the bridge](../packages/studio/core-wasm/src/wclap/wclap-bridge.ts), [CLAP ABI](../packages/studio/core-wasm/src/wclap/clap-abi.ts) and [plugin frame](../packages/app/studio/src/service/WclapFrame.tsx) in Jackdaw. Document actual imports, callbacks, memory access, state serialization and control flow. Document any host-specific extensions and why they exist.
3. Exercise the same product in Jackdaw and another compatible host or independent harness. Test parameter automation, state round-trip, offline bounce, unload and a missing binary. Build Jackdaw without the plugin and the plugin without the Jackdaw tree.
4. Give counsel the interface trace, provenance and proposed delivery terms. Review separate downloads and any future bundling independently. If the assessment is uncertain, seek a written exception covering the relevant rights holders and versions, offer compatible source, or leave the product out. Reassess on changes to integration.

**Exit test.** Two independent builds pass, host functionality survives removal and a documented decision covers the intended distribution. Cross-host operation alone cannot authorize release.

## 5. Stop unintended binary transfers without losing projects

**Owner — project, cloud and collaboration maintainers.** This protects publisher distribution rights. It is separate from delivering AGPL source.

Introduce a single transfer decision for each plugin version and destination. Use trusted catalog metadata or an explicit reviewed grant tied to the content digest. Never trust a project-supplied permission flag. For unknown rights default to references with a visible warning. Retain existing portability for verified redistributable plugins.

| Route | Implementation change | Regression check |
| --- | --- | --- |
| [ProjectBundle](../packages/studio/core/src/project/ProjectBundle.ts) | Filter before reading archives. Preserve references on export and validate legacy imports before installing. | Inspect the ZIP and reopen it on a second account. |
| [CloudBackupWclaps](../packages/studio/core/src/cloud/CloudBackupWclaps.ts) | Apply grants to upload, restore, catalogs and old remote entries. Keep personal backup rights distinct from sharing. | A denied upload never becomes a deletion or a repeated sync attempt. |
| [Live Rooms](../packages/app/studio/src/service/StudioLiveRoomConnect.ts) | Check both advertisement and byte-serving callbacks plus downstream peer handlers. | Direct requests by ID cannot retrieve restricted bytes from the stock client. |
| [Local storage](../packages/studio/core/src/wclap/WclapStorage.ts) | Separate installation from transfer permission. Audit cached responses, updates, project conversion and alternative export paths. | Renaming or reimporting an archive cannot grant redistribution rights. |

Store provider, stable plugin ID, exact version, digest, format, parameter mapping and portable state. Exclude account tokens, temporary URLs and embedded commercial assets from state. Add versioned optional fields through the existing migration mechanism. Preserve old fields and unknown state. Never silently replace an unavailable version.

On open, resolve an exact local installation first, then request an authorized download when allowed. Verify the package against the expected identity before installation. On denial, offline failure or version mismatch, preserve routing, automation and opaque state in a missing-device placeholder. Warn before rendering affected tracks and allow use of an existing frozen render when permitted. Reconnect on installation without resetting edits.

**Migration test.** Exercise a legacy bundle, mixed free and paid project, expired account, missing catalog, corrupt archive, stale backup and unauthorized collaborator. Compare bytes, state and automation before and after saving twice. Do not erase existing user archives. Report historical copies for separate remediation. Client policy cannot prevent recipients from extracting delivered bytes.

## 6. Rollout and acceptance

1. Land inventory and source packaging first. Add source UI and confirm old-build access. Introduce provider interfaces with current behavior preserved. Run the new transfer policy in comparison mode with synthetic fixtures before enforcement.
2. Extend existing ProjectBundle, CloudBackupWclaps and bridge tests. Add end-to-end tests for a licensed owner and an unlicensed collaborator. Inspect actual network payloads, ZIP entries, caches and cloud objects. Verify no commercial bytes or credentials appear in the covered source archive.
3. Type-check and run package tests as specified in [AGENTS.md](../AGENTS.md). Run Rust tests for crate changes. Regenerate and review both registries for schema changes. Exercise browser, offline and native paths separately.
4. Pilot with an independently reviewed plugin and a test tenant. Follow the [release workflow](../.ai/workflows/verify-agpl-release.md). Record revision, evidence, open risks and reviewer for each channel. Repeat on every release and when a dependency or license changes.
5. On failure disable affected commercial delivery, preserve projects and source access, and restore the last verified build and manifest together. Never roll back to an exporter that automatically embeds restricted archives. If no safe exporter exists, retain local saves and suspend that sharing route.

**Definition of done.** All covered builds have verified matching source and notices. A clean build works without private access. Each proprietary product has a documented rights assessment. Permitted plugins remain portable. Restricted plugins preserve musical state without automatic binary redistribution. No customer agreement limits downstream AGPL rights.
