$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$env:LIVE='1'
$env:PREVIEW='0'
$env:RECORD='0'
$env:PYTHONIOENCODING='utf-8'
$env:TASK_URL='https://traceguard-task-eb03.vercel.app'
$env:PEER_URL='https://traceguard-review-eb03.vercel.app'
$env:PROOF_DIR='docs/live-proof'
function Save-Check([string]$Name,[string[]]$Arguments) {
 $output = & node @Arguments
 if ($LASTEXITCODE -ne 0) {throw "$Name failed"}
 $output | Set-Content -Encoding utf8 "$env:PROOF_DIR/$Name.txt"
 Write-Output "$Name passed"
}
Save-Check 'tests' @('--test','scripts/gate.test.mjs','scripts/policy.test.mjs','scripts/invariants.test.mjs')
Save-Check 'networks' @('scripts/networks.mjs','--production')
Save-Check 'partner' @('scripts/check_partner.mjs',"$env:PEER_URL/traceguard_desk",'--origin',$env:TASK_URL)
Save-Check 'task' @('scripts/check_partner.mjs',"$env:TASK_URL/task_desk",'--origin',$env:PEER_URL)
python scripts/check_flow.py | Tee-Object -Variable evidence
if ($LASTEXITCODE -ne 0) {throw 'Browser verification failed'}
$evidence | Set-Content -Encoding utf8 "$env:PROOF_DIR/results.txt"

python scripts/check_network.py
if ($LASTEXITCODE -ne 0) {throw 'Runtime discovery failed'}
python scripts/accessibility.py
if ($LASTEXITCODE -ne 0) {throw 'Accessibility checks failed'}

python scripts/check_deploy.py
if ($LASTEXITCODE -ne 0) {throw "Public asset verification failed"}
