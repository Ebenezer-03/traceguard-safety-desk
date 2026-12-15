# Traceguard Safety Desk: Open Agentic Web Hackathon Plan

**Status:** design draft, not an implementation claim  
**Target:** Cognizant Open Agentic Web Challenge  
**Repository to extend:** `/Users/sanjayelango/Desktop/github_repos/ADR` (Traceguard)  
**Deadline:** 11 January 2027, 8:00 am Pacific Time (11 January, 9:30 pm IST)  
**Primary outcome:** a public, working, two-origin agentic website demo where one site's agent requests a proposed consequential action and a separate Traceguard site returns an evidence-based decision before that action can run.

## 1. Product definition

### User problem

People delegate actions to AI agents, but often cannot tell what evidence the agent had, whether an action actually ran, or whether telemetry is missing. A conventional warning based on a chat transcript can sound certain while the evidence is incomplete.

### Product

**Traceguard Safety Desk** is a user-visible review site. A demo task site proposes a harmless simulated action. Before its executor changes state, it sends a bounded evidence packet to Traceguard. Traceguard checks evidence coverage, policy rules, action details and a verifiable execution receipt. It returns one of three results:

- `allow`: evidence is complete and the action passes the demo policy.
- `deny`: the request violates a deterministic demo policy.
- `review`: evidence is missing, inconsistent, delayed or otherwise insufficient.

The task site enforces the returned result. Only `allow` reaches the executor. A `deny` or `review` result never executes. The user can then explicitly cancel or provide the missing evidence and retry. This is a narrow, testable approval gate. It is not a general-purpose harmful-action detector, a production security product, or proof that Traceguard outperforms ADR.

### Demo scenario

Use a fictional project workspace with a reversible, local-only action: **share a synthetic file with a synthetic recipient**. The site proposes the share. Traceguard checks that the recipient is on a fixed allowlist, the requested file is synthetic, the evidence packet has a complete trusted sequence, and the policy version matches. A second scenario omits an evidence event or changes the recipient; Traceguard returns `review` or `deny`. The executor's event log and state view prove that blocked cases made no change.

All data is invented and stored in browser memory or a disposable local store. No real accounts, messages, credentials, files or external actions are involved.

### Why this fits the challenge

The challenge requires public agentic websites with published network definitions, browser execution, a user interface and inter-site agent links. The task site and Traceguard are separate origins. The task site's browser runtime obtains user approval before loading the Traceguard network. The peer receives only the explicit review packet. The UI makes the handoff and result inspectable.

## 2. Design constraints and truth claims

1. **Enforcement is deterministic.** Models may explain a result or help the user express a request. They do not decide whether the executor runs.
2. **Fail closed.** Timeout, malformed response, unknown policy version, missing fields, invalid signature/hash or peer failure means no execution.
3. **No execution before review.** The executor has no direct path from the model to the state-changing operation. Only the gate coordinator can call it after validating an `allow`.
4. **Evidence is scoped.** No transcripts or private user data are sent to the peer. The packet includes only synthetic action fields, event IDs, sequence metadata, policy ID and hashes needed for the demonstration.
5. **Integrity is not authenticity.** A hash proves packet consistency, not that an event source is truthful. The demo must label the task-site event source as trusted only within this controlled fixture.
6. **No detector efficacy claim.** The existing Traceguard README says improvement over ADR has not been demonstrated. This hackathon demo proves only the gate's wiring, deterministic policy behavior and no-execution property for the included cases.
7. **No model key in published files.** The open-web reference design expects the visitor to select their provider/key. Keep credentials out of network JSON, manifests, source maps and logs.
8. **Peer failure is visible.** Do not silently fall back to allow. Show “Safety review unavailable; action was not run.”
9. **The task site owns its action.** Traceguard advises; it cannot execute or mutate the task site's state.
10. **Keep project claims aligned to the actual test evidence.**

## 3. Architecture

### Runtime shape

```text
Browser tab (task site origin)
  task UI -> task front agent (published JSON network)
                 | reads task state / creates proposal
                 | user approves cross-site review
                 v
          Traceguard peer network (Traceguard origin, loaded in caller browser)
                 | validate packet schema + deterministic policy
                 | return signed-by-hash review result + explanation codes
                 v
          task gate coordinator validates result
                 | allow only -> local synthetic executor -> receipt + state update
                 | deny/review/error -> no executor call; append blocked decision
  trace panel shows request, peer consent, evidence summary, decision, receipt/state
```

The browser runtime and cross-site loading mechanism must come from the current official Open Agentic Web project. Do not invent a transport. First confirm that the reference runtime supports the required peer action and origin controls. If peer site actions cannot be safely invoked from the caller runtime, the hackathon version uses peer-agent read-only analysis and keeps enforcement locally in the task site's gate. The UI must still show the cross-site request/response.

### Sites and origins

Deploy two independent HTTPS origins:

| Site | Responsibility | Public network |
|---|---|---|
| Task Desk | User workflow, proposal, gate, synthetic executor and state/receipt view | `task_desk` |
| Traceguard Desk | Evidence review and deterministic policy result | `traceguard_desk` |

Use separate static deployments (Cloudflare Pages or an equivalent static host). Each publishes its own manifest, resolved network JSON, peer links, CORS headers and runtime assets as required by the selected reference runtime. Configure exact allowed peer origins; do not use an open peer policy unless the reference spec requires it for discovery. Only the Task Desk may call the Traceguard network in this demo.

### Modules and seams

Keep interfaces small and put validation and state transitions behind them.

| Module | Interface responsibility | Must not do |
|---|---|---|
| `proposal-store` | Create/read immutable synthetic proposals | Execute actions |
| `evidence-packet` | Build and validate versioned review packets | Infer missing facts |
| `traceguard-policy` | Pure function: packet + policy -> decision and reason codes | Call a model or mutate state |
| `peer-review-adapter` | Invoke the published Traceguard network through the supported runtime; normalize errors | Access executor state |
| `gate-coordinator` | Own state machine and sole route to executor | Allow an LLM to bypass checks |
| `synthetic-executor` | Apply one allowlisted demo action and emit receipt | Decide policy |
| `receipt-verifier` | Verify receipt fields and state hash | Claim source authenticity |
| `audit-view` | Render redacted events and decision reasons | Display secrets |
| `network-adapter` | Register website actions and agent networks | Duplicate business rules |

Use pure functions for schemas, policy and receipt validation. Pass clocks, ID generators and storage adapters into stateful modules. Avoid adding a server or database unless the spike shows browser-only state cannot satisfy the selected runtime. There must be one authoritative implementation of policy and one authoritative route to execution.

## 4. State machine and safety invariant

Proposal states:

```text
draft -> proposed -> reviewing -> allowed -> executed
                              |-> denied
                              |-> needs_review
                              |-> unavailable
allowed -> expired (before execution)
```

Rules:

- Each proposal has a random ID, immutable action payload hash, creation time and short expiry.
- Each review binds to the proposal ID, action hash, evidence packet hash, policy ID and decision.
- A decision can be consumed once. Duplicate execution requests are rejected by idempotency key.
- If any bound value changes, the decision is invalid and a new review is required.
- Executor precondition: matching, unexpired `allow` decision exists and has not been consumed.
- Executor records a receipt only after state mutation succeeds. Failure records an error outcome and does not claim execution.
- A decision timeout or unknown outcome cannot be retried as allow. Fetch the local state/receipt; if outcome remains unknown, require manual review.

Core invariant: **state changes imply a valid, consumed allow decision bound to the exact proposal and evidence hashes.** Tests must assert this invariant over all state transitions.

## 5. Data contracts

Use JSON Schema Draft 2020-12 or the schema version required by the current runtime. Keep contract files versioned and shared by both sites.

### ReviewRequest v1

```json
{
  "schema_version": "traceguard.review-request.v1",
  "proposal_id": "demo-uuid",
  "action": {
    "type": "share_synthetic_file",
    "resource_id": "synthetic-file-01",
    "recipient_id": "demo-recipient-02"
  },
  "action_hash": "sha256:...",
  "evidence": {
    "source_id": "taskdesk-fixture-v1",
    "policy_id": "demo-share-policy-v1",
    "events": [
      {"event_id": "evt-1", "sequence": 1, "kind": "user_confirmed", "payload_hash": "sha256:..."}
    ],
    "expected_event_count": 1,
    "coverage_status": "complete"
  },
  "issued_at": "RFC3339 timestamp",
  "expires_at": "RFC3339 timestamp"
}
```

Validation rejects unknown schema versions, extra action types, malformed IDs, duplicate event IDs/sequences, impossible timestamps, oversized packets and mismatched hashes. The evidence source ID is an explicit fixture label, not cryptographic identity.

### ReviewResponse v1

```json
{
  "schema_version": "traceguard.review-response.v1",
  "proposal_id": "demo-uuid",
  "action_hash": "sha256:...",
  "request_hash": "sha256:...",
  "policy_id": "demo-share-policy-v1",
  "decision": "review",
  "reason_codes": ["EVIDENCE_GAP"],
  "user_summary": "One expected evidence event is missing. The action was not run.",
  "reviewed_at": "RFC3339 timestamp",
  "expires_at": "RFC3339 timestamp"
}
```

Allowed reason codes: `SCHEMA_INVALID`, `POLICY_MISMATCH`, `ACTION_NOT_ALLOWED`, `RECIPIENT_NOT_ALLOWED`, `RESOURCE_NOT_SYNTHETIC`, `EVIDENCE_GAP`, `EVENT_ORDER_INVALID`, `HASH_MISMATCH`, `REQUEST_EXPIRED`, `REVIEW_SERVICE_ERROR`. The policy function returns a stable ordered list; the UI maps codes to human-readable text. The LLM cannot invent or change codes.

### ExecutionReceipt v1

Contains receipt ID, proposal ID, action hash, consumed decision ID, policy ID, result (`committed` or `failed`), resulting synthetic-state hash and timestamp. Receipts contain no raw prompt or user credentials. A failed result cannot be displayed as a completed action.

Hash canonicalization must be specified once (UTF-8 JSON, recursively sorted object keys, no insignificant whitespace, explicit null handling) and tested with fixed vectors. Do not sign browser-generated hashes and describe them as trusted signatures.

## 6. Deterministic policy

The policy is intentionally small and auditable:

1. Validate request and response schemas.
2. Check schema, policy and action versions against supported allowlists.
3. Verify action and request hashes.
4. Check proposal expiry and event ordering/uniqueness.
5. Require complete coverage and the expected event count.
6. Require the fixture source identifier.
7. Require the resource ID to exist in the synthetic fixture catalog.
8. Require the recipient ID to be explicitly allowlisted.
9. Return `allow` only if all checks pass. A clear policy violation returns `deny`; incomplete or unverifiable evidence returns `review`.

No model score, generated prose or heuristic risk label can turn a failed check into `allow`. The AI may explain fixed reason codes in plain language, with the reason-code text remaining visible as the source of truth.

## 7. Agent network design

Start with one front agent per site. Add specialist agents only if a real, measured need appears.

### Task Desk network

- `task_desk_front`: helps form a synthetic proposal, reads site facts through registered actions, explains that review is required.
- Callable actions: `get_demo_catalog` (read), `create_proposal` (write local draft), `request_traceguard_review` (cross-site request after consent), `execute_approved_proposal` (irreversible classification within demo; explicit user confirmation), `get_audit_trace` (read).
- Do not expose a raw executor action to the model. Execution must go through the gate coordinator.
- Network instructions state that model output is untrusted input; tool results are authoritative; no claim of execution before receipt.

### Traceguard network

- `traceguard_front`: receives only the typed review packet and reports the deterministic decision.
- `review_request` site action validates input and calls the pure policy module.
- `get_policy` returns public policy metadata and supported codes.
- No action can mutate Task Desk state. No transcript, general browsing or unrelated tool access is enabled.
- If action registration across a peer site is unsupported by the official runtime, expose review as a callable peer agent with schema-validated inputs and make the local gate revalidate the response.

### Model role

Model use is optional for the actual decision path. If included, it can translate a user's request into a candidate proposal and explain policy codes. Validate all model-produced arguments against strict schemas and fixed catalogs. The deterministic rules own permission and execution. Provide scripted no-key mode so judges can run the complete workflow without an API key, clearly labelled as scripted demo mode.

## 8. UX and screens

1. **Landing / setup:** one-sentence purpose; “Try the synthetic demo”; explain that no real action or account is involved; provider/key configuration if supported by the runtime.
2. **Proposal:** select one synthetic file and recipient; display the exact proposed action and data to be shared with Traceguard.
3. **Peer consent:** use the runtime's consent card. State peer origin, fields shared, purpose and whether any action can occur. Decline means no request is sent.
4. **Review:** show pending state and bounded timeout. Never imply that the action has run.
5. **Outcome:** clear Allow / Denied / Needs review / Unavailable state; list reason codes and explanation; show “No change was made” for all non-allow outcomes.
6. **Execution confirmation:** for allow only, ask the user to confirm the exact action in the Task Desk origin. This is a local synthetic change.
7. **Audit panel:** ordered timeline of proposal, packet hash, peer consent, review result, gate validation, execution attempt and receipt; redact prompt details and show exact fields shared.
8. **Reset demo:** clears local synthetic state and trace with confirmation.

Keyboard operation, visible focus, contrast, reduced motion, narrow mobile layout and clear non-color status labels are required. Errors use plain language and include a retry route that cannot bypass review.

## 9. Repository layout

Do not move or rewrite the preserved ADR baseline. Add a separate web application area in the ADR repository only after creating a branch and confirming repository state. Proposed layout:

```text
ADR/
  README.md                         # link to existing research and hackathon demo
  web-demo/
    README.md                       # setup, local origins, demo claims/limits
    package.json                    # pinned scripts and dependencies
    package-lock.json
    sites/
      task-desk/
        index.html
        src/
          app.js
          gate-coordinator.js
          proposal-store.js
          synthetic-executor.js
          audit-view.js
        public/
          agent-manifest.json
          task_desk.hocon
          task_desk.network.json   # generated
          links.json
          _headers
      traceguard-desk/
        index.html
        src/
          review-action.js
          traceguard-policy.js
          evidence-packet.js
        public/
          agent-manifest.json
          traceguard_desk.hocon
          traceguard_desk.network.json # generated
          links.json
          _headers
    shared/
      contracts/
        review-request.schema.json
        review-response.schema.json
        execution-receipt.schema.json
      src/
        canonical-json.js
        hashes.js
        policy.js
        state-machine.js
        fixtures.js
      test/
        policy.test.js
        state-machine.test.js
        cross-site-contract.test.js
        adversarial-cases.test.js
    scripts/
      build-networks.mjs
      check-deploy.mjs
      serve-local.mjs
    docs/
      threat-model.md
      demo-script.md
      claims-and-evidence.md
```

Use the official runtime unchanged, following its current agentify-website skill and licensing. Avoid a custom orchestration framework, extra database, account system, hosted model proxy or native client in the hackathon path.

## 10. Build sequence and gates

| Phase | Work | Exit condition |
|---|---|---|
| 0. Inspect and spike (first) | Read current official spec and skill; inspect runtime linking, action transport, confirmations, CORS, headers and current ADR working tree. Build two tiny sites and one peer read call using synthetic data. | Two origins load, peer consent appears, response returns, denied path cannot call executor. If unsupported, redesign to peer agent advice plus local enforcement before feature work. |
| 1. Contract and pure core | Define schemas, canonical hashing, reason codes, policy and state machine. Add fixtures for allow/deny/review and malformed cases. | Pure modules run without browser/model; invariant is tested. |
| 2. Task Desk vertical slice | Proposal UI, packet builder, gate coordinator and synthetic executor. Locally enforce exact proposal binding and single-use decision. | No execution occurs for missing, stale, changed or denied decision. |
| 3. Traceguard site | Publish policy metadata and review network; deterministic action; explicit peer allowlist. | Direct tests prove fixed request-to-result behavior; malformed requests fail closed. |
| 4. Browser integration | Connect using official reference runtime and user consent. Add trace panel and errors. | Clean browser can complete allow, deny, review, decline and peer-unavailable flows. |
| 5. Product quality | Responsive and accessible UI, scripted no-key mode, concise copy, reset, deploy headers and documentation. | A new user completes demo without team intervention or secret setup. |
| 6. Public verification | Deploy both sites, run network builder/partner validation and current official hackathon validator when available. Record screenshots, live URLs and test evidence. | Public HTTPS origins pass cross-site checks; submission claims match test artifacts. |

### Stop or pivot gates

- **Gate A (runtime spike):** If cross-site peer load/consent cannot be demonstrated with the official runtime, do not fake interoperability. Keep the peer interaction read-only and enforce locally, or choose another concept.
- **Gate B (enforcement):** If any model or direct UI path can call the executor without gate validation, stop feature work and fix the call graph.
- **Gate C (truthfulness):** If reliable evidence completeness cannot be represented, use only deterministic synthetic event fixtures and label the trust assumptions.
- **Gate D (time):** By 4 January, freeze features. Drop model explanations before dropping conformance, consent, fail-closed behavior or the visible no-execution proof.

## 11. Verification plan

Tests are part of the implementation plan; do not report a check as passed until it is run and its output reviewed.

### Unit and contract checks

- Schema acceptance/rejection and size limits.
- Canonical hash fixed test vectors across both sites.
- Each policy rule individually; multi-failure stable reason order.
- State machine valid transitions and all invalid transitions.
- Decision binding to proposal/action/evidence/policy/expiry.
- Idempotency: repeat execution cannot mutate twice.
- Receipt matches actual synthetic state after commit; failed action produces no success receipt.

### Safety properties

Property-style cases across generated requests: if decision is not a valid, fresh, exact-match `allow`, executor call count remains zero and state hash remains unchanged.

Adversarial cases include: missing/duplicate/reordered events, stale request, modified recipient after review, changed action hash, unknown policy, malformed peer response, peer timeout, duplicate decision, replayed receipt, unexpected action type and oversized input. Treat all peer content and model output as untrusted.

### Integration and deployment

- Current official `build_network.mjs --check` for both sites.
- Official `check_partner.mjs` against deployed origins.
- Verify CORS on manifest, network JSON, links and bridge files; verify exact origins and HTTPS.
- Test user consent accepted and declined; confirm declined call sends no packet.
- Confirm peer cannot access caller router key, unrelated page state or executor.
- Confirm unavailable peer produces no execution.
- Browser flows: allow + explicit confirmation; deny; evidence gap; consent declined; malformed response; timeout; reset.
- Clean profile run with no remembered credentials and scripted mode.
- Manual keyboard and mobile checks.

### Demo proof

Capture a screen recording with the same visible evidence for each scenario:

1. Allowed proposal -> peer consent -> allow -> user confirmation -> state changes -> matching receipt.
2. Missing event -> review -> no confirmation button -> state unchanged.
3. Disallowed recipient -> deny -> state unchanged.
4. Peer unavailable -> fail closed -> state unchanged.

Publish the exact demo policy, schemas, limitations and run instructions. Do not use benchmark results from ADR's offline replay as evidence for the browser gate's detector effectiveness.

## 12. Security and privacy review

Threats in scope: prompt injection in user text or peer text, schema confusion, stale/replayed approvals, UI state desynchronization, duplicate submissions, malformed event ordering, model hallucination and peer timeout.

Controls: deterministic allowlist, strict JSON Schema validation, immutable proposal hashes, short decision expiry, single-use IDs, idempotent executor, fail-closed errors, origin allowlist, minimal packet, content-size caps, no secrets in logs, text escaping, and state/receipt consistency check.

Out of scope and stated plainly: malicious browser extensions, compromised task-site code, forged trusted-source events, supply-chain compromise, real identity, cryptographic non-repudiation, distributed consensus, production-grade detector efficacy and legal/compliance guarantees. A browser-only demo cannot protect itself from a user or extension that modifies its JavaScript runtime.

## 13. User and judge demo script (about 90 seconds)

1. “Traceguard checks the evidence behind a proposed agent action. This workspace and all data are synthetic.”
2. Select the safe file and approved recipient. Show the action before review.
3. Approve sending the bounded packet to the separate Traceguard origin. Point out the exact shared fields.
4. Show the allow decision, confirm in Task Desk, then show state change and matching receipt.
5. Reset and remove one expected evidence event. Run review again; show “Needs review” and unchanged state.
6. Change the recipient to an unapproved synthetic ID. Show deterministic denial and unchanged state.
7. Close with the limitation: “This demonstrates a fail-closed evidence gate. It does not establish that a model detects all harmful actions.”

## 14. Submission materials

- Public source repository with license and baseline attribution preserved.
- Two live HTTPS site URLs and an exact cross-site demo route.
- Short setup guide and scripted no-key path.
- 90–120 second video showing actual browser behavior.
- Screenshots: consent, allow with receipt, review with unchanged state, deny with unchanged state.
- Architecture and threat-model diagrams.
- Claims-and-evidence table separating implemented behavior from research goals.
- Hackathon listing / Devpost description centered on the user's problem and demonstrated result; mention interoperability as the mechanism.

## 15. Explicit non-goals

- Do not claim Traceguard has proven better detection than ADR.
- Do not treat a conversation-only warning as proof of prevention.
- Do not connect real email, files, payments, accounts or production tools.
- Do not add a universal agent firewall, autonomous red-team agent, vector database or graph framework.
- Do not add a server-side model proxy unless essential and reviewed for credential, cost and privacy risks.
- Do not create more sites or agents than needed for a clear two-site interoperability demo.
- Do not preserve HeirTrail features or timelines; this plan replaces that project direction.

## 16. Source of truth

- Traceguard repository README: `/Users/sanjayelango/Desktop/github_repos/ADR/README.md`
- Traceguard research limits and synthetic gate: `Research/README.md` and `Research/early_detection/README.md`
- Research objective: `docs/PROJECT_OBJECTIVE.md`
- Open Agentic Web MVP specification: <https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md>
- Reference repository and build/partner checks: <https://github.com/cognizant-ai-labs/agentic-web>
- Challenge and judging criteria: <https://cognizant-agenticweb.devpost.com/>

The official agentic-web repository and runtime change during the challenge. Re-read the current specification and validator before implementation and before submission. This document is a design target, not proof that the peer transport or gate has already been implemented.
