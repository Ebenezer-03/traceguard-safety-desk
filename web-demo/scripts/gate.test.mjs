import test from "node:test";
import assert from "node:assert/strict";
import { GateCoordinator, makeReviewResponse } from "../shared/traceguard.ts";
async function setup() {
  const gate = new GateCoordinator(),
    id = "demo-01",
    now = Date.now();
  const action = {
    type: "share_synthetic_file",
    resource_id: "file",
    recipient_id: "approved",
  };
  const r = await gate.create(id, action);
  gate.beginReview(id);
  const request = {
    proposal_id: id,
    action_hash: r.action_hash,
    expires_at: new Date(now + 1500).toISOString(),
    evidence: { policy_id: "demo-share-policy-v1" },
  };
  const response = makeReviewResponse(
    request,
    "sha256:" + "a".repeat(64),
    { decision: "allow", reason_codes: [] },
    now,
  );
  return { gate, id, now, action, response };
}
for (const patch of [
  { schema_version: "unknown" },
  { request_hash: "different" },
  { action_hash: "different" },
  { policy_id: "other" },
  { decision: "maybe" },
  { reason_codes: ["EVIDENCE_GAP"] },
  { reviewed_at: "bad" },
]) {
  test("reject " + JSON.stringify(patch), async () => {
    const { gate, id, response, now } = await setup();
    let calls = 0;
    assert.throws(() =>
      gate.applyDecision(
        { ...response, ...patch },
        "sha256:" + "a".repeat(64),
        now,
      ),
    );
    await assert.rejects(
      gate.execute(
        id,
        true,
        () => {
          calls++;
        },
        now,
      ),
    );
    assert.equal(calls, 0);
  });
}
test("snapshot, confirmation and concurrent single-use execution", async () => {
  const { gate, id, response, action, now } = await setup();
  gate.applyDecision(response, "sha256:" + "a".repeat(64), now);
  action.recipient_id = "changed";
  response.decision = "deny";
  let calls = 0;
  const executor = async (a) => {
    calls++;
    assert.equal(a.recipient_id, "approved");
    return { state_hash: "result" };
  };
  await assert.rejects(gate.execute(id, false, executor, now));
  assert.equal(calls, 0);
  const outcomes = await Promise.allSettled([
    gate.execute(id, true, executor, now),
    gate.execute(id, true, executor, now),
  ]);
  assert.equal(calls, 1);
  assert.equal(outcomes[0].value.receipt.result, "committed");
  assert.equal(outcomes[1].status, "rejected");
});
test("proposal expiry caps peer approval", async () => {
  const { gate, id, response, now } = await setup();
  gate.applyDecision(response, "sha256:" + "a".repeat(64), now);
  let calls = 0;
  await assert.rejects(gate.execute(id, true, () => calls++, now + 1500));
  assert.equal(calls, 0);
});
test("failed executor records failure and consumes decision", async () => {
  const { gate, id, response, now } = await setup();
  gate.applyDecision(response, "sha256:" + "a".repeat(64), now);
  const result = await gate.execute(
    id,
    true,
    async () => {
      throw Error("fixture");
    },
    now,
  );
  assert.equal(result.receipt.result, "failed");
  assert.equal(gate.get(id).decision_consumed, true);
});
