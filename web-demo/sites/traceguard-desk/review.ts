import {
  evaluateReview,
  hashRequest,
  makeReviewResponse,
  type Policy,
} from "../../shared/traceguard";
import type {ReviewRequest,ReviewResponse} from "../../shared/traceguard";
const DEMO_POLICY: Policy = {
  id: "demo-share-policy-v1",
  sourceId: "taskdesk-fixture-v1",
  allowedRecipients: new Set(["demo-recipient-01", "demo-recipient-02"]),
  syntheticResources: new Set(["synthetic-roadmap", "synthetic-notes"]),
  expectedEventCount: 2,
  maxPacketBytes: 8192,
};

export async function reviewLocally(request: ReviewRequest): Promise<ReviewResponse> {
  const evaluation = await evaluateReview(request, DEMO_POLICY);
  const requestHash = await hashRequest(request);
  return makeReviewResponse(request, requestHash, evaluation);
}


export function registerActions(actions: {register: (definition: object) => void}) {
  actions.register({name:"review_request",description:"Review a bounded synthetic proposal",effect:"read",availability:"bridge",
    callerOrigins:[import.meta.env.VITE_TASK_ORIGIN || "http://localhost:5173"],
    inputSchema:{type:"object",properties:{packet:{type:"string",maxLength:8192}},required:["packet"],additionalProperties:false},
    execute:async ({packet}:{packet:string})=>reviewLocally(JSON.parse(packet))
  });
}
