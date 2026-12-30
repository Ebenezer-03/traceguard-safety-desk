# Running and verifying Traceguard

Use Node 24, Git, Chrome, Python 3.11 or newer and PowerShell 7. Run the commands from web-demo.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:5173 and http://localhost:5174 using that exact host. The bridge allows the specified Task Desk origin. The runtime consent card is required for the demo. An API key is optional for chat.

## Reproduce

```powershell
python -m pip install playwright
npm.cmd install --prefix .deploy-cache --ignore-scripts axe-core@4
npm.cmd test
npm.cmd run check:networks
npm.cmd run build
```

For a local browser run while the development servers are running use `python scripts/check_flow.py`. For the production bundle preview set `$env:PREVIEW='1'` before running that script. Preview intercepts requests using local builds. Remove that variable before any production check.

In a fresh PowerShell session, after the build, use `./scripts/release-check.ps1` to recheck the actual public sites and write results to docs/live-proof. It runs the project network builder, both partner checks, gate tests, browser tests, runtime discovery and an axe scan. The OFFLINE case blocks a single request in the test browser. MALFORMED and TIMEOUT substitute an invalid response and a non-responding test handler in an isolated browser. No public service is disabled.

For the silent recording use LIVE=1, RECORD=1 and a separate PROOF_DIR in the environment, then run scripts/check_flow.py with Python. Trim any browser startup before publication. Supply your own narration and check the challenge rules before submission.

## Deployment

The build compiles Task Desk to sites/task-desk/dist and Review Desk to dist/traceguard-desk. Production origins come from the two checked-in .env.production files or VITE_PEER_ORIGIN and VITE_TASK_ORIGIN environment variables. The post-build script updates hosted network definitions, validates generated bridge assets, and writes Vercel headers. Publish each output folder as a separate static site on the corresponding origin. Vite empties output directories, so keep hosting account links outside build folders.

The runtime was included with the source repository. Its modules are unchanged. The bridge template comes from [agentify-website](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/templates/bridge/action-bridge.html). The partner checker imports the published Task Desk runtime from this checkout. Generated files are built by scripts/build_network.mjs. The published review action accepts short JSON strings, checks a maximum of 8192 UTF-8 bytes and validates the strict [contracts](shared/contracts).
