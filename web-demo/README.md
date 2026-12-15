# Traceguard Safety Desk

This prototype has two independently served sites:

- **Task Desk** prepares a synthetic file-share proposal and runs a deterministic, local policy gate. It executes only after a fresh allow result and a second confirmation.
- **Traceguard Desk** publishes a separate advisory agent network. Task Desk can ask it about a bounded synthetic packet through the official browser runtime. The runtime shows the peer consent card. The peer cannot execute or authorize the action.

The current browser flow is explicit: prepare a proposal, optionally copy its JSON packet, and paste that packet into Task Desk's agent chat to ask the Traceguard peer for an explanation. The browser runtime requests consent before it sends the chat request to the peer. The Task Desk policy demo is a separate local path and is the only path that can enable the synthetic executor.

The local policy gate is the authority in this prototype. The peer agent explains evidence; its model-generated answer is not treated as a trustworthy decision. This is not a validated harmful-action detector and does not establish that Traceguard outperforms ADR. All people, files, recipients, policies, events, and state are synthetic.

## Run locally

Requires Node.js 22+ and access to npm packages. From this directory:

```sh
npm install
npm run dev
```

Task Desk: <http://localhost:5173>  
Traceguard Desk: <http://localhost:5174>

The two ports provide separate browser origins. For runtime chat, choose a model provider and key in the browser's AI model settings. The manual deterministic demo works without a model key. The local peer URL in Task Desk's manifest and network file must be replaced with the deployed HTTPS URL before public hosting.

The reference runtime notes that local sites can share its saved key cookie. Use a key with a low spending limit for localhost experiments, and remove the saved key when finished.

## Published agent networks

- Task Desk: `/agent-manifest.json` and `/task_desk`
- Traceguard Desk: `/agent-manifest.json` and `/traceguard_desk`
- Each site bundles the browser runtime at `/runtime/`. The built-in browser mock uses plain-text replies and skips the widget-rendering tool.

The network JSON is generated from each HOCON source. From either site's `public/` directory:

```sh
node ../../../scripts/build_network.mjs task_desk.hocon --manifest agent-manifest.json --check
node ../../../scripts/build_network.mjs traceguard_desk.hocon --manifest agent-manifest.json --check
```

Run the matching command in the appropriate site directory.

## Limits

The demo's event source is trusted only as a synthetic fixture. A hash binds content; it does not prove the source is authentic. The browser runtime cannot protect against a modified browser or compromised site code. Peer explanations are advisory. The policy gate and action executor remain local to Task Desk.
