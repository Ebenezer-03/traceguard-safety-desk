import { createRoot } from "react-dom/client";
import { AgentChat } from "./AgentChat";
import {
  evaluateReview,
  hashRequest,
  makeReviewResponse,
  type Policy,
} from "../../../shared/traceguard";
import {
  TraceguardDesk,
  type ReviewRequest,
  type ReviewResponse,
} from "../TraceguardDesk";

const DEMO_POLICY: Policy = {
  id: "demo-share-policy-v1",
  sourceId: "taskdesk-fixture-v1",
  allowedRecipients: new Set(["demo-recipient-01", "demo-recipient-02"]),
  syntheticResources: new Set(["synthetic-roadmap", "synthetic-notes"]),
  expectedEventCount: 2,
  maxPacketBytes: 16_384,
};

async function reviewLocally(request: ReviewRequest): Promise<ReviewResponse> {
  const evaluation = await evaluateReview(request, DEMO_POLICY);
  const requestHash = await hashRequest(request);
  return makeReviewResponse(request, requestHash, evaluation);
}

const root = document.getElementById("root");
if (!root) throw new Error("Traceguard app root is missing");

createRoot(root).render(
  <>
    <AgentChat />
    <TraceguardDesk onReview={reviewLocally} />
  </>,
);
