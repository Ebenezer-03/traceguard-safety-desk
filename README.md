# Traceguard Safety Desk

A two-site browser demo for reviewing synthetic agent actions. **Task Desk** prepares a file-share proposal and runs a deterministic policy check. **Traceguard Desk** provides an advisory explanation through a separate agent network.

## Run locally

Requires Node.js 22+.

```sh
cd web-demo
npm install
npm run dev
```

Open [Task Desk](http://localhost:5173) and [Traceguard Desk](http://localhost:5174). Run `npm run build` from `web-demo` to build both sites.

## Try the demo

1. **Local policy.** Choose a recipient and evidence scenario, prepare a proposal, and run the local checks. Only a fresh allow result followed by final confirmation can update demo state and create a receipt.
2. **Peer chat.** In Task Desk’s **AI model settings**, configure a hosted provider and a model that supports tool calling. Prepare a proposal with missing evidence, copy its JSON packet, and paste it into Task Desk chat. Ask Traceguard to explain the missing evidence, then respond to the peer consent prompt.

The policy demo needs no model or API key. A hosted provider runs peer chat without downloading or running model weights on your machine.

All files, recipients, and events are synthetic. Peer replies are advisory, and the local policy gate controls execution. The production builds and browser consent flow were verified with the built-in mock. Live-provider behavior remains unverified.

The checked-in peer URL targets localhost. Before deploying, update the peer URL and allowed origin, then regenerate the network files.
