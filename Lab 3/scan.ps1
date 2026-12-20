$ErrorActionPreference = 'Stop'
$scan = Join-Path $env:RUNNER_TEMP ('lab3-' + $env:GITHUB_RUN_ID)
New-Item $scan -ItemType Directory -Force | Out-Null
# Read from the local daemon without mounting the Docker socket inside the scanner.
docker save -o "$scan/image.tar" $env:IMAGE
if ($LASTEXITCODE) { exit $LASTEXITCODE }
$trivy = 'aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36'
try {
    docker run --rm -v "${scan}:/scan" -v lab3-trivy-cache:/root/.cache/trivy $trivy image --scanners vuln --severity HIGH,CRITICAL --format json --output /scan/report.json --input /scan/image.tar
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    $report = Get-Content "$scan/report.json" -Raw | ConvertFrom-Json
    $findings = @($report.Results | ForEach-Object { $_.Vulnerabilities } | Where-Object { $_ })
    foreach ($level in 'HIGH','CRITICAL') {
        $count = @($findings | Where-Object Severity -eq $level).Count
        Write-Output "$level=$count"
    }
    docker run --rm -v "${scan}:/scan:ro" $trivy convert --format table --severity CRITICAL --exit-code 1 /scan/report.json
    exit $LASTEXITCODE
} finally { Remove-Item -LiteralPath "$scan/image.tar" -Force }

