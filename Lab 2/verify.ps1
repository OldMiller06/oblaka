$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    function Dc {
        $result = & docker compose @args
        if ($LASTEXITCODE) { throw "docker compose $($args -join ' ') failed" }
        $result
    }
    Dc up -d --wait --wait-timeout 90
    Dc ps
    $user = Dc exec -T backend whoami
    if ($user -ne 'app') { throw 'Unexpected runtime user' }
    "Backend user: $user"
    $url = 'http://127.0.0.1:18080/api/notes'
    $body = @{content="Volume check $([guid]::NewGuid())"} | ConvertTo-Json
    $saved = (Invoke-RestMethod $url -Method Post -ContentType application/json -Body $body).note
    $old = Dc ps -q db
    "Saved id=$($saved.id) content=$($saved.content)"
    Dc rm -s -f db
    Dc up -d db
    Dc start backend
    Dc restart frontend
    $new = Dc ps -q db
    if (!$new -or $old -eq $new) { throw 'Database container was not replaced' }
    $found = $false
    for ($i=0; $i -lt 40; $i++) {
        try {
            $found = (Invoke-RestMethod $url -TimeoutSec 4).notes | Where-Object { $_.id -eq $saved.id -and $_.content -eq $saved.content }
            if ($found) { break }
        } catch { }
        Start-Sleep -Seconds 1
    }
    if (!$found) { throw 'Saved note missing' }
    "DB container: $old -> $new"
    "Read after recreation: id=$($found.id) content=$($found.content)"
    $ip = docker inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' $new
    $tcp = "require('net').connect(5432,'$ip').on('connect',()=>{console.log('connected');process.exit(0)}).on('error',()=>process.exit(1))"
    Dc exec -T backend node -e $tcp
    foreach ($hostName in 'db',$ip) {
        & docker compose exec -T frontend nc -z -w 2 $hostName 5432
        if ($LASTEXITCODE -ne 1) { throw "Expected blocked TCP probe: $hostName" }
        "frontend -> ${hostName}:5432 blocked (exit 1)"
    }
    Dc ps
} finally { Pop-Location }

