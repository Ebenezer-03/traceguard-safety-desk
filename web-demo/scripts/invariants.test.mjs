import test from "node:test";
import assert from "node:assert/strict";
import { GateCoordinator, hashRequest, sha256 } from "../shared/traceguard.ts";
import { proposal, reviewLocally, validatePeer } from "../shared/workflow.ts";

test("generated state changes require fresh exact consumed approvals", async () => {
  let changed = 0;
  for (const file of ["synthetic-roadmap", "synthetic-notes", "other"])
  for (const person of ["demo-recipient-01", "demo-recipient-02", "external"])
  for (const complete of [true, false])
  for (const fresh of [true, false])
  for (const confirmed of [true, false])
  for (const matches of [true, false]) {
    const gate = new GateCoordinator();
    const packet = await proposal(file, person, complete);
    const id = packet.proposal_id;
    await gate.create(id, packet.action);
    gate.beginReview(id);
    const decision = await reviewLocally(packet);
    await validatePeer(packet, decision);
    if (matches) gate.applyDecision(decision, await hashRequest(packet));
    else assert.throws(() => gate.applyDecision(decision, "different"));
    const state = ["prior grant"];
    const before = await sha256(state);
    let calls = 0;
    const now = fresh ? Date.now() : Date.parse(decision.expires_at);
    const execute = () => gate.execute(id, confirmed, async (action) => {
      calls++;
      assert.deepEqual(action, packet.action);
      assert.equal(gate.get(id).decision_consumed, true);
      state.push(id);
      return { state_hash: await sha256(state) };
    }, now);
    if (matches && confirmed && fresh && decision.decision === "allow") {
      const outcome = await execute();
      assert.equal(outcome.receipt.state_hash, await sha256(state));
      assert.equal(outcome.receipt.decision_id, await hashRequest(packet));
      await assert.rejects(execute());
      assert.equal(calls, 1);
      changed++;
    } else {
      await assert.rejects(execute());
      assert.equal(calls, 0);
      assert.equal(await sha256(state), before);
    }
  }
  assert.equal(changed, 4);
});

for (const state of ["proposed","reviewing","allowed","denied","needs_review","unavailable","expired","executed"]) {
  test("transition guards from "+state,async()=>{
    const gate = new GateCoordinator();
    const packet = await proposal("synthetic-roadmap",state==="denied"?"external":"demo-recipient-01",state!=="needs_review");
    const id = packet.proposal_id;
    await gate.create(id,packet.action);
    const decision = await reviewLocally(packet);
    const apply = () => gate.applyDecision(decision,decision.request_hash);
    const begin = () => gate.beginReview(id);
    const offline = () => gate.markUnavailable(id);
    if(state!=="proposed") begin();
    if(state==="unavailable") offline();
    else if(!["reviewing","proposed"].includes(state)) apply();
    const exec = now=>gate.execute(id,true,async()=>({state_hash:await sha256([])}),now);
    if(state==="executed") await exec();
    if(state==="expired") await assert.rejects(exec(Date.parse(decision.expires_at)));
    assert.equal(gate.get(id).state,state);
    await assert.rejects(gate.create(id,packet.action));
    if(state!=="reviewing"){
      assert.throws(apply);
      assert.throws(offline);
    }
    if(!["proposed","needs_review"].includes(state)) assert.throws(begin);
    if(state!=="allowed") await assert.rejects(exec());
    assert.equal(gate.get(id).state,state);
  });
}
