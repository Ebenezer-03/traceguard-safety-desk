import { useEffect, useState } from "react";

type BootedEngine = { onActionConfirm?: unknown; onConsent?: unknown };

/**
 * Mount the official browser runtime against this site's published network.
 * The runtime owns its provider/key settings and partner consent UI.
 */
export function AgentChat() {
  const [status, setStatus] = useState("Loading the browser agent…");

  useEffect(() => {
    let active = true;
    const originUrl = new URL("/", window.location.href).href;
    const runtimeUrl = new URL("/runtime/index.js", originUrl).href;
    void import(/* @vite-ignore */ runtimeUrl)
      .then((runtime: { boot: (selector: string, options: { originUrl: string; sandboxWorkerUrl: string }) => Promise<{ engine: BootedEngine }> }) =>
        runtime.boot("#task-agent-app", {
          originUrl,
          sandboxWorkerUrl: new URL("/runtime/sandbox-worker.js", window.location.origin).href,
        }),
      )
      .then(() => {
        if (active) setStatus("Agent ready. Add your model provider in settings to start.");
      })
      .catch(() => {
        if (active) setStatus("Agent could not load. The synthetic review controls remain available.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="agent-panel" id="task-agent-app" aria-labelledby="agent-panel-title">
      <div className="agent-panel-heading">
        <div>
          <span className="eyebrow">OPEN AGENTIC WEB</span>
          <h2 id="agent-panel-title">Ask Task Desk</h2>
          <p>{status}</p>
        </div>
        <details className="agent-settings">
          <summary>AI model settings</summary>
          <div data-ns-slot="settings" />
        </details>
      </div>
      <div data-ns-slot="header" />
      <div className="agent-tools"><div data-ns-slot="agents" /></div>
      <div data-ns-slot="chat" />
    </section>
  );
}
