import { useState } from "react";
import { ShieldCheck, FileText } from "lucide-react";
import { Frame } from "../../shared/Frame";
import { proposal, policy, reviewLocally } from "../../shared/workflow";
import { isReviewRequest, type ReviewResponse } from "../../shared/traceguard";
import { AgentChat } from "./src/AgentChat";

export function TraceguardDesk() {
  const [raw, setRaw] = useState(""),
    [error, setError] = useState(""),
    [reply, setReply] = useState<ReviewResponse>();
  const [busy, setBusy] = useState(false);
  const link = import.meta.env.VITE_TASK_ORIGIN || "http://localhost:5173";
  function edit(next: string) {
    setRaw(next);
    setError("");
    setReply(undefined);
  }
  async function example() {
    edit(
      JSON.stringify(
        await proposal("synthetic-roadmap", "demo-recipient-01", true),
        null,
        2,
      ),
    );
  }
  async function review() {
    setBusy(true);
    setReply(undefined);
    setError("");
    try {
      const packet = JSON.parse(raw);
      if (
        !isReviewRequest(packet) ||
        new TextEncoder().encode(raw).length > policy.maxPacketBytes
      )
        throw Error();
      setReply(await reviewLocally(packet));
    } catch {
      setError("Check the JSON and required fields, or load a fresh example.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Frame peer link={link} chat={<AgentChat />}>
      <section className="intro">
        <div>
          <div className="kicker">Review desk / Evidence</div>
          <h1>Inspect a share request</h1>
          <p>
            Run the same review used by Task Desk. This page cannot grant file
            access.
          </p>
        </div>
      </section>
      <div className="grid">
        <section className="panel form">
          <div className="preview">
            <div className="paper" aria-hidden="true">
              01
              <i />
              <i />
              <i />
              <FileText size={30} />
            </div>
            <div>
              <small>READ ONLY</small>
              <h2>Evidence packet</h2>
              <span>Two required events · 8 KB limit</span>
            </div>
          </div>
          <fieldset disabled={busy}>
            <button className="quiet" onClick={example}>
              Load fresh example
            </button>
            <label>
              Synthetic packet JSON
              <textarea
                value={raw}
                spellCheck={false}
                onChange={(e) => edit(e.target.value)}
                placeholder="Paste a Task Desk packet or load the example."
              />
            </label>
            <button className="primary" onClick={review}>
              Review packet
            </button>
          </fieldset>
        </section>
        <aside>
          <section className="panel pad" aria-live="polite">
            <h2>
              <ShieldCheck />
              Policy decision
            </h2>
            <span className={"status-tag " + (reply?.decision ?? "")}>
              {reply?.decision.toUpperCase() ?? (error ? "INVALID" : "WAITING")}
            </span>
            <p>
              {error ||
                reply?.user_summary ||
                "The verdict and reason codes will appear here."}
            </p>
            {reply && (
              <>
                <code>{reply.reason_codes.join(" · ")}</code>
                <details>
                  <summary>Response JSON</summary>
                  <pre>{JSON.stringify(reply, null, 2)}</pre>
                </details>
              </>
            )}
          </section>
          <section className="panel pad">
            <h2>Review rules</h2>
            <p>
              Check the file, recipient, event order, hashes and expiry. Missing
              evidence pauses the request. Only Task Desk can carry out a
              confirmed share.
            </p>
            <code>{policy.id}</code>
          </section>
        </aside>
      </div>
    </Frame>
  );
}
