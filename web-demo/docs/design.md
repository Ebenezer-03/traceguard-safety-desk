# Architecture and threat model

```mermaid
sequenceDiagram
  actor Visitor
  participant Task as Task Desk
  participant Runtime as Browser runtime
  participant Peer as Review Desk
  Visitor->>Task: Choose synthetic file and recipient
  Task->>Runtime: Display peer consent
  alt Declined
    Runtime-->>Task: Stop before the bridge loads
  else Accepted
    Task->>Peer: Runtime bridge review_request(packet)
    Peer-->>Task: Decision, reasons, request hash and deadline
    Task->>Task: Check schema, times, bindings and expected result
    alt Exact fresh allow
      Task->>Visitor: Confirm file and recipient
      Visitor->>Task: Confirm share
      Task->>Task: Consume once, update state, verify receipt
    else Missing, denied, invalid or unavailable
      Task->>Task: Preserve prior grants and record outcome
    end
  end
```

```mermaid
flowchart LR
  Model[Untrusted model output] --> UI[Proposals or explanations]
  UI --> Consent[Human consent]
  Consent --> Bridge[Origin-restricted read action]
  Bridge --> Validate[Schema and policy validation]
  Validate --> Gate[Single-use local gate]
  Confirm[Exact human confirmation] --> Gate
  Gate --> Ledger[In-memory synthetic grants]
  Ledger --> Receipt[Receipt checked against state]
```

## Boundaries

- The optional model has no raw executor. The no-key UI uses the runtime consent card and ActionBridgeClient. The network discovery test separately exercises the runtime's published peer lookup and registered policy tool.
- The peer accepts only the configured caller for bridge reads. It has no Task Desk write capability. It receives synthetic IDs, scope, ordered evidence, hashes and time bounds. No document bytes are required. Optional model conversations are subject to the chosen provider's processing.
- Review data is untrusted. Strict versioned schemas reject extra fields. The same pure policy is evaluated on the peer and checked independently on return. The gate ties a snapshot of the proposal to the decision. Approval expires after at most 60 seconds and never outlives the two-minute proposal. A replay cannot execute twice.
- SHA-256 is taken over UTF-8 JSON with recursively sorted keys, original array order, JSON primitive encoding and explicit null. The decision ID is the complete request hash. The receipt state hash is computed over an object with the shared list in insertion order. The Chrome test independently recomputes it from the displayed ledger.
- A user who tampers with browser code, malicious extensions, compromised dependencies and forged fixture events are outside the trust model. Hashes cannot establish a source's identity. Reload discards local state. A failed or expired attempt requires a fresh proposal. The demo has no real accounts, payments, distributed writes or automatic retries.
