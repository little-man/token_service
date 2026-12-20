<#
  Copyright (c) 2026 TokenBerth
  Project: token-factory

  Refresh this repository's git config http.curloptResolve via DoH.
  Purpose: bypass local DNS hijacking of github.com (resolves to 30.18.0.0)
  which causes git fetch/push connections to be reset.

  Usage:
    powershell -ExecutionPolicy Bypass -File bin\refresh-github-ip.ps1
    powershell -ExecutionPolicy Bypass -File bin\refresh-github-ip.ps1 -DryRun  # probe only
#>
param([switch]$DryRun)

$ErrorActionPreference = 'Stop'

$repo = ((git rev-parse --show-toplevel) -join '').Trim()
if (-not $repo) { throw 'Not inside a git repository' }

$dohUrls = @(
  'https://dns.alidns.com/resolve?name=github.com&type=A',
  'https://doh.pub/resolve?name=github.com&type=A'
)

$ips = @()
foreach ($url in $dohUrls) {
  try {
    $resp = Invoke-RestMethod -Uri $url -TimeoutSec 8
    $ips += @($resp.Answer | Where-Object { $_.type -eq 1 } | ForEach-Object { $_.data })
    if ($ips.Count -gt 0) { break }
  } catch { }
}
if ($ips.Count -eq 0) { throw 'DoH resolve for github.com failed' }

# Fallback candidates: DoH may return an IP that is blocked on this network.
$fallbackIps = @(
  '20.205.243.166',
  '20.247.166.64',
  '57.155.223.240',
  '140.82.112.3',
  '140.82.113.3',
  '140.82.114.3'
)
$candidates = @($ips + $fallbackIps | Select-Object -Unique)

$usable = $null
foreach ($ip in $candidates) {
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $code = curl.exe -sS -o NUL --max-time 6 --resolve "github.com:443:$ip" -w '%{http_code}' https://github.com 2>$null
    $ok = ($LASTEXITCODE -eq 0 -and "$code" -eq '200')
  } catch {
    $ok = $false
  } finally {
    $ErrorActionPreference = $prevEap
  }
  if ($ok) { $usable = $ip; break }
}
if (-not $usable) { throw "No usable github.com IP $($candidates -join ', ')" }

if ($DryRun) {
  Write-Host "[dry-run] usable IP: $usable (candidates: $($candidates -join ', '))"
  exit 0
}

git -C $repo config --local http.curloptResolve "github.com:443:$usable"
Write-Host "http.curloptResolve = github.com:443:$usable"
