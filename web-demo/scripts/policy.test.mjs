import test from "node:test";
import assert from "node:assert/strict";
import {
  proposal,
  policy,
  reviewLocally,
  validatePeer,
} from "../shared/workflow.ts";
import {
  sha256,
  canonicalJson,
  GateCoordinator,
  verifyReceipt,
  hashRequest,
  evaluateReview,
} from "../shared/traceguard.ts";
const make = () => proposal("synthetic-roadmap", "demo-recipient-01", true);
test("canonical encoding and known SHA-256", async () => {
  assert.equal(
    canonicalJson({ z: null, a: [{ z: 2, b: 1 }] }),
    '{"a":[{"b":1,"z":2}],"z":null}',
  );
  assert.equal(
    await sha256({ b: 2, a: 1 }),
    "sha256:43258cff783fe7036d8a43033f830adfc60ec037382473548ac742b888292777",
  );
});
const changes = {
  gap: (p) => p.evidence.events.pop(),
  duplicateId: (p) =>
    (p.evidence.events[1].event_id = p.evidence.events[0].event_id),
  sequence: (p) => (p.evidence.events[1].sequence = 1),
  order: (p) => p.evidence.events.reverse(),
  kind: (p) => (p.evidence.events[0].kind = "agent_proposed"),
  hash: (p) => (p.evidence.events[0].payload_hash = "sha256:" + "0".repeat(64)),
  policy: (p) => (p.evidence.policy_id = "bad"),
  unknown: (p) => (p.action.type = "unknown"),
  source: (p) => (p.evidence.source_id = "unknown"),
  extra: (p) => (p.action.other = "extra"),
  oversize: (p) => (p.proposal_id = "x".repeat(8500)),
  missing: (p) => delete p.action_hash,
  stale: (p) => (p.expires_at = new Date(0).toISOString()),
  future: (p) => (p.issued_at = new Date(Date.now() + 50000).toISOString()),
  change: (p) => (p.action.recipient_id = "demo-recipient-02"),
  recipient: (p) => (p.action.recipient_id = "external"),
  resource: (p) => (p.action.resource_id = "external"),
};
for (const [name, change] of Object.entries(changes)) {
  test(name + " blocks execution and preserves state", async () => {
    const p = await make(),
      gate = new GateCoordinator(),
      state = ["existing"];
    const before = await sha256(state);
    await gate.create(p.proposal_id, p.action);
    gate.beginReview(p.proposal_id);
    const originalId = p.proposal_id;
    change(p);
    const evaluation = await evaluateReview(p, policy);
    assert.notEqual(evaluation.decision, "allow");
    if (!evaluation.reason_codes.includes("SCHEMA_INVALID")) {
      const reply = await reviewLocally(p);
      if (name === "policy" || name === "stale")
        assert.throws(() => gate.applyDecision(reply, reply.request_hash));
      else gate.applyDecision(reply, await hashRequest(p));
    }
    let calls = 0;
    await assert.rejects(
      gate.execute(originalId, true, async () => {
        calls++;
        state.push("new");
      }),
    );
    assert.equal(calls, 0);
    assert.equal(await sha256(state), before);
  });
}
test("stable reasons across failures", async () => {
  const p = await proposal("external", "unknown", false);
  assert.deepEqual((await evaluateReview(p, policy)).reason_codes, [
    "RECIPIENT_NOT_ALLOWED",
    "RESOURCE_NOT_SYNTHETIC",
    "EVIDENCE_GAP",
  ]);
});
test("fresh receipt matches only the committed state and decision", async () => {
  const p = await make(),
    g = new GateCoordinator(),
    d = await reviewLocally(p);
  await g.create(p.proposal_id, p.action);
  g.beginReview(p.proposal_id);
  g.applyDecision(d, await hashRequest(p));
  const shared = ["file"];
  const { receipt } = await g.execute(p.proposal_id, true, async () => ({
    state_hash: await sha256({ shared }),
  }));
  assert.ok(await verifyReceipt(receipt, d, shared));
  assert.ok(!(await verifyReceipt(receipt, d, [])));
  assert.ok(
    !(await verifyReceipt(receipt, await reviewLocally(await make()), shared)),
  );
  assert.throws(() => g.applyDecision(d, d.request_hash));
  assert.equal(g.get(p.proposal_id).state, "executed");
});
test("reject malformed or fabricated peer results", async () => {
  const p = await proposal("synthetic-roadmap", "demo-recipient-01", false);
  const d = await reviewLocally(p);
  await validatePeer(p, d);
  for (const patch of [
    { extra: true },
    { reason_codes: ["unknown"] },
    { decision: "allow", reason_codes: [] },
    { expires_at: new Date(Date.now() + 800000).toISOString() },
  ])
    await assert.rejects(validatePeer(p, { ...d, ...patch }));
});
test("missing decision and unavailable peer cannot call executor", async () => {
  const p = await make(),
    g = new GateCoordinator();
  await g.create(p.proposal_id, p.action);
  let calls = 0;
  for (const step of ["proposed", "reviewing", "unavailable"]) {
    if (step === "reviewing") g.beginReview(p.proposal_id);
    if (step === "unavailable") g.markUnavailable(p.proposal_id);
    await assert.rejects(g.execute(p.proposal_id, true, async () => calls++));
    assert.equal(calls, 0);
  }
});
