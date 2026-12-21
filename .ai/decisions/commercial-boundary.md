# Proposed Jackdaw commercial boundary

Status is proposed. No license exception or proprietary distribution approval is recorded here.

Keep the modified Studio, engines, linked native helper, plugin host and client integrations buildable under AGPL-3.0-or-later. Prefer independently authored, optional WebCLAP products and independently deployed services. A customer should be able to rebuild Jackdaw, use a different provider and share the covered code.

The tradeoff is that modified clients can ignore local entitlement checks. Authorize commercial downloads at the service. Treat delivered binaries as accessible to recipients. Avoid designing the business around concealing client code.

| Decision still needed | Evidence to review | Default while unresolved |
| --- | --- | --- |
| Can a particular plugin ship under proprietary terms? | Authorship, SDK grants, ABI calls, shared state, packaging, other-host tests and counsel's assessment | Omit the binary or use compatible terms |
| Can an existing service be privately licensed? | File history, rights grants, dependencies and actual data flow | Leave existing code in place and keep any covered changes available |
| Can a bundle be copied between users? | Publisher grant for that version and transfer route | Share a reference and state only |

Reopen the assessment when code sharing, linkage, packaging, required services or license terms change. Record the reviewed version, scope, outcome and non-sensitive approval reference here. Follow the [implementation plan](../../plans/jackdaw-agpl.md).
