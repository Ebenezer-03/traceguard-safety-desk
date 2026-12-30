import {
  hashAction,
  hashRequest,
  evaluateReview,
  makeReviewResponse,
  canonicalJson,
  type Policy,
  type ReviewRequest,
  type ReviewResponse,
} from "./traceguard.ts";
import { validDecision } from "./contracts.ts";

export const files = [
  { id: "synthetic-roadmap", name: "Q4 product roadmap", format: "PDF" },
  { id: "synthetic-notes", name: "Launch planning notes", format: "TXT" },
];
export const recipients = [
  { id: "demo-recipient-01", name: "Avery Chen" },
  { id: "demo-recipient-02", name: "Jordan Lee" },
  { id: "unknown-recipient", name: "External address" },
];
export const policy: Policy = {
  id: "demo-share-policy-v1",
  sourceId: "taskdesk-fixture-v1",
  allowedRecipients: new Set(["demo-recipient-01", "demo-recipient-02"]),
  syntheticResources: new Set(files.map((file) => file.id)),
  expectedEventCount: 2,
  maxPacketBytes: 8192,
};
export async function proposal(
  resource: string,
  person: string,
  complete: boolean,
  now = Date.now(),
): Promise<ReviewRequest> {
  const action = {
    type: "share_synthetic_file" as const,
    resource_id: resource,
    recipient_id: person,
  };
  const action_hash = await hashAction(action);
  const events: ReviewRequest["evidence"]["events"] = [
    {
      event_id: "evt-confirm",
      sequence: 1,
      kind: "user_confirmed",
      payload_hash: action_hash,
    },
    {
      event_id: "evt-proposal",
      sequence: 2,
      kind: "agent_proposed",
      payload_hash: action_hash,
    },
  ];
  return {
    schema_version: "traceguard.review-request.v1",
    proposal_id: crypto.randomUUID(),
    action,
    action_hash,
    evidence: {
      source_id: policy.sourceId,
      policy_id: policy.id,
      events: complete ? events : events.slice(0, 1),
      expected_event_count: 2,
      coverage_status: complete ? "complete" : "incomplete",
    },
    issued_at: new Date(now).toISOString(),
    expires_at: new Date(now + 120000).toISOString(),
  };
}
export async function reviewLocally(packet: ReviewRequest, now = Date.now()) {
  const evaluation = await evaluateReview(packet, policy, now);
  return makeReviewResponse(packet, await hashRequest(packet), evaluation, now);
}
// A peer must reply. Recompute at its stated instant to reject inconsistent results.
export async function validatePeer(
  packet: ReviewRequest,
  reply: ReviewResponse,
  now = Date.now(),
) {
  if (
    !validDecision(reply) ||
    Date.parse(reply.reviewed_at) < Date.parse(packet.issued_at) ||
    Date.parse(reply.reviewed_at) > now ||
    Date.parse(reply.expires_at) <= now ||
    canonicalJson(
      await reviewLocally(packet, Date.parse(reply.reviewed_at)),
    ) !== canonicalJson(reply)
  ) {
    throw Error("Invalid or expired review. Prepare a fresh request.");
  }
}
