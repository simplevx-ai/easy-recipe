# 레시피받기.ps1 — 식품안전나라 레시피(약 1,156개)를 받아 앱 자료(data.js)를 만든다.
# 처음 한 번 인증키를 묻고 이 PC(%APPDATA%\DandiRecipe)에만 저장한다. 키는 화면·기록에 찍지 않는다.
# 실행: 레시피받기.vbs 를 두 번 클릭 (또는 powershell -ExecutionPolicy Bypass -File 레시피받기.ps1 [-NewKey])
param([switch]$NewKey)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName Microsoft.VisualBasic
Add-Type -AssemblyName System.Windows.Forms
$here = $PSScriptRoot
$root = Split-Path $here
$data = Join-Path $root 'data'
$keyDir = Join-Path $env:APPDATA 'DandiRecipe'
$keyFile = Join-Path $keyDir 'foodsafety_key.txt'
function Say($t, $icon = 'Information') { [System.Windows.Forms.MessageBox]::Show($t, '쉬운 레시피 · 레시피 받기', 'OK', $icon) | Out-Null }

$key = ''
if (-not $NewKey -and (Test-Path $keyFile)) { $key = (Get-Content $keyFile -Raw).Trim() }
if (-not $key) {
  $key = [Microsoft.VisualBasic.Interaction]::InputBox("식품안전나라 Open API 인증키를 붙여 넣어 주세요.`n`n(키는 이 PC에만 저장됩니다)", '쉬운 레시피 · 인증키 넣기', '').Trim()
  if (-not $key) { Say '키를 넣지 않아 그만둡니다.' 'Warning'; exit 1 }
  if ($key -notmatch '^[A-Za-z0-9]+$') { Say '키 모양이 이상합니다. 영문·숫자만 있어야 합니다. 다시 실행해 주세요.' 'Warning'; exit 1 }
  New-Item -ItemType Directory -Force $keyDir | Out-Null
  Set-Content -Path $keyFile -Value $key -Encoding ASCII
}

$wc = New-Object System.Net.WebClient
$wc.Encoding = [Text.Encoding]::UTF8
try {
  $base = "https://openapi.foodsafetykorea.go.kr/api/$key/COOKRCP01/json"
  $first = $wc.DownloadString("$base/1/1") | ConvertFrom-Json
  $code = $first.COOKRCP01.RESULT.CODE
  if ($code -and $code -ne 'INFO-000') {
    Remove-Item $keyFile -ErrorAction SilentlyContinue
    Say ("식품안전나라가 거절했습니다 (" + $code + "). 키가 맞는지, 'COOKRCP01 조리식품의 레시피 DB' 사용 신청이 승인됐는지 확인해 주세요.`n다시 실행하면 키를 새로 묻습니다.") 'Warning'; exit 1
  }
  $total = [int]$first.COOKRCP01.total_count
  Get-ChildItem $data -Filter 'raw_*.json' | Where-Object { $_.Name -match '^raw_\d+\.json$' } | Remove-Item
  $page = 0
  for ($s = 1; $s -le $total; $s += 1000) {
    $e = [Math]::Min($s + 999, $total); $page++
    $txt = $wc.DownloadString("$base/$s/$e")
    [IO.File]::WriteAllText((Join-Path $data "raw_$page.json"), $txt, (New-Object Text.UTF8Encoding($false)))
  }
} catch {
  Say ("받는 중 문제가 생겼습니다: " + ($_.Exception.Message -replace [regex]::Escape($key), '***')) 'Error'; exit 1
}

$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
  $out = & node (Join-Path $here 'build-data.mjs') 2>&1
  Say ("레시피 $total 개를 받아 앱 자료를 만들었습니다.`n" + ($out -join ' '))
} else {
  Say "레시피 $total 개를 받았습니다. (앱 자료 만들기는 Node가 필요합니다)"
}
