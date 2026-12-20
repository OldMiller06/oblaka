$ErrorActionPreference = 'Stop'
# Bind mounts must survive checkout cleanup on subsequent runs.
$deploy = Join-Path $env:RUNNER_TEMP 'CloudNotesLab3'
New-Item $deploy -ItemType Directory -Force | Out-Null
Copy-Item "$PSScriptRoot/compose.yml","$PSScriptRoot/../Lab 0/db/init.sql" $deploy -Force
Push-Location $deploy
try {
    if (!(Test-Path .env)) {
        ('DB_PASSWORD=' + [guid]::NewGuid().ToString('N')) | Set-Content .env
    }
    docker compose up -d --wait --wait-timeout 90
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    docker compose ps
} finally { Pop-Location }


