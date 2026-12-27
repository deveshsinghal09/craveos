param([string]$CursorPath = "cursor")
$ErrorActionPreference = "Stop"
if (Get-Process -Name Cursor -ErrorAction SilentlyContinue) {
  throw "Save your work and fully quit Cursor first. The existing instance cannot inherit this session's token."
}
$cursorExe = (Get-Command $CursorPath -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
$previous = $env:CRAVEOS_MCP_TOKEN
try {
  $profile = @{diet="veg"; city="Bangalore"; allergens=@("peanuts"); budget=500}
  $response = Invoke-RestMethod -Method Post -Uri "https://craveos-api.vercel.app/api/eval/token" -MaximumRedirection 0 -TimeoutSec 30 -ContentType "application/json" -Body ($profile | ConvertTo-Json)
  if ([string]::IsNullOrWhiteSpace($response.token)) {throw "No token issued."}
  $env:CRAVEOS_MCP_TOKEN = $response.token
  Start-Process -FilePath $cursorExe -ArgumentList @("--new-window", ('"' + $PSScriptRoot + '"')) -WorkingDirectory $PSScriptRoot
} finally {
  $env:CRAVEOS_MCP_TOKEN = $previous
}
