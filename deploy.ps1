$headers = @{
    "Authorization" = "Bearer $env:RENDER_API_KEY"
    "Content-Type" = "application/json"
}

$body = @{
    service = @{
        name = "hollowallet"
        type = "web"
        repo = "https://github.com/Capsterrr/hollowallet"
        branch = "master"
        buildCommand = "npm install && npm run build"
        startCommand = "node server/index.js"
        env = "node"
    }
} | ConvertTo-Json -Depth 5

try {
    $response = Invoke-RestMethod -Uri "https://api.render.com/v1/services" -Headers $headers -Method Post -Body $body
    $response | ConvertTo-Json
} catch {
    Write-Host "Error: $_"
    $_.Exception.Response
}