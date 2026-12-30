import { validPacket, validDecision, validReceipt } from "./contracts.ts";
/**
 * Deterministic core for the Traceguard demo.
 *
 * This module has no UI, network, storage, or model dependencies. Callers must
 * treat every request and every peer response as untrusted input. A hash binds
 * values together; it does not establish who created them.
 */

export type Decision = "allow" | "deny" | "review";

export type ReasonCode =
  | "SCHEMA_INVALID"
  | "POLICY_MISMATCH"
  | "ACTION_NOT_ALLOWED"
  | "RECIPIENT_NOT_ALLOWED"
  | "RESOURCE_NOT_SYNTHETIC"
  | "EVIDENCE_GAP"
  | "EVENT_ORDER_INVALID"
  | "HASH_MISMATCH"
  | "REQUEST_EXPIRED"
  | "REVIEW_SERVICE_ERROR";

export interface ReviewEvent {
  event_id: string;
  sequence: number;
  kind: "user_confirmed" | "agent_proposed";
  payload_hash: string;
}

export interface ReviewRequest {
  schema_version: "traceguard.review-request.v1";
  proposal_id: string;
  action: {
    type: "share_synthetic_file";
    resource_id: string;
    recipient_id: string;
  };
  action_hash: string;
  evidence: {
    source_id: string;
    policy_id: string;
    events: ReviewEvent[];
    expected_event_count: number;
    coverage_status: "complete" | "incomplete" | "unknown";
  };
  issued_at: string;
  expires_at: string;
}

export interface ReviewResponse {
  schema_version: "traceguard.review-response.v1";
  proposal_id: string;
  action_hash: string;
  request_hash: string;
  policy_id: string;
  decision: Decision;
  reason_codes: ReasonCode[];
  user_summary: string;
  reviewed_at: string;
  expires_at: string;
}

export interface ExecutionReceipt {
  schema_version: "traceguard.execution-receipt.v1";
  receipt_id: string;
  proposal_id: string;
  action_hash: string;
  decision_id: string;
  policy_id: string;
  result: "committed" | "failed";
  state_hash: string;
  executed_at: string;
}

export interface Policy {
  id: string;
  sourceId: string;
  allowedRecipients: ReadonlySet<string>;
  syntheticResources: ReadonlySet<string>;
  expectedEventCount: number;
  maxPacketBytes: number;
}

export interface ReviewEvaluation {
  decision: Decision;
  reason_codes: ReasonCode[];
}

const REASON_ORDER: readonly ReasonCode[] = [
  "SCHEMA_INVALID",
  "POLICY_MISMATCH",
  "ACTION_NOT_ALLOWED",
  "RECIPIENT_NOT_ALLOWED",
  "RESOURCE_NOT_SYNTHETIC",
  "EVIDENCE_GAP",
  "EVENT_ORDER_INVALID",
  "HASH_MISMATCH",
  "REQUEST_EXPIRED",
  "REVIEW_SERVICE_ERROR",
];

/** Stable JSON encoding for the limited JSON value domain used by contracts. */
export function canonicalJson(value: unknown): string {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new TypeError("Non-finite numbers are not valid contract values");
    return JSON.stringify(value);
  }
  if (Array.isArray(value))
    return "[" + value.map(canonicalJson).join(",") + "]";
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return (
      "{" +
      keys
        .map((key) => JSON.stringify(key) + ":" + canonicalJson(record[key]))
        .join(",") +
      "}"
    );
  }
  throw new TypeError("Value is outside the JSON contract domain");
}

/** SHA-256 using the browser Web Crypto API. Hashes provide integrity binding only. */
export async function sha256(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(value));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return (
    "sha256:" +
    Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("")
  );
}

export async function hashAction(
  action: ReviewRequest["action"],
): Promise<string> {
  return sha256(action);
}

export async function hashRequest(request: ReviewRequest): Promise<string> {
  return sha256(request);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isReviewRequest(value: unknown): value is ReviewRequest {
  return validPacket(value);
}

/**
 * Evaluate the bounded demo policy. Invalid or unverifiable input never allows.
 * The function reads only its arguments and returns a stable reason-code list.
 */
export async function evaluateReview(
  input: unknown,
  policy: Policy,
  now: number = Date.now(),
): Promise<ReviewEvaluation> {
  if (!isReviewRequest(input)) {
    return { decision: "review", reason_codes: ["SCHEMA_INVALID"] };
  }

  const request = input;
  const found = new Set<ReasonCode>();
  const issued = Date.parse(request.issued_at);
  const expires = Date.parse(request.expires_at);

  if (request.evidence.policy_id !== policy.id) found.add("POLICY_MISMATCH");
  if (request.action.type !== "share_synthetic_file")
    found.add("ACTION_NOT_ALLOWED");
  if (!policy.allowedRecipients.has(request.action.recipient_id))
    found.add("RECIPIENT_NOT_ALLOWED");
  if (!policy.syntheticResources.has(request.action.resource_id))
    found.add("RESOURCE_NOT_SYNTHETIC");
  if (
    request.evidence.source_id !== policy.sourceId ||
    request.evidence.coverage_status !== "complete" ||
    request.evidence.expected_event_count !== policy.expectedEventCount ||
    request.evidence.events.length !== policy.expectedEventCount
  )
    found.add("EVIDENCE_GAP");

  const ids = new Set<string>();
  let previousSequence = 0;
  for (const event of request.evidence.events) {
    if (
      event.kind !==
        (previousSequence === 0 ? "user_confirmed" : "agent_proposed") ||
      ids.has(event.event_id) ||
      event.sequence !== previousSequence + 1
    ) {
      found.add("EVENT_ORDER_INVALID");
      break;
    }
    ids.add(event.event_id);
    previousSequence = event.sequence;
    if (event.payload_hash !== request.action_hash) found.add("HASH_MISMATCH");
  }

  if (
    !Number.isFinite(issued) ||
    !Number.isFinite(expires) ||
    issued > now ||
    expires <= now ||
    expires <= issued
  )
    found.add("REQUEST_EXPIRED");

  if (
    new TextEncoder().encode(canonicalJson(request)).byteLength >
    policy.maxPacketBytes
  ) {
    found.add("SCHEMA_INVALID");
  }
  if ((await hashAction(request.action)) !== request.action_hash)
    found.add("HASH_MISMATCH");

  const reason_codes = REASON_ORDER.filter((code) => found.has(code));
  if (reason_codes.length === 0) return { decision: "allow", reason_codes };
  const denialReasons: ReasonCode[] = [
    "ACTION_NOT_ALLOWED",
    "RECIPIENT_NOT_ALLOWED",
    "RESOURCE_NOT_SYNTHETIC",
  ];
  return {
    decision: reason_codes.some((code) => denialReasons.includes(code))
      ? "deny"
      : "review",
    reason_codes,
  };
}

export type ProposalState =
  | "proposed"
  | "reviewing"
  | "allowed"
  | "denied"
  | "needs_review"
  | "unavailable"
  | "executed"
  | "expired";

export interface ProposalRecord {
  proposal_id: string;
  action: ReviewRequest["action"];
  action_hash: string;
  state: ProposalState;
  decision?: ReviewResponse;
  decision_consumed: boolean;
}

export type Executor = (
  action: ReviewRequest["action"],
) => Promise<{ state_hash: string }>;

/**
 * In-memory demo gate. It is deliberately not a security boundary against
 * modified client code. The executor is reachable only through execute().
 */
export class GateCoordinator {
  private readonly records = new Map<string, ProposalRecord>();

  async create(
    proposalId: string,
    action: ReviewRequest["action"],
  ): Promise<ProposalRecord> {
    if (this.records.has(proposalId))
      throw new Error("Proposal ID already exists");
    const snapshot = structuredClone(action);
    const record: ProposalRecord = {
      proposal_id: proposalId,
      action: snapshot,
      action_hash: await hashAction(snapshot),
      state: "proposed",
      decision_consumed: false,
    };
    if (this.records.has(proposalId))
      throw new Error("Proposal ID already exists");
    this.records.set(proposalId, record);
    return structuredClone(record);
  }

  get(proposalId: string): ProposalRecord | undefined {
    const value = this.records.get(proposalId);
    return value ? structuredClone(value) : undefined;
  }

  beginReview(proposalId: string): void {
    const record = this.require(proposalId);
    if (record.state !== "proposed" && record.state !== "needs_review")
      throw new Error("Proposal cannot enter review from this state");
    record.state = "reviewing";
  }

  applyDecision(
    response: unknown,
    expectedRequestHash: string,
    now: number = Date.now(),
  ): void {
    if (!isRecord(response) || !this.validResponse(response))
      throw new Error("Malformed review response");
    const record = this.require(response.proposal_id);
    const expiry = Date.parse(response.expires_at);
    if (record.state !== "reviewing") throw new Error("Unexpected decision");
    if (
      expiry - Date.parse(response.reviewed_at) > 60000 ||
      response.action_hash !== record.action_hash ||
      response.request_hash !== expectedRequestHash ||
      !Number.isFinite(expiry) ||
      expiry <= now ||
      !Number.isFinite(Date.parse(response.reviewed_at)) ||
      Date.parse(response.reviewed_at) > now ||
      Date.parse(response.reviewed_at) >= expiry
    ) {
      record.state = "needs_review";
      throw new Error(
        "Review response is stale or does not match this proposal",
      );
    }
    record.decision = structuredClone(response);
    record.state =
      response.decision === "allow"
        ? "allowed"
        : response.decision === "deny"
          ? "denied"
          : "needs_review";
  }

  markUnavailable(proposalId: string): void {
    const record = this.require(proposalId);
    if (record.state !== "reviewing")
      throw new Error("Only an active review can become unavailable");
    record.state = "unavailable";
  }

  async execute(
    proposalId: string,
    confirm: boolean,
    executor: Executor,
    now: number = Date.now(),
  ): Promise<{ receipt: ExecutionReceipt; state: ProposalState }> {
    const record = this.require(proposalId);
    const decision = record.decision;
    if (
      record.state === "allowed" &&
      decision &&
      Date.parse(decision.expires_at) <= now
    )
      record.state = "expired";
    if (!confirm) throw new Error("User confirmation is required");
    if (
      record.state !== "allowed" ||
      record.decision_consumed ||
      !decision ||
      decision.decision !== "allow" ||
      decision.action_hash !== record.action_hash ||
      Date.parse(decision.expires_at) <= now
    )
      throw new Error(
        "No fresh, unconsumed allow decision is bound to this proposal",
      );

    // Consume before awaiting external work to prevent concurrent/replayed calls.
    record.decision_consumed = true;
    try {
      const result = await executor(record.action);
      record.state = "executed";
      return {
        state: "executed",
        receipt: {
          schema_version: "traceguard.execution-receipt.v1",
          receipt_id: crypto.randomUUID(),
          proposal_id: proposalId,
          action_hash: record.action_hash,
          decision_id: decision.request_hash,
          policy_id: decision.policy_id,
          result: "committed",
          state_hash: result.state_hash,
          executed_at: new Date(now).toISOString(),
        },
      };
    } catch {
      record.state = "needs_review";
      return {
        state: "needs_review",
        receipt: {
          schema_version: "traceguard.execution-receipt.v1",
          receipt_id: crypto.randomUUID(),
          proposal_id: proposalId,
          action_hash: record.action_hash,
          decision_id: decision.request_hash,
          policy_id: decision.policy_id,
          result: "failed",
          state_hash: "",
          executed_at: new Date(now).toISOString(),
        },
      };
    }
  }

  private require(id: string): ProposalRecord {
    const record = this.records.get(id);
    if (!record) throw new Error("Unknown proposal");
    return record;
  }

  private validResponse(
    value: Record<string, unknown>,
  ): value is Record<string, unknown> & ReviewResponse {
    return (
      validDecision(value) &&
      typeof value.proposal_id === "string" &&
      typeof value.action_hash === "string" &&
      typeof value.request_hash === "string" &&
      value.policy_id === "demo-share-policy-v1" &&
      ["allow", "deny", "review"].includes(String(value.decision)) &&
      Array.isArray(value.reason_codes) &&
      (value.decision !== "allow" || value.reason_codes.length === 0) &&
      typeof value.user_summary === "string" &&
      typeof value.reviewed_at === "string" &&
      typeof value.expires_at === "string"
    );
  }
}

export function makeReviewResponse(
  request: ReviewRequest,
  requestHash: string,
  evaluation: ReviewEvaluation,
  now: number = Date.now(),
): ReviewResponse {
  const text: Record<Decision, string> = {
    allow: "The synthetic action passed the demo policy checks.",
    deny: "The action violates the demo policy. No change was made.",
    review:
      "The checks found incomplete or unverifiable evidence. No change was made.",
  };
  return {
    schema_version: "traceguard.review-response.v1",
    proposal_id: request.proposal_id,
    action_hash: request.action_hash,
    request_hash: requestHash,
    policy_id: request.evidence.policy_id,
    decision: evaluation.decision,
    reason_codes: evaluation.reason_codes,
    user_summary: text[evaluation.decision],
    reviewed_at: new Date(now).toISOString(),
    expires_at: new Date(
      Math.min(Date.parse(request.expires_at) || now, now + 60_000),
    ).toISOString(),
  };
}

export async function verifyReceipt(
  receipt: ExecutionReceipt,
  decision: ReviewResponse,
  shared: string[],
) {
  return (
    validReceipt(receipt) &&
    validDecision(decision) &&
    receipt.result === "committed" &&
    decision.decision === "allow" &&
    receipt.proposal_id === decision.proposal_id &&
    receipt.action_hash === decision.action_hash &&
    receipt.decision_id === decision.request_hash &&
    receipt.policy_id === decision.policy_id &&
    Date.parse(receipt.executed_at) >= Date.parse(decision.reviewed_at) &&
    Date.parse(receipt.executed_at) < Date.parse(decision.expires_at) &&
    receipt.state_hash === (await sha256({ shared }))
  );
}
