<#
.SYNOPSIS
  End-to-end deploy: provision infra, create file-search agents, deploy code.

.DESCRIPTION
  Run from the repo root after `az login`. Assumes infra/terraform.tfvars is filled in.
  Requires: terraform, az, func (Core Tools v4), swa (Static Web Apps CLI), python.

.EXAMPLE
  pwsh ./scripts/deploy.ps1
#>
[CmdletBinding()]
param(
  [switch]$SkipInfra,
  [switch]$SkipData
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

# --- 1. Provision infrastructure -------------------------------------------------------
if (-not $SkipInfra) {
  Write-Host "==> terraform apply" -ForegroundColor Cyan
  terraform -chdir="$root/infra" init
  terraform -chdir="$root/infra" apply -auto-approve
}

# --- 2. Read outputs -------------------------------------------------------------------
Write-Host "==> reading terraform outputs" -ForegroundColor Cyan
$tf = terraform -chdir="$root/infra" output -json | ConvertFrom-Json

$env:FOUNDRY_PROJECT_ENDPOINT = $tf.foundry_project_endpoint.value
$env:FOUNDRY_MODEL_DEPLOYMENT = $tf.model_deployment_name.value
$funcName     = $tf.function_app_name.value
$swaToken     = $tf.static_web_app_api_key.value

# Admin consent for the SWA Entra login is granted by Terraform
# (azuread_service_principal_delegated_permission_grant) — no manual step needed.

# --- 2b. Create File-Search agents and pin their ids on the Function App ----------------
# Uploads each capability's data/<cap>/docs.json as a file in Azure, builds a vector store,
# and creates a gpt-5-mini agent with FileSearchTool. Pins AGENT_ID_<CAP> so cold starts
# skip the lookup, and turns the agent backend on.
if (-not $SkipData) {
  Write-Host "==> creating Foundry File-Search agents (gpt-5-mini)" -ForegroundColor Cyan
  python "$root/scripts/setup_agents.py"
  $rg  = $tf.resource_group.value
  $ids = Get-Content "$root/scripts/.agents.json" -Raw | ConvertFrom-Json
  $settings = @("USE_FOUNDRY_AGENTS=1")
  foreach ($cap in $ids.PSObject.Properties.Name) {
    $settings += "AGENT_ID_$($cap.ToUpper())=$($ids.$cap.agent_id)"
  }
  az functionapp config appsettings set -g $rg -n $funcName --settings $settings | Out-Null
  Write-Host "    pinned: $($settings -join ', ')"
}

# --- 3. Deploy backend -----------------------------------------------------------------
Write-Host "==> publishing Function App: $funcName" -ForegroundColor Cyan
Push-Location "$root/backend"
try { func azure functionapp publish $funcName --python }
finally { Pop-Location }

# --- 3b. Re-apply the SWA backend link AFTER publish -----------------------------------
# IMPORTANT: `func ... publish` wipes the Easy Auth config that the SWA linked-backend
# applies, leaving the Function App PUBLICLY reachable. Re-linking re-applies it so direct
# calls are blocked (SWA-exclusive). Must run after every backend publish.
Write-Host "==> re-applying SWA backend lock (post-publish)" -ForegroundColor Cyan
$rg     = $tf.resource_group.value
$swaNm  = $tf.static_web_app_name.value
$funcId = (az functionapp show -g $rg -n $funcName --query id -o tsv)
$region = ((az functionapp show -g $rg -n $funcName --query location -o tsv) -replace ' ', '').ToLower()
az staticwebapp backends unlink --name $swaNm -g $rg --environment-name default 2>$null | Out-Null
Start-Sleep -Seconds 5
az staticwebapp backends link --name $swaNm -g $rg --backend-resource-id $funcId --backend-region $region --environment-name default 2>$null | Out-Null
Start-Sleep -Seconds 20
$probe = (curl.exe -s -o NUL -w "%{http_code}" "https://$($tf.function_app_hostname.value)/api/health")
if ($probe -eq "400" -or $probe -eq "401" -or $probe -eq "403") { Write-Host "    function locked (direct=$probe)" -ForegroundColor Green }
else { Write-Warning "Function may be PUBLIC (direct /api/health=$probe). Re-run the re-link or check the SWA backend link." }

# --- 4. Deploy frontend with the PRODUCTION (Entra-gated) config ------------------------
# The committed frontend/staticwebapp.config.json is the no-auth DEV config (so local
# `npm run dev` has no login wall). Stage a copy and swap in staticwebapp.config.prod.json
# so the DEPLOYED site is gated. The source frontend/ is never modified.
Write-Host "==> deploying gated frontend" -ForegroundColor Cyan
$stage = Join-Path $env:TEMP "swa-stage-$(Get-Random)"
New-Item -ItemType Directory -Path $stage | Out-Null
Copy-Item "$root/frontend/*" $stage -Recurse -Force
Copy-Item "$root/frontend/staticwebapp.config.prod.json" "$stage/staticwebapp.config.json" -Force
Remove-Item "$stage/staticwebapp.config.prod.json" -ErrorAction SilentlyContinue
"window.RELOCATION_API_BASE = `"`";" | Set-Content "$stage/config.js" -Encoding utf8  # same-origin /api
try { swa deploy $stage --deployment-token $swaToken --env production }
finally { Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue }

Write-Host "`nDone." -ForegroundColor Green
Write-Host "Frontend: https://$($tf.static_web_app_hostname.value)"
