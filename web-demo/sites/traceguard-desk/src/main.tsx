import { createRoot } from "react-dom/client";
import { AgentChat } from "./AgentChat";
import { reviewLocally } from "../review";
import {
  TraceguardDesk,
} from "../TraceguardDesk";

const root = document.getElementById("root");
if (!root) throw new Error("Traceguard app root is missing");

createRoot(root).render(
  <>
    <AgentChat />
    <TraceguardDesk onReview={reviewLocally} />
  </>,
);
