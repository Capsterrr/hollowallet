# Safe Render deploy trigger for the HOLLO wallet.
# This project requires Docker (bundled Tor daemon) as configured in render.yaml.
# Never create a legacy non-Docker Node service: it would lack Tor and silently run
# an outdated non-Docker runtime.
param(
    [Parameter(Mandatory = $false)]
    [string]$ServiceId,
    [Parameter(Mandatory = $false)]
    [switch]$CreateService
)

if (-not $env:RENDER_API_KEY) {
    throw "RENDER_API_KEY environment variable is required."
}

$headers = @{
    "Authorization" = "Bearer $env:RENDER_API_KEY"
    "Content-Type" = "application/json"
}

if ($CreateService) {
    $body = @{
        name = "hollowallet"
        type = "web"
        runtime = "docker"
        repo = "https://github.com/Capsterrr/hollowallet"
        branch = "master"
        autoDeploy = $true
        envVars = @(
            @{ key = "NODE_ENV"; value = "production" },
            @{ key = "PORT"; value = "10000" },
            @{ key = "TOR_PROXY"; value = "socks5h://127.0.0.1:9050" },
            @{ key = "ALLOWED_ORIGINS"; value = "https://hollowallet.vercel.app" }
        )
    } | ConvertTo-Json -Depth 6

    $service = Invoke-RestMethod -Uri "https://api.render.com/v1/services" -Headers $headers -Method Post -Body $body
    $service | ConvertTo-Json -Depth 6
    exit 0
}

if (-not $ServiceId) {
    throw "Provide -ServiceId <id> to trigger a deploy on the existing Docker service, or pass -CreateService explicitly to create a Docker service."
}

$deploy = Invoke-RestMethod -Uri "https://api.render.com/v1/services/$ServiceId/deploys" -Headers $headers -Method Post -Body "{}"
$deploy | ConvertTo-Json -Depth 6
