"""Exercise runtime consent, discovery and a read-only registered tool on live origins."""
from playwright.sync_api import sync_playwright
import json
from pathlib import Path

task="https://traceguard-task-eb03.vercel.app"
peer="https://traceguard-review-eb03.vercel.app"
out=Path("docs/live-proof")
with sync_playwright() as p:
    browser=p.chromium.launch(channel="chrome")
    page=browser.new_page()
    requests=[]
    page.on("request",lambda r: requests.append(r) if r.url.startswith(peer+"/") else None)
    page.goto(task,wait_until="domcontentloaded")
    page.wait_for_function("window.__nsweb?.engine?.onConsent !== undefined",timeout=50000)
    page.locator("details.agent > summary").click()
    page.evaluate("""origin=>{
      const engine=window.__nsweb.engine;
      window.networkCheck=(async()=>{
        const answer=await engine.requestConsent({peerLabel:"Traceguard Review Desk",peerOrigin:origin,requestText:"Read public demo policy"});
        if(answer!=="allow") throw Error("Consent declined");
        const session=await engine.resolveRemote(origin+"/traceguard_desk",[],null,engine.top.manifest);
        const catalog=engine.actions.catalog({base:session.base,network:session.network.name});
        const action=catalog.find(item=>item.name==="get_policy");
        if(!action || action.effect!=="read")throw Error("No registered peer read");
        const policy=await engine.actions.entries.get(action.ref).execute({}, {requestId:crypto.randomUUID()});
        return {network:session.network.name,actions:catalog.map(item=>item.name),policy};
      })();
    }""",peer)
    page.locator('.ns-consent button[data-d="allow"]').wait_for()
    assert not requests
    page.locator('.ns-consent button[data-d="allow"]').click()
    result=page.evaluate("window.networkCheck")
    assert result["network"]=="traceguard_desk"
    assert result["policy"]["policy_id"]=="demo-share-policy-v1"
    assert "review_request" in result["actions"]
    assert all("authorization" not in r.all_headers() for r in requests)
    assert any(r.url.endswith("traceguard_desk.network.json") for r in requests)
    result.update({"peer_requests_before_consent":0,"authorization_headers_in_no_key_run":0,
                   "requests":[r.url for r in requests]})
    print(json.dumps(result,indent=2))
    (out/"runtime.json").write_text(json.dumps(result,indent=2)+"\n")
    browser.close()
