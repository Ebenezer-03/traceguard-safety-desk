# Traceguard Safety Desk

## Devpost draft

When an assistant proposes sharing a file, the person delegating the task needs to know which evidence was checked, whether the recipient qualified and whether access actually changed. Traceguard makes those three answers visible.

Choose a synthetic document in Task Desk. Approve sending its small evidence packet to a second website. Review Desk checks two ordered events, the recipient, the document and the deadline. Task Desk verifies the response and asks for a final confirmation before recording access. A denied recipient or missing event leaves the access list unchanged. The decision trace and a state-bound receipt show what happened.

The browser runs both published networks. The interactive review uses the project's cross-origin action bridge, a read-only policy action and a local execution gate. No model is needed for the deterministic demonstration. The fixture illustrates enforcement in a controlled browser, with no claim about detecting real-world abuse.

## Walkthrough narration

- **Opening**. “I’m going to share this synthetic roadmap with Avery. The access list starts empty. Traceguard has to check the evidence first.”
- **Consent**. “The review happens on a second site. This prompt identifies the destination. It receives synthetic identifiers, hashes, timestamps and event details.”
- **Allow**. “The peer approved the proposal. Avery still has no access. I confirm the exact share here, then the workspace records a grant and verifies its receipt.”
- **Deny**. “With an external recipient, the policy blocks the request. There is no confirmation or receipt.”
- **Gap**. “Now one expected event is missing. The answer changes to needs review. The agent cannot fill in the missing fact.”
- **Decline and outage**. “I can decline the lookup entirely. If the peer cannot answer, the gate stays closed. This final case blocks the bridge in the browser to demonstrate that failure.”
- **Close**. “These are synthetic files. You can repeat every case from a clean browser and inspect the evidence.”

[Task Desk](https://traceguard-task-eb03.vercel.app/) · [Review Desk](https://traceguard-review-eb03.vercel.app/) · [Screen recording](live-proof/walkthrough.mp4) · [Screenshots](live-proof/)

The footage is a silent browser recording. The entrant should review it, add their explanation, publish it on YouTube and provide the URL on Devpost. No registration, acceptance of rules or submission is implied.
