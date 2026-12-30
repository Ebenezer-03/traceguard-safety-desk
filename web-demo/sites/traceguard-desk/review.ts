import { policy, reviewLocally } from "../../shared/workflow";
import { isReviewRequest } from "../../shared/traceguard";
export { reviewLocally };
export function registerActions(actions: {
  register: (definition: object) => void;
}) {
  const common = {
    effect: "read",
    availability: "bridge",
    callerOrigins: [
      import.meta.env.VITE_TASK_ORIGIN || "http://localhost:5173",
    ],
  };
  actions.register({
    ...common,
    name: "get_policy",
    description: "Read the synthetic file sharing policy.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => ({
      policy_id: policy.id,
      required_events: policy.expectedEventCount,
      recipients: [...policy.allowedRecipients],
    }),
  });
  actions.register({
    ...common,
    name: "review_request",
    description: "Evaluate a complete synthetic packet supplied as JSON.",
    inputSchema: {
      type: "object",
      properties: { packet: { type: "string", maxLength: 8192 } },
      required: ["packet"],
      additionalProperties: false,
    },
    execute: async ({ packet }: { packet: string }) => {
      if (new TextEncoder().encode(packet).length > policy.maxPacketBytes)
        throw Error("Packet too large");
      const value = JSON.parse(packet);
      if (!isReviewRequest(value)) throw Error("Invalid review packet");
      return reviewLocally(value);
    },
  });
}
