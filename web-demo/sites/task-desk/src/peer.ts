import { validatePeer } from "../../../shared/workflow";
import type { ReviewRequest, ReviewResponse } from "../../../shared/traceguard";
export const peerOrigin = new URL(
  import.meta.env.VITE_PEER_ORIGIN || "http://localhost:5174",
).origin;
declare global {
  interface Window {
    traceguardBridge(url: string): {
      connect(popup: boolean): Promise<void>;
      request(type: string, args: object): Promise<ReviewResponse>;
      dispose(): void;
    };
    taskDeskAction: (name: string) => unknown;
  }
}
export async function peerReview(packet: ReviewRequest) {
  const client = window.traceguardBridge(
    peerOrigin + "/bridge/action-bridge.html",
  );
  const timer = setTimeout(() => client.dispose(), 12000);
  try {
    await client.connect(false);
    const reply = await client.request("execute", {
      name: "review_request",
      requestId: crypto.randomUUID(),
      args: { packet: JSON.stringify(packet) },
    });
    await validatePeer(packet, reply);
    return reply;
  } finally {
    clearTimeout(timer);
    client.dispose();
  }
}
