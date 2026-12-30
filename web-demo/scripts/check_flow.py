"""Exercise the real two-origin UI. PREVIEW=1 serves built files inside Chrome only."""
import hashlib
import json
from playwright.sync_api import Error as BrowserError
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect

live = os.getenv("LIVE") == "1"
preview = os.getenv("PREVIEW") == "1"
task = os.getenv("TASK_URL", "https://traceguard-task-eb03.vercel.app" if live or preview else "http://localhost:5173")
peer = os.getenv("PEER_URL", "https://traceguard-review-eb03.vercel.app" if live or preview else "http://localhost:5174")
bridge = peer + "/bridge/action-bridge.html"
out = Path(os.getenv("PROOF_DIR", "docs/live-proof" if live and not preview else ".deploy-cache/proof"))
out.mkdir(parents=True,exist_ok=True)
record = os.getenv("RECORD") == "1"
cases = ["allow","deny","gap","decline","offline"]
if not record:
    cases.extend(["malformed","timeout","mobile","keyboard"])

def preview_route(route):
    url = urlparse(route.request.url)
    folder = {urlparse(task).netloc:"sites/task-desk/dist",urlparse(peer).netloc:"dist/traceguard-desk"}.get(url.netloc)
    if not folder:
        return route.abort()
    path = Path(folder)/(url.path.lstrip("/") or "index.html")
    if not path.is_file() or not path.resolve().is_relative_to(Path(folder).resolve()):
        return route.fulfill(status=404,body="missing")
    route.fulfill(path=str(path),content_type="text/javascript" if path.suffix in (".mjs",".js") else None)

def run(page,case):
    urls=[]
    errors=[]
    page.on("request",lambda r: urls.append(r.url))
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.set_default_timeout(50000)
    for attempt in range(3):
        try:
            page.goto(task,wait_until="domcontentloaded",timeout=60000)
            break
        except BrowserError as exc:
            if not any(x in str(exc) for x in ("ERR_NETWORK_CHANGED","chrome-error://chromewebdata/")) or attempt == 2:
                raise
            print("Network changed before proposal; reopening page",flush=True)
            page.wait_for_timeout(1800)
    page.locator("fieldset").wait_for()
    if case=="offline":
        page.route(bridge,lambda route:route.abort())
    if case in ("malformed","timeout"):
        body="async()=>({decision:'allow'})" if case=="malformed" else "()=>new Promise(()=>{})"
        page.route(peer+"/bridge/bridge-actions.js",lambda route:route.fulfill(
            content_type="text/javascript",body="export function registerActions(a){a.register({name:'review_request',description:'test',effect:'read',availability:'bridge',callerOrigins:["+json.dumps(task)+"],inputSchema:{type:'object',properties:{packet:{type:'string'}}},execute:"+body+"})}"))
    def click(name):
        button=page.get_by_role("button",name=name,exact=True)
        if record:
            button.scroll_into_view_if_needed()
            page.wait_for_timeout(2300)
        if case=="keyboard":
            expect(button).to_be_enabled(timeout=15000)
            for _ in range(30):
                if button.evaluate("(el)=>el===document.activeElement"):
                    break
                page.keyboard.press("Tab")
            expect(button).to_be_focused()
            page.keyboard.press("Enter")
        else:
            button.click()
    page.locator("fieldset select").nth(1).select_option("unknown-recipient" if case=="deny" else "demo-recipient-01")
    page.locator("fieldset select").nth(2).select_option("missing-evidence" if case=="gap" else "complete")
    click("Prepare review")
    click("Request peer review")
    expect(page.get_by_role("dialog")).to_be_visible()
    assert bridge not in urls
    if case=="allow":
        page.screenshot(path=out/"consent.png",animations="disabled")
    if case=="decline":
        click("Decline")
        assert bridge not in urls
    else:
        click("Allow")
    expected={"deny":"DENIED","gap":"NEEDS REVIEW","decline":"DECLINED","offline":"UNAVAILABLE","timeout":"UNAVAILABLE","malformed":"UNAVAILABLE"}.get(case,"ALLOWED")
    expect(page.locator(".status-tag")).to_have_text(expected,timeout=18000)
    assert urls.count(bridge)==int(case!="decline")
    assert page.locator(".receipt-card").count()==0
    assert "No synthetic shares" in page.locator(".access-ledger").inner_text()
    if expected=="ALLOWED":
        click("Confirm synthetic share")
        assert page.locator(".receipt-card").count()==0
        click("Confirm share")
        expect(page.locator(".status-tag")).to_have_text("EXECUTED")
        receipt=json.loads(page.locator(".receipt-card pre").text_content())
        shares=[row.get_attribute("data-grant") for row in page.locator(".access-ledger li").all()]
        assert shares==["synthetic-roadmap → demo-recipient-01"]
        encoded=json.dumps({"shared":shares},ensure_ascii=False,separators=(",",":")).encode()
        assert receipt["state_hash"]=="sha256:"+hashlib.sha256(encoded).hexdigest()
        assert receipt["result"]=="committed"
        assert page.locator(".receipt-card").count()==1
    else:
        assert page.get_by_role("button",name="Confirm synthetic share").count()==0
        assert "Executor called" not in page.locator(".trace").text_content()
    if case=="mobile":
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.evaluate("getComputedStyle(document.querySelector('.receipt-card')).animationName")=="none"
    if record:
        page.locator(".access-ledger").scroll_into_view_if_needed()
        page.wait_for_timeout(6300)
    page.screenshot(path=out/(case+".png"),full_page=True,animations="disabled")
    assert not errors,errors
    print(case,page.locator(".status-tag").inner_text(),"grants",page.locator(".access-ledger li").count(),"receipts",page.locator(".receipt-card").count(),"bridge requests",urls.count(bridge),flush=True)
    if case=="keyboard":
        page.once("dialog",lambda d:d.accept())
        click("Reset demo")
        expect(page.locator(".status-tag")).to_have_text("DRAFT")
        assert not page.locator(".access-ledger li").count()
        print("keyboard reset PASS",flush=True)


with sync_playwright() as p:
    browser=p.chromium.launch(channel="chrome")
    print("Preview" if preview else "Browser",browser.version,task,bridge,flush=True)
    if record:
        recorded=browser.new_page(viewport={"width":1280,"height":900},record_video_dir=str(out),record_video_size={"width":1280,"height":900})
    for case in cases:
        page=recorded if record else browser.new_page(viewport={"width":390,"height":844} if case=="mobile" else {"width":1366,"height":960}, reduced_motion="reduce" if case=="mobile" else "no-preference")
        if preview:
            page.route("**/*",preview_route)
        try:
            run(page,case)
        except Exception:
            print("Errors:",page.locator(".agent-panel").text_content()[:230].encode("ascii","replace"));print(case,page.locator("body").inner_text()[-1200:].encode("ascii","replace"),flush=True)
            page.screenshot(path="failure.png",full_page=True)
            raise
        if not record:
            page.close()
    if record:
        video=recorded.video
        recorded.close()
        video.save_as(out/"walkthrough.webm")
        video.delete()
    other=browser.new_page()
    if preview:
        other.route("**/*",preview_route)
    other.goto(peer)
    other.get_by_role("button",name="Load fresh example").click()
    other.get_by_role("button",name="Review packet").click()
    expect(other.locator(".status-tag")).to_have_text("ALLOW")
    other.screenshot(path=out/"review-desk.png",full_page=True)
    print("Standalone peer example PASS")
    browser.close()
