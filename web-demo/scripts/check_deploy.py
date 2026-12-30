"""Compare the published application and bridge assets to the exact local builds."""
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen
from concurrent.futures import ThreadPoolExecutor
import time

origins = {
    "sites/task-desk/dist":"https://traceguard-task-eb03.vercel.app",
    "dist/traceguard-desk":"https://traceguard-review-eb03.vercel.app",
}
def verify(pair):
    root, file = pair
    relative = file.relative_to(root).as_posix()
    host = origins[str(root.as_posix())]
    caller = next(origin for origin in origins.values() if origin != host)
    url = host + "/" + (relative if relative != "index.html" else "")
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"Origin":caller}), timeout=20) as res:
                assert res.status == 200, url
                assert res.headers.get("Access-Control-Allow-Origin") == caller, url
                assert res.geturl()==url, url
                remote = res.read()
            break
        except OSError:
            if attempt == 2:
                raise
            time.sleep(1)
    assert remote == file.read_bytes(), "Local and live files differ: " + url
    return {"url":url,"sha256":hashlib.sha256(remote).hexdigest(),"allowed_origin":caller}

files=[]
for folder in origins:
    root=Path(folder)
    for pattern in ("index.html","*.network.json","agent-manifest.json","links.json","bridge/*","*.js","assets/*.js","assets/*.css","runtime/action-transport.js"):
        files.extend((root,f) for f in sorted(root.glob(pattern)) if f.is_file())
assert len(files)>=20
with ThreadPoolExecutor(max_workers=4) as pool:
    checks=list(pool.map(verify, files))
Path("docs/live-proof/deployment.json").write_text(json.dumps(checks,indent=2)+"\n")
print("Byte-identical HTTPS assets with exact peer CORS:",len(checks))
