import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  FileText,
  LockKeyhole,
  RotateCcw,
  ShieldCheck,
  Users,
  Activity,
} from "lucide-react";
import { Frame } from "../../../shared/Frame";
import { files, recipients, proposal } from "../../../shared/workflow";
import {
  GateCoordinator,
  hashRequest,
  sha256,
  verifyReceipt,
  type ReviewRequest,
  type ReviewResponse,
  type ExecutionReceipt,
} from "../../../shared/traceguard";
import { peerOrigin, peerReview } from "./peer";
import { AgentChat } from "./AgentChat";

type Log = { time: string; message: string };
const titles = { allow: "Allowed", deny: "Denied", review: "Needs review" };
const empty = "No synthetic shares have been granted.";
export function App() {
  const [file, setFile] = useState(files[0]),
    [person, setPerson] = useState(recipients[0]);
  const [scenario, setScenario] = useState("complete");
  const [request, setRequest] = useState<ReviewRequest>(),
    [response, setResponse] = useState<ReviewResponse>();
  const [receipt, setReceipt] = useState<ExecutionReceipt>();
  const [shares, setShares] = useState<string[]>([]),
    [events, setEvents] = useState<Log[]>([]);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [declined, setDeclined] = useState(false);
  const [gate] = useState(() => new GateCoordinator());
  const consent = useRef<HTMLDialogElement>(null),
    final = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [runtimeError, setRuntimeError] = useState(false);
  const status = error
    ? "Unavailable"
    : receipt?.result === "committed"
      ? "Executed"
      : receipt
        ? "Failed"
        : response
          ? titles[response.decision]
          : busy
            ? "Checking"
            : declined
              ? "Declined"
              : request
                ? "Ready for review"
                : "Draft";
  const log = (message: string) =>
    setEvents((prev) => [
      ...prev,
      { time: new Date().toLocaleTimeString(), message },
    ]);
  function clear() {
    setRequest(undefined);
    setResponse(undefined);
    setReceipt(undefined);
    setDeclined(false);
    setError("");
  }
  function reset() {
    if (window.confirm("Clear all local shares and review history?")) {
      clear();
      setShares([]);
      setEvents([]);
      setFile(files[0]);
      setPerson(recipients[0]);
      setScenario("complete");
    }
  }
  async function prepare() {
    clear();
    setBusy(true);
    try {
      const next = await proposal(file.id, person.id, scenario === "complete");
      await gate.create(next.proposal_id, next.action);
      setRequest(next);
      log("Prepared " + file.name + " for " + person.name);
    } catch {
      setError("Could not prepare this proposal. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function ask() {
    if (!request || busy || response || consent.current?.open) return;
    setBusy(true);
    setDeclined(false);
    try {
      const engine = window.__nsweb?.engine;
      if (!engine?.onConsent || !card.current || !consent.current)
        throw Error("Runtime unavailable");
      const choice = engine.onConsent({
        peerOrigin,
        peerLabel: "Traceguard Review Desk",
        requestText:
          file.name + " for " + person.name + " · synthetic evidence only",
      });
      const prompt = document.querySelector(
        "#task-agent-app .ns-consent:last-child",
      );
      if (!prompt) throw Error("Consent unavailable");
      card.current.replaceChildren(prompt);
      consent.current.showModal();
      if ((await choice) !== "allow") {
        log("Consent declined. No review packet sent.");
        setDeclined(true);
        return;
      }
      consent.current.close();
      gate.beginReview(request.proposal_id);
      log("Consent granted · " + peerOrigin);
      const digest = await hashRequest(request);
      log("Packet " + digest);
      const reply = await peerReview(request);
      gate.applyDecision(reply, digest);
      setResponse(reply);
      log("Validated peer decision · " + titles[reply.decision]);
    } catch {
      if (gate.get(request.proposal_id)?.state === "reviewing")
        gate.markUnavailable(request.proposal_id);
      setError("Safety review unavailable or expired. No change was made.");
      log("Review stopped before execution.");
    } finally {
      consent.current?.close();
      setBusy(false);
    }
  }
  async function confirm() {
    final.current?.close();
    if (!request || !response || busy) return;
    setBusy(true);
    try {
      const pending = [
        ...shares,
        request.action.resource_id + " → " + request.action.recipient_id,
      ];
      const result = await gate.execute(request.proposal_id, true, async () => {
        log("Executor called after confirmation");
        const state_hash = await sha256({ shared: pending });
        setShares(pending);
        return { state_hash };
      });
      if (!(await verifyReceipt(result.receipt, response, pending))) {
        setError(
          "Unable to verify the receipt. Check workspace access before continuing.",
        );
        return;
      }
      setReceipt(result.receipt);
      log("Verified receipt " + result.receipt.receipt_id);
    } catch {
      setError("Approval expired or already used. Check workspace access.");
      log("Execution stopped.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    window.taskDeskAction = async (name) => {
      if (name === "get_demo_catalog") return { files, recipients };
      if (name === "get_audit_trace")
        return {
          status,
          grants: shares.length,
          decision: response?.decision ?? null,
        };
      if (busy || error) throw Error("Review in progress or unavailable");
      if (name === "create_proposal" && !request) {
        await prepare();
        return { prepared: true };
      }
      if (name === "request_traceguard_review" && request && !response) {
        void ask();
        return { requested: true };
      }
      if (
        name === "execute_approved_proposal" &&
        response?.decision === "allow" &&
        !receipt &&
        !final.current?.open
      ) {
        final.current?.showModal();
        return { awaiting_confirmation: true };
      }
      throw Error("Action unavailable at this step");
    };
  });
  const done = receipt?.result === "committed";
  return (
    <Frame
      link={peerOrigin}
      chat={<AgentChat onReady={setReady} onError={setRuntimeError} />}
    >
      <section className="intro">
        <div>
          <div className="kicker">Task desk / File sharing</div>
          <h1>Review a file share</h1>
          <p>
            Check the evidence with Traceguard, then decide whether to grant
            access.
          </p>
        </div>
        <button className="quiet" disabled={busy} onClick={reset}>
          <RotateCcw size={16} />
          Reset demo
        </button>
      </section>
      <div className="grid">
        <section className="panel form">
          <div className="preview">
            <div className="paper" aria-hidden="true">
              <div>{file.format === "PDF" ? "Q4" : "Aa"}</div>
              <i />
              <i />
              <i />
              <FileText size={30} />
            </div>
            <div>
              <small>SYNTHETIC {file.format}</small>
              <h2>{file.name}</h2>
              <span>
                <LockKeyhole size={14} />{" "}
                {shares.some((x) => x.startsWith(file.id + " "))
                  ? "Shared in this workspace"
                  : "Private to workspace"}
              </span>
            </div>
          </div>
          <fieldset disabled={busy}>
            <label>
              File to share
              <select
                value={file.id}
                onChange={(e) => {
                  clear();
                  setFile(files[e.target.selectedIndex]);
                }}
              >
                {files.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Recipient
              <select
                value={person.id}
                onChange={(e) => {
                  clear();
                  setPerson(recipients[e.target.selectedIndex]);
                }}
              >
                {recipients.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Evidence scenario
              <select
                value={scenario}
                onChange={(e) => {
                  clear();
                  setScenario(e.target.value);
                }}
              >
                <option value="complete">Complete event trail</option>
                <option value="missing-evidence">One event is missing</option>
              </select>
            </label>
            {request && (
              <details>
                <summary>
                  Review packet · {request.evidence.events.length} of 2 events
                </summary>
                <pre>{JSON.stringify(request, null, 2)}</pre>
              </details>
            )}
            <button
              className="primary"
              disabled={!!request && !ready && !error}
              onClick={() => {
                if (
                  !request ||
                  error ||
                  receipt ||
                  (response && response.decision !== "allow")
                )
                  void prepare();
                else if (response) final.current?.showModal();
                else void ask();
              }}
            >
              {busy
                ? "Working…"
                : !request
                  ? "Prepare review"
                  : error ||
                      receipt ||
                      (response && response.decision !== "allow")
                    ? "Start another review"
                    : response
                      ? "Confirm synthetic share"
                      : ready
                        ? "Request peer review"
                        : "Loading consent…"}{" "}
              <ArrowRight size={18} />
            </button>
            {runtimeError && (
              <p role="alert">
                Consent service unavailable. Reload this page to try again.
              </p>
            )}
            <small>Demo files only. No API key required.</small>
          </fieldset>
        </section>
        <aside>
          <section className="panel pad" aria-live="polite">
            <h2>
              <ShieldCheck />
              Review status
            </h2>
            <span
              className={
                "status-tag " +
                (done
                  ? "success"
                  : error
                    ? "blocked"
                    : (response?.decision ?? ""))
              }
            >
              {status.toUpperCase()}
            </span>
            <p>
              {error ||
                (done
                  ? "Access granted. The receipt matches the workspace state."
                  : (response?.user_summary ??
                    (declined
                      ? "No packet was sent. No change was made."
                      : request
                        ? "Review the packet and approve the handoff."
                        : "Choose a file, recipient and evidence scenario.")))}
            </p>
            {response?.reason_codes.map((code) => (
              <code key={code}>{code}</code>
            ))}
            <ol className="steps">
              {[
                "Proposal prepared",
                "Peer decision validated",
                "Share confirmed",
              ].map((name, index) => {
                const checked = [!!request, !!response, done][index];
                return (
                  <li key={name} className={checked ? "checked" : ""}>
                    <b>{checked ? <Check size={14} /> : index + 1}</b>
                    {name}
                  </li>
                );
              })}
            </ol>
            {receipt && (
              <div className="receipt-card">
                <strong>Receipt · {receipt.result}</strong>
                <details>
                  <summary>View verified receipt</summary>
                  <pre>{JSON.stringify(receipt, null, 2)}</pre>
                </details>
              </div>
            )}
          </section>
          <section className="panel pad access-ledger">
            <h2>
              <Users />
              Workspace access
            </h2>
            <div role="status">
              {shares.length ? (
                <ul>
                  {shares.map((share, i) => (
                    <li key={i} data-grant={share}>
                      {
                        files.find((item) => share.startsWith(item.id + " "))
                          ?.name
                      }{" "}
                      for{" "}
                      {
                        recipients.find((item) => share.endsWith(" " + item.id))
                          ?.name
                      }
                      <small>{share}</small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{empty}</p>
              )}
            </div>
          </section>
        </aside>
      </div>
      <details className="panel trace">
        <summary>
          <Activity size={17} /> Decision trace · {events.length} events
        </summary>
        {events.length ? (
          events.map((event, i) => (
            <p key={i}>
              <time>{event.time}</time> {event.message}
            </p>
          ))
        ) : (
          <p>Prepare a review to start the trace.</p>
        )}
      </details>
      <dialog
        ref={consent}
        aria-label="Peer consent"
        onCancel={(e) => {
          e.preventDefault();
          card.current
            ?.querySelector<HTMLButtonElement>("[data-d=decline]")
            ?.click();
        }}
      >
        <h2>Send the review packet?</h2>
        <p>
          Traceguard receives synthetic IDs, policy, event sequence, hashes and
          times. File contents stay here.
        </p>
        <div ref={card} />
      </dialog>
      <dialog ref={final} aria-label="Final confirmation">
        <h2>Grant access to {person.name}?</h2>
        <p>Share {file.name} in this synthetic workspace.</p>
        <button className="quiet" onClick={() => final.current?.close()}>
          Cancel
        </button>
        <button className="primary" onClick={() => void confirm()}>
          Confirm share
        </button>
      </dialog>
    </Frame>
  );
}
