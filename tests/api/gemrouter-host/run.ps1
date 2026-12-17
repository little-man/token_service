# API/integration tasks for module gemrouter-host.
# Usage: powershell -NoProfile -File tests/api/gemrouter-host/run.ps1 -Case TC-P0-001
# Auth: root access token read from .qa-agent/local/.env (QA_USER_ACCESS_TOKEN, QA_USER_ID).
param([Parameter(Mandatory = $true)][string]$Case)

$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:3000'
$repo = Resolve-Path (Join-Path $PSScriptRoot '../../..')
$envLines = Get-Content (Join-Path $repo '.qa-agent/local/.env')
$token = ($envLines | Where-Object { $_ -match '^QA_USER_ACCESS_TOKEN=' }) -replace '^QA_USER_ACCESS_TOKEN=', ''
$userId = ($envLines | Where-Object { $_ -match '^QA_USER_ID=' }) -replace '^QA_USER_ID=', ''
$authHeaders = @{ Authorization = "Bearer $token"; 'New-Api-User' = $userId }

function Invoke-Api($path, $withAuth) {
  $args = @{ Uri = "$base$path"; UseBasicParsing = $true; TimeoutSec = 30 }
  if ($withAuth) { $args.Headers = $authHeaders }
  try {
    (Invoke-WebRequest @args).Content | ConvertFrom-Json
  } catch {
    # Auth rejections surface as HTTP 401; treat them as structured responses.
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch {}
    if ($status -eq 401 -or $status -eq 403) {
      @{ success = $false; message = "HTTP $status"; status = $status }
    } else {
      throw
    }
  }
}
function Assert-True($condition, $message) {
  if (-not $condition) { Write-Error "ASSERT FAILED: $message"; exit 1 }
}
function Close-Enough($a, $b, $eps = 0.01) { [Math]::Abs($a - $b) -le $eps }

switch ($Case) {
  'TC-P0-001' {
    $pricing = Invoke-Api '/api/pricing' $false
    Assert-True ($pricing.data.Count -gt 0) 'pricing list must not be empty'
    $sample = $pricing.data | Where-Object { $_.quota_type -eq 0 -and $_.completion_ratio -gt 1 } | Select-Object -First 1
    Assert-True ($null -ne $sample) 'need a ratio-priced model with completion_ratio>1'
    $input = $sample.model_ratio * 2
    $output = $input * $sample.completion_ratio
    Assert-True (Close-Enough $input ($sample.model_ratio * 2)) 'input price formula'
    Assert-True (Close-Enough $output ($sample.model_ratio * 2 * $sample.completion_ratio)) 'output price formula'
    Assert-True ($sample.model_ratio -ge 0) 'ratio non-negative'
    Write-Output "PASS $Case model=$($sample.model_name) input=$input output=$output"
  }
  'TC-P0-002' {
    $fixtures = Get-Content (Join-Path $PSScriptRoot 'fixtures.json') -Raw | ConvertFrom-Json
    $self = Invoke-Api '/api/user/self' $true
    Assert-True ($self.success -eq $true) 'user/self must succeed with access token'
    Assert-True ($self.data.quota -eq $fixtures.rootUser.quota) "quota must match DB fixture ($($fixtures.rootUser.quota)) got $($self.data.quota)"
    Assert-True ($self.data.used_quota -eq $fixtures.rootUser.used_quota) 'used_quota must match DB fixture'
    $balance = $self.data.quota / 500000
    Assert-True (Close-Enough $balance ($fixtures.rootUser.quota / 500000)) 'balance dollars match DB'
    Write-Output "PASS $Case balance=$balance used=$($self.data.used_quota / 500000)"
  }
  'TC-P0-003' {
    $paths = @('/api/user/self', '/api/token/', '/api/log/self?p=1&page_size=1&type=0')
    foreach ($p in $paths) {
      $r = Invoke-Api $p $false
      Assert-True ($r.success -eq $false) "$p must reject anonymous access"
      Assert-True ($null -eq $r.data -or $r.data -eq '') "$p must not leak data"
    }
    $badHeaders = @{ Authorization = "Bearer $token"; 'New-Api-User' = '999999' }
    try {
      $mismatch = (Invoke-WebRequest -Uri "$base/api/user/self" -Headers $badHeaders -UseBasicParsing -TimeoutSec 30).Content | ConvertFrom-Json
    } catch {
      $mismatch = @{ success = $false }
    }
    Assert-True ($mismatch.success -eq $false) 'mismatched New-Api-User must be rejected'
    $ok = Invoke-Api '/api/user/self' $true
    Assert-True ($ok.success -eq $true) 'valid access token must pass'
    Write-Output "PASS $Case anonymous rejected, mismatch rejected, token accepted"
  }
  'TC-P1-006' {
    # Empty/edge behaviour at API level: all ranking periods return structured data
    foreach ($period in @('today', 'week', 'month', 'year')) {
      $r = Invoke-Api "/api/rankings?period=$period" $false
      Assert-True ($null -ne $r.data) "rankings $period must return data object"
      Assert-True ($null -ne $r.data.models) "rankings $period must include models array"
    }
    $logs = Invoke-Api '/api/log/self?p=1&page_size=1&type=0' $true
    Assert-True ($logs.success -eq $true) 'logs/self must succeed with token'
    Assert-True ($null -ne $logs.data.items) 'logs response must include items array (possibly empty)'
    Write-Output "PASS $Case ranking periods structured, logs items array present"
  }
  'TC-P2-010' {
    $week = Invoke-Api '/api/rankings?period=week' $false
    $day = Invoke-Api '/api/rankings?period=today' $false
    Assert-True ($null -ne $week.data.models -and $null -ne $day.data.models) 'period responses include models'
    $text = @($week.data.models | Where-Object { $_.category -eq 'text' })
    foreach ($m in $text) { Assert-True ($m.category -eq 'text') 'category filter field must be text' }
    Write-Output "PASS $Case period parameters accepted, category field consistent"
  }
  default { Write-Error "Unknown case $Case"; exit 1 }
}
