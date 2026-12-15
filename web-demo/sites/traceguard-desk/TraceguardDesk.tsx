import { useState } from "react";
import type { FormEvent } from "react";
import type { ReviewRequest, ReviewResponse, Decision } from "../../shared/traceguard";
import "./traceguard-desk.css";

export type { ReviewRequest, ReviewResponse };

export interface TraceguardDeskProps {
  /** The caller injects the shared deterministic policy adapter here. */
  onReview: (request: ReviewRequest) => Promise<ReviewResponse>;
}

const exampleRequest: ReviewRequest = {
  schema_version: "traceguard.review-request.v1",
  proposal_id: "demo-7f31",
  action: { type: "share_synthetic_file", resource_id: "synthetic-roadmap", recipient_id: "demo-recipient-02" },
  action_hash: "sha256:45d046fb6ac91b6d2ae2e9c2f3b048625993c00da5a67525ff5472c7c7140fa6",
  evidence: {
    source_id: "taskdesk-fixture-v1",
    policy_id: "demo-share-policy-v1",
    events: [
      { event_id: "evt-user-confirm", sequence: 1, kind: "user_confirmed", payload_hash: "sha256:45d046fb6ac91b6d2ae2e9c2f3b048625993c00da5a67525ff5472c7c7140fa6" },
      { event_id: "evt-agent-proposal", sequence: 2, kind: "agent_proposed", payload_hash: "sha256:45d046fb6ac91b6d2ae2e9c2f3b048625993c00da5a67525ff5472c7c7140fa6" },
    ],
    expected_event_count: 2,
    coverage_status: "complete",
  },
  issued_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
};

const reasonText: Record<string, string> = {
  SCHEMA_INVALID: "The review packet does not match the supported contract.",
  POLICY_MISMATCH: "The packet names an unsupported policy version.",
  ACTION_NOT_ALLOWED: "This action type is outside the demo policy.",
  RECIPIENT_NOT_ALLOWED: "This recipient is not on the approved demo list.",
  RESOURCE_NOT_SYNTHETIC: "The resource is not in the synthetic demo catalog.",
  EVIDENCE_GAP: "Expected evidence is missing. The action must remain paused.",
  EVENT_ORDER_INVALID: "Evidence events are duplicated or out of order.",
  HASH_MISMATCH: "The packet contents do not match their declared hash.",
  REQUEST_EXPIRED: "The review request has expired.",
  REVIEW_SERVICE_ERROR: "The review could not be completed.",
};

function decisionLabel(decision: Decision) {
  return { allow: "Policy checks passed", deny: "Policy violation", review: "More evidence needed" }[decision];
}

export function TraceguardDesk({ onReview }: TraceguardDeskProps) {
  const [raw, setRaw] = useState(() => JSON.stringify(exampleRequest, null, 2));
  const [response, setResponse] = useState<ReviewResponse | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setResponse(null);
    setBusy(true);
    try {
      const request = JSON.parse(raw) as ReviewRequest;
      setResponse(await onReview(request));
    } catch (cause) {
      setError(cause instanceof SyntaxError
        ? "This is not valid JSON. Correct the packet and submit again."
        : "Traceguard could not review this request. The action remains paused.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="tg-shell">
      <header className="tg-topbar">
        <a className="tg-brand" href="/" aria-label="Traceguard home">
          <span className="tg-mark" aria-hidden="true">T</span>
          <span>traceguard<span className="tg-brand-light"> / safety desk</span></span>
        </a>
        <span className="tg-origin"><span className="tg-dot" /> Independent review site</span>
      </header>
      <section className="tg-intro">
        <p className="tg-eyebrow">EVIDENCE REVIEW · DEMO POLICY V1</p>
        <h1>Check the evidence<br />before an agent acts.</h1>
        <p className="tg-lede">Traceguard checks a bounded action packet against explicit demo rules. It does not run the action.</p>
        <div className="tg-notice"><span aria-hidden="true">ⓘ</span> Synthetic data only. A decision is not proof that an event source is authentic.</div>
      </section>
      <section className="tg-workspace" aria-label="Review workspace">
        <form className="tg-card tg-request" onSubmit={submit}>
          <div className="tg-card-heading"><div><p className="tg-eyebrow">INCOMING REQUEST</p><h2>Review packet</h2></div><span className="tg-version">v1 contract</span></div>
          <label className="tg-label" htmlFor="review-packet">JSON received from the Task Desk</label>
          <textarea id="review-packet" className="tg-json" spellCheck={false} value={raw} onChange={(event) => setRaw(event.target.value)} aria-describedby="packet-help" />
          <p id="packet-help" className="tg-help">Only this packet is used for the review. No conversation history is sent.</p>
          <button className="tg-submit" type="submit" disabled={busy}>{busy ? "Checking packet…" : "Run deterministic review"}<span aria-hidden="true">→</span></button>
          {error && <p className="tg-error" role="alert">{error}</p>}
        </form>
        <section className="tg-card tg-result" aria-live="polite">
          <div className="tg-card-heading"><div><p className="tg-eyebrow">TRACEGUARD RESPONSE</p><h2>Review result</h2></div><span className="tg-lock" aria-label="Read-only review">◇</span></div>
          {response ? (
            <div className="tg-response">
              <div className={`tg-decision tg-decision-${response.decision}`}>
                <span className="tg-decision-icon" aria-hidden="true">{response.decision === "allow" ? "✓" : response.decision === "deny" ? "×" : "!"}</span>
                <div><strong>{decisionLabel(response.decision)}</strong><span>{response.decision.toUpperCase()}</span></div>
              </div>
              <p className="tg-summary">{response.user_summary}</p>
              <div className="tg-reasons"><p className="tg-label">CHECKS</p>
                {response.reason_codes.length ? response.reason_codes.map((code) => <div className="tg-reason" key={code}><code>{code}</code><span>{reasonText[code] ?? "The policy returned an additional review reason."}</span></div>) : <p className="tg-pass">All required checks passed.</p>}
              </div>
              <dl className="tg-meta">
                <div><dt>Proposal</dt><dd>{response.proposal_id}</dd></div><div><dt>Policy</dt><dd>{response.policy_id}</dd></div>
                <div><dt>Action hash</dt><dd>{response.action_hash}</dd></div><div><dt>Request hash</dt><dd>{response.request_hash}</dd></div>
              </dl>
              <p className="tg-invariant">Traceguard never executes the action. The Task Desk must validate this response and ask you before it changes demo state.</p>
            </div>
          ) : <div className="tg-empty"><span className="tg-empty-icon" aria-hidden="true">⌁</span><strong>Waiting for a packet</strong><p>Submit the example or edit the JSON to inspect another case.</p></div>}
        </section>
      </section>
      <footer className="tg-footer"><span>TRACEGUARD SAFETY DESK</span><span>Deterministic review · No action execution</span></footer>
    </main>
  );
}
