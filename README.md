# Traceguard Safety Desk

Task Desk prepares a synthetic file-share proposal. With consent, it sends a bounded packet to the Traceguard Desk read-only action over the browser runtime action bridge. Task Desk validates the returned decision and requires a separate final confirmation before changing its in-memory fixture. Reloading resets the fixture.

## Run locally

Use Node 24. From web-demo run npm install followed by npm run dev. Open http://localhost:5173 for Task Desk and http://localhost:5174 for Traceguard Desk. Use localhost consistently because the bridge checks the caller origin.

Select Avery Chen and Complete event trail. Click Prepare review, Request peer review, approve sending the packet and click Send for review. At ALLOWED there is no receipt. Confirm synthetic share and then Confirm share to commit. Repeat with External address or One event is missing. Declining consent skips the bridge. Optional model chat is separate from this no-key policy flow.

## Verification

From web-demo run node --experimental-strip-types --test scripts/gate.test.mjs. Run npm run build to type-check and bundle both sites. With the two sites running, Chrome installed and Python Playwright available, run python scripts/check_flow.py. It checks five cases and writes screenshots alongside the script. For an alternate build, set VITE_PEER_ORIGIN on the Task Desk build and VITE_TASK_ORIGIN on the Traceguard Desk build. Set TASK_URL and PEER_URL for the browser test. Deployment manifests, peer links and allowed origins also need the deployment URLs before public release.

The demo uses synthetic fixtures. A receipt records local execution. Source labels and hashes rely on the controlled browser fixture. The fixture does not establish contractor roster freshness or production detector effectiveness.
