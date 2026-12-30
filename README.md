# Traceguard Safety Desk

[Open Task Desk](https://traceguard-task-eb03.vercel.app/) · [Inspect a packet on Review Desk](https://traceguard-review-eb03.vercel.app/) · [Browser evidence](web-demo/docs/live-proof/) · [Reproduce the checks](web-demo/README.md)

Traceguard shows what happened between an agent proposing a file share and a user granting access. It uses two independent HTTPS origins, synthetic data and an in-memory workspace.

## Try it in one minute

1. In Task Desk choose **Q4 product roadmap**, **Avery Chen** and **Complete event trail**. Select **Prepare review**. Open **Review packet** to see the exact JSON.
2. Choose **Request peer review**. Check the destination on the runtime card. **Allow** sends the packet for a decision. The file remains private.
3. Check **Workspace access** before clicking **Confirm synthetic share**. Check the file and recipient, then choose **Confirm share**. Expand the verified receipt and the decision trace.
4. Use **Reset demo** and confirm. Try **External address** for a denial, then **One event is missing** with Avery for a review. Choose **Decline** on the consent card to skip the peer call entirely.
5. To simulate a peer outage, block only the review site's `/bridge/action-bridge.html` in your browser's network request blocking settings. Remove the block after the test. The automated live test uses this approach.

The core demo needs no model or key. The optional agent chat uses the visitor's chosen provider. Only use synthetic demo data there. Reviews depend on the controlled fixture. A state hash checks consistency within this browser. A modified client or forged event source is outside this demonstration.

[Design and threat model](web-demo/docs/design.md) · [Claims and evidence](web-demo/docs/acceptance.md) · [Submission draft](web-demo/docs/submission.md)

This checkout is the standalone Safety Desk repository. The bundled browser runtime carries its own [license and attribution](web-demo/sites/task-desk/public/runtime/README.md). The earlier ADR research baseline lives outside this checkout. No detector comparison is claimed.
