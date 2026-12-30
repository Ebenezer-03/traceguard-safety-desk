# Traceguard acceptance record

The original scenario uses two synthetic documents and an allowlist. This release uses the standalone repository requested for the project. It has no external file service, agency roster or real recipients.

## First plan, section by section

| Section | Evidence | Scope and limits |
|---|---|---|
| 1. Product | [Task Desk](https://traceguard-task-eb03.vercel.app/), [Review Desk](https://traceguard-review-eb03.vercel.app/), [five outcomes](live-proof/results.txt) | A decision precedes final confirmation. The receipt is checked after a successful mutation. |
| 2. Constraints | [Consent](live-proof/consent.png), [peer client](../sites/task-desk/src/peer.ts), [public lookup](live-proof/runtime.json) | Explicit consent, bounded fields, exact origin and local revalidation. No credentials used during testing. |
| 3. Architecture | [Sequence diagram](design.md), [runtime read](live-proof/runtime.json), [assets](live-proof/deployment.json) | Official browser action bridge and network discovery. The form sends an exact packet directly through the bridge. |
| 4. State machine | [Transition and invariant tests](../scripts/invariants.test.mjs), [output](live-proof/tests.txt) | Eight proposal states plus UI draft. 144 combinations of file, recipient, coverage, expiry, confirmation and binding. |
| 5. Contracts | [Schemas](../shared/contracts/), [canonicalization and receipt checks](../shared/traceguard.ts) | Draft 2020-12, no extra properties. SHA-256 over the canonical complete packet binds the decision. |
| 6. Policy | [Shared policy](../shared/workflow.ts), [adversarial tests](../scripts/policy.test.mjs) | Same deterministic logic at both ends. Source identity is a synthetic assumption. |
| 7. Agent networks | [Network checks](live-proof/networks.txt), [partner](live-proof/partner.txt), [task](live-proof/task.txt) | Both networks publish read tools. UI write proposals require a human. The live no-key runtime test performs real discovery and a policy read. No paid provider chat was tested. |
| 8. Experience | [Mobile](live-proof/mobile.png), [keyboard](live-proof/keyboard.png), [accessibility results](live-proof/accessibility.json) | Keyboard confirmation and reset, reduced-motion mobile checks and automated scans. Manual-review items in the scan remain outside automated certification. |
| 9. Repository | [Setup](../README.md), [lockfile](../package-lock.json) | React, TypeScript and Vite in a separate web-demo folder. The ADR baseline was outside this repository. |
| 10. Build | [Production networks](live-proof/networks.txt), [release checks](../scripts/release-check.ps1) | Reproducible two-workspace build. Exact application assets checked independently from the production domains. |
| 11. Verification | [Tests](live-proof/tests.txt), [Chrome](live-proof/results.txt), [peer site](live-proof/review-desk.png) | Published partner assets and official builder checks. No separate organizer Stage One result has been issued here. |
| 12. Privacy | [Threat model](design.md), [runtime request list](live-proof/runtime.json) | No Authorization header in the no-key discovery test. No claim about every possible provider configuration. |
| 13. Demo | [Walkthrough](live-proof/walkthrough.mp4), [script](submission.md) | Silent live browser footage edited for duration. Outage is simulated by blocking the bridge only in the test browser. |
| 14. Materials | [Draft, links and narration](submission.md), [screenshots](live-proof/) | Entrant publication on YouTube, Devpost submission and choice of license for original contributions remain owner decisions. The bundled runtime has its own license. |
| 15. Non-goals | [Limitations](design.md) | No detector superiority claim, production enforcement guarantee or real file transfer. |
| 16. Sources | [MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md), [skill](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/SKILL.md), [rules](https://cognizant-agenticweb.devpost.com/rules) | Upstream bridge template, repository builder and partner checker with corrected local runtime imports. |

## Live browser cases

The [browser script](../scripts/check_flow.py) opens isolated sessions on the public domains. It asserts no grant and no receipt before execution. It reads the rendered grant identifiers and independently recomputes the receipt state hash in Python after confirmation.

| Case | Expected result | Evidence |
|---|---|---|
| Approved recipient and full evidence | One confirmed grant, one receipt | [Allow](live-proof/allow.png) |
| External recipient | Denied, no grant | [Deny](live-proof/deny.png) |
| One missing event | Needs review, no grant | [Gap](live-proof/gap.png) |
| Decline | No bridge request | [Decline](live-proof/decline.png) |
| Blocked connection | Unavailable, no grant | [Offline](live-proof/offline.png) |
| Malformed peer response in the test browser | Unavailable, no grant | [Malformed](live-proof/malformed.png) |
| Unanswered review in the test browser | Unavailable, no grant | [Timeout](live-proof/timeout.png) |

The no-key public flow uses runtime consent and the published read action. The separate [runtime test](../scripts/check_network.py) explicitly asks for consent, resolves the peer network, discovers the registered actions and executes get_policy. This is distinct from testing a model's decisions about when to invoke tools.
