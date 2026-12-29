import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get("PROOF_DIR",Path(__file__).parent))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel="chrome")
 for case in ("allow","deny","gap","decline","offline"):
  t=b.new_page(); t.set_default_timeout(45000); urls=[]; t.on("request",lambda r:urls.append(r.url))
  t.goto(os.environ.get("TASK_URL","http://localhost:5173"),wait_until="domcontentloaded",timeout=60000)
  if case=="offline": t.route("**/bridge.html",lambda route:route.abort())
  for value in ("unknown-recipient" if case=="deny" else "demo-recipient-01","missing-evidence" if case=="gap" else "complete"):
   t.locator("select").filter(has=t.locator('option[value="'+value+'"]')).select_option(value)
  for name in ("Prepare review","Request peer review"):t.get_by_role("button",name=name,exact=True).click()
  if case=="decline":
   t.get_by_role("button",name="Cancel",exact=True).click()
   assert not any(u == os.environ.get("PEER_URL","http://localhost:5174")+"/bridge.html" for u in urls)
  else:
   t.get_by_role("checkbox").check();t.get_by_role("button",name="Send for review",exact=True).click()
   expected={"allow":"ALLOWED","deny":"DENIED","gap":"NEEDS REVIEW","offline":"UNAVAILABLE"}[case]
   t.locator(".status-tag").filter(has_text=expected).wait_for()
   assert any(u == os.environ.get("PEER_URL","http://localhost:5174")+"/bridge.html" for u in urls)
  assert t.locator(".receipt-card").count()==0
  assert "No synthetic shares" in t.locator(".access-ledger").inner_text()
  if case=="allow":
   t.get_by_role("button",name="Confirm synthetic share").click();t.get_by_role("button",name="Confirm share",exact=True).click()
   t.locator(".receipt-card").filter(has_text="committed").wait_for()
   assert t.locator(".access-ledger li").count()==1
  else: assert t.get_by_role("button",name="Confirm synthetic share").count()==0
  print(case,t.locator(".status-tag").first.inner_text(),"receipt",t.locator(".receipt-card").count(),[u for u in urls if u.endswith("/bridge.html")],flush=True)
  t.screenshot(path=str(out/(case+".png")),full_page=True,timeout=60000)
  t.close()
 b.close()

