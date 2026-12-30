"""Run axe on public pages after installing axe-core into .deploy-cache."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(channel="chrome")
    report={}
    def check(name):
        result=page.evaluate("""async()=> {
          const {violations,passes,incomplete}=await axe.run(document,{
            runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}
          });
          return {passes:passes.length,manual:incomplete.map(i=>i.id),
            violations:violations.map(v=>({rule:v.id,elements:v.nodes.map(n=>n.target)}))};
        }""")
        report[name]=result
        print(name,result,flush=True)
    for side in ['task','review']:
        page=browser.new_page()
        page.goto('https://traceguard-'+side+'-eb03.vercel.app/',timeout=60000)
        page.wait_for_function('!!window.__nsweb',timeout=45000)
        page.add_script_tag(path='.deploy-cache/node_modules/axe-core/axe.min.js')
        check(side)
        if side=='task':
            for name in ['Prepare review','Request peer review']:
                page.get_by_role('button',name=name,exact=True).click()
            page.get_by_role('dialog').wait_for()
            page.wait_for_timeout(350)
            check('consent')
            page.get_by_role('button',name='Allow',exact=True).click()
            page.get_by_role('button',name='Confirm synthetic share').wait_for()
            check('allowed')
        page.close()
    browser.close()
    Path('docs/live-proof/accessibility.json').write_text(json.dumps(report,indent=2)+'\n')
    assert not any(v['violations'] for v in report.values())
