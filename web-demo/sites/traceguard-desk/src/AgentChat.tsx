import { useEffect, useState } from "react";
import "../traceguard-desk.css";

export function AgentChat() {
  const [status, setStatus] = useState("Loading the browser agent…");

  useEffect(() => {
    let active = true;
    const originUrl = new URL("/", window.location.href).href;
    const runtimeUrl = new URL("/runtime/index.js", originUrl).href;
    void import(/* @vite-ignore */ runtimeUrl)
      .then((runtime: { boot: (selector: string, options: { originUrl: string; sandboxWorkerUrl: string }) => Promise<unknown> }) =>
        runtime.boot("#traceguard-agent-app", {
          originUrl,
          sandboxWorkerUrl: new URL("/runtime/sandbox-worker.js", window.location.origin).href,
        }),
      )
      .then(() => {
        if (active) setStatus("Agent ready. Add your model provider in settings to start.");
      })
      .catch(() => {
        if (active) setStatus("Agent could not load. Review notes remain available below.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="agent-panel" id="traceguard-agent-app">
      <div className="agent-panel-heading">
        <div>
          <span className="eyebrow">OPEN AGENTIC WEB</span>
          <h2>Ask Traceguard about the evidence</h2>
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
