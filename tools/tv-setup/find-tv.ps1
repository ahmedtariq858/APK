# find-tv.ps1 - finds the TVs on this Wi-Fi/LAN that have ADB turned on.
# Started by find-tv.bat (double-click). Works with Windows PowerShell 5.1 (Windows 10/11).
# Messages are in romanized Bangla because the Windows console cannot draw Bangla letters.

$ErrorActionPreference = 'SilentlyContinue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

Write-Host '============================================================'
Write-Host '  Atithi TV / Rangs Hotel TV - network-e TV khuji'
Write-Host '============================================================'

# ---- adb.exe: this folder, the parent folder, or PATH
$adb = $null
foreach ($p in @("$here\adb.exe", "$here\..\adb.exe")) { if (Test-Path $p) { $adb = (Resolve-Path $p).Path; break } }
if (-not $adb) { $cmd = Get-Command adb.exe; if ($cmd) { $adb = $cmd.Source } }
if (-not $adb) {
  Write-Host '[X] adb.exe paoa jayni. Ei file-gulo platform-tools folder-e rakhun.' -ForegroundColor Red
  exit 1
}

# ---- this laptop's network (the adapter with a default gateway)
$myIp = $null
$cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1
if ($cfg) { $myIp = ($cfg.IPv4Address | Select-Object -First 1).IPAddress }
if (-not $myIp) {
  # Older Windows: read ipconfig
  $line = (ipconfig) | Select-String 'IPv4' | Select-Object -First 1
  if ($line) { $myIp = ($line.ToString() -split ':')[-1].Trim() }
}
if (-not $myIp -or $myIp -notmatch '^\d+\.\d+\.\d+\.\d+$') {
  Write-Host '[X] Laptop kono network-e nei. Wi-Fi ba LAN-e jukto korun.' -ForegroundColor Red
  exit 1
}
$base = ($myIp -split '\.')[0..2] -join '.'
Write-Host "[i] Laptop: $myIp  -  khujchi: $base.1 - $base.254"
Write-Host '[..] Kichu second lagbe...'

# ---- 1) ping every address at once (also fills the ARP table)
$pings = @{}
foreach ($i in 1..254) {
  $ip = "$base.$i"
  if ($ip -eq $myIp) { continue }
  $pings[$ip] = (New-Object System.Net.NetworkInformation.Ping).SendPingAsync($ip, 700)
}
try { [System.Threading.Tasks.Task]::WaitAll([System.Threading.Tasks.Task[]]@($pings.Values), 4000) | Out-Null } catch { }
$alive = @{}
foreach ($k in $pings.Keys) {
  $t = $pings[$k]
  if ($t.Status -eq 'RanToCompletion' -and $t.Result.Status -eq 'Success') { $alive[$k] = $true }
}
# Devices that do not answer ping but are in the ARP table (many TVs)
foreach ($row in (arp -a)) {
  if ($row -match '^\s*(\d+\.\d+\.\d+\.\d+)\s+([0-9a-f-]{17})\s+dynamic') {
    if ($Matches[1].StartsWith("$base.")) { $alive[$Matches[1]] = $true }
  }
}

# ---- 2) which of them have ADB on the classic port 5555
$socks = @{}
foreach ($ip in $alive.Keys) {
  $c = New-Object System.Net.Sockets.TcpClient
  $socks[$ip] = @{ c = $c; t = $c.ConnectAsync($ip, 5555) }
}
Start-Sleep -Milliseconds 1500
$adbIps = @()
foreach ($ip in $socks.Keys) {
  $s = $socks[$ip]
  if ($s.t.Status -eq 'RanToCompletion' -and $s.c.Connected) { $adbIps += $ip }
  $s.c.Close()
}

# ---- 3) TVs with "Wireless debugging" (Android 11+, random port) announce themselves
$wireless = @()
foreach ($l in (& $adb mdns services 2>$null)) {
  if ($l -match '(\d+\.\d+\.\d+\.\d+):(\d+)' -and $l -match '_adb-tls-connect') { $wireless += "$($Matches[1]):$($Matches[2])" }
}

# ---- 4) ask each ADB TV what it is
$rows = @()
foreach ($ip in ($adbIps | Sort-Object { [version]$_ })) {
  $addr = "${ip}:5555"
  $out = & $adb connect $addr 2>&1 | Out-String
  if ($out -notmatch 'connected') {
    $rows += [pscustomobject]@{ Address = $addr; Model = '-'; Android = '-'; App = '-'; Note = 'connect hoyni (TV-te "Allow" chapun)' }
    continue
  }
  $state = (& $adb -s $addr get-state 2>&1 | Out-String).Trim()
  if ($state -ne 'device') {
    $rows += [pscustomobject]@{ Address = $addr; Model = '-'; Android = '-'; App = '-'; Note = 'TV-te "Allow USB debugging" chapun, abar chalan' }
    continue
  }
  $model = (& $adb -s $addr shell getprop ro.product.model 2>$null | Out-String).Trim()
  $brand = (& $adb -s $addr shell getprop ro.product.brand 2>$null | Out-String).Trim()
  $ver = (& $adb -s $addr shell getprop ro.build.version.release 2>$null | Out-String).Trim()
  $pk = (& $adb -s $addr shell pm list packages 2>$null | Out-String)
  $app = @()
  if ($pk -match 'package:com\.atithitv\.launcher\b') { $app += 'Atithi TV' }
  if ($pk -match 'package:com\.rangs\.hotelmode\b') { $app += 'Rangs Hotel TV' }
  if ($pk -match 'package:com\.rangs\.hotellauncher\b') { $app += 'PURATON Rangs app' }
  if (-not $app) { $app = @('nei') }
  $rows += [pscustomobject]@{ Address = $addr; Model = "$brand $model".Trim(); Android = $ver; App = ($app -join ', '); Note = '' }
}

Write-Host ''
Write-Host '------------------ ADB chalu TV (port 5555) ------------------'
if ($rows.Count) { $rows | Format-Table -AutoSize | Out-String -Width 200 | Write-Host }
else { Write-Host '  Kono TV paoa jayni.' }

if ($wireless.Count) {
  Write-Host '------------- Wireless debugging chalu TV (Android 11+) -------------'
  $wireless | Sort-Object -Unique | ForEach-Object { Write-Host "  $_   (prothombar hole: adb pair, tarpor adb connect $_)" }
  Write-Host ''
}

$others = @($alive.Keys | Where-Object { $adbIps -notcontains $_ } | Sort-Object { [version]$_ })
Write-Host "[i] Network-e aro $($others.Count)-ti device ache (phone, laptop, router, ADB bondho TV)."
if ($others.Count -and $others.Count -le 40) { Write-Host ('    ' + ($others -join ', ')) }

# ---- save a list (open in Excel)
if ($rows.Count) {
  $file = Join-Path $here ("tv-list-{0}.csv" -f (Get-Date -Format 'yyyyMMdd-HHmm'))
  $rows | Export-Csv -Path $file -NoTypeInformation -Encoding UTF8
  Write-Host ''
  Write-Host "[OK] Talika save hoyeche: $file"
  Write-Host '     setup-tv.bat / setup-showroom.bat chalale upore lekha Address (jemon 192.168.1.106:5555) din.'
}
Write-Host ''
Write-Host 'TV paoa na gele: TV ar laptop eki Wi-Fi-te ache kina dekhun; TV-te Developer options > USB/Network debugging chalu korun.'
