<# : StackQuest for Windows. Double-click to open its menu. It needs Docker Desktop and installs nothing else.
@echo off
title StackQuest
set "STACKQUEST_SELF=%~f0"
set "STACKQUEST_ACTION=%~1"
powershell -NoProfile -Command "& ([scriptblock]::Create([IO.File]::ReadAllText($env:STACKQUEST_SELF)))"
exit /b %errorlevel%
#>
# From here on it is PowerShell. "StackQuest.cmd play", "download", "update" and "stop" skip the menu.
$ErrorActionPreference = 'Continue'
$image = 'ghcr.io/echrls/stackquest-labs'
$name = 'stackquest'
$copies = Join-Path $HOME 'StackQuest'
$desktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'

function Write-Problem($text) { Write-Host "`n  $text" -ForegroundColor Yellow }
function Write-Good($text) { Write-Host "`n  $text" -ForegroundColor Green }
function Test-Docker { docker info *> $null; $LASTEXITCODE -eq 0 }
function Test-Image($ref) { docker image inspect $ref *> $null; $LASTEXITCODE -eq 0 }
# Start-Process leaves the console to Docker, which draws its progress there.
function Get-Image($ref) { (Start-Process docker -ArgumentList 'pull', $ref -NoNewWindow -Wait -PassThru).ExitCode -eq 0 }

# Leaves Docker running, or explains what is missing.
function Start-Docker {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        if (Test-Path $desktop) { $env:Path += ';' + (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin') }
        else {
            Write-Problem 'Docker Desktop is not installed. StackQuest needs it, and it is free for personal use.'
            Write-Host '  Install it from the page that opens now, restart the computer if it asks, and open StackQuest again.'
            if (-not $env:STACKQUEST_NO_BROWSER) { Start-Process 'https://docs.docker.com/desktop/setup/install/windows-install/' }
            return $false
        }
    }
    if (Test-Docker) { return $true }
    if (-not (Test-Path $desktop)) { Write-Problem 'Docker is not running. Start it and try again.'; return $false }
    Write-Host "`n  Starting Docker. The first time it may ask you to accept its terms." -NoNewline
    Start-Process $desktop
    $limit = (Get-Date).AddMinutes(4)
    while ((Get-Date) -lt $limit) {
        Start-Sleep -Seconds 3
        Write-Host '.' -NoNewline
        if (Test-Docker) { Write-Host ''; return $true }
    }
    Write-Host ''
    Write-Problem 'Docker has not started. Look at the Docker Desktop window, wait until it is ready and try again.'
    return $false
}

function Test-StackQuest($port) {
    try { (Invoke-WebRequest "http://127.0.0.1:$port/" -UseBasicParsing -TimeoutSec 3).Content -match '<title>[^<]*StackQuest' } catch { $false }
}
# Also when the other program listens on every address or only on IPv6, where the browser would find it first.
function Test-Free($port) {
    $port -notin [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
}
function Open-StackQuest($port) {
    Write-Good "StackQuest is ready: http://localhost:$port"
    Write-Host '  You can close this window: StackQuest keeps running until you choose Stop.'
    if (-not $env:STACKQUEST_NO_BROWSER) { Start-Process "http://localhost:$port" }
}
# Port of the StackQuest that this menu started, if it is running.
function Get-Port {
    $line = docker port $name 17300/tcp 2>$null | Select-Object -First 1
    if ($line -match ':(\d+)$') { [int]$Matches[1] }
}

function Start-StackQuest {
    if (-not (Start-Docker)) { return $false }
    $port = Get-Port
    if ($port) { Open-StackQuest $port; return $true }
    $port = if ($env:STACKQUEST_PORT) { [int]$env:STACKQUEST_PORT } else { 17300 }
    if (Test-StackQuest $port) { Open-StackQuest $port; return $true }
    $last = $port + 10
    while (-not (Test-Free $port)) {
        $port++
        if ($port -gt $last) { Write-Problem "Ports $($last - 10) to $last are taken by other programs."; return $false }
    }
    if (-not (Test-Image $image)) {
        Write-Host "`n  Downloading StackQuest. Only the first time.`n"
        if (-not (Get-Image $image)) { Write-Problem 'The download failed. Check your internet connection and try again.'; return $false }
    }
    New-Item -ItemType Directory -Force $copies | Out-Null
    docker run --detach --rm --name $name -p "127.0.0.1:${port}:17300" -e "STACKQUEST_PORT=$port" -v /var/run/docker.sock:/var/run/docker.sock -v stackquest-state:/state -v "${copies}:/attempts" $image | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Problem 'Docker could not start StackQuest. Its message is above.'; return $false }
    foreach ($i in 1..30) {
        if (Test-StackQuest $port) { Open-StackQuest $port; return $true }
        Start-Sleep -Seconds 1
    }
    docker logs --tail 15 $name 2>&1 | Out-Host
    Write-Problem 'StackQuest does not answer. Its last messages are above.'
    return $false
}

function Stop-StackQuest {
    if (-not (Test-Docker) -or -not (Get-Port)) { Write-Host "`n  StackQuest was not running from this menu."; return $true }
    docker stop $name | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Problem 'Docker could not stop it.'; return $false }
    Write-Good 'Stopped. Your open exercises are kept.'
    return $true
}

function Update-StackQuest {
    if (-not (Start-Docker)) { return $false }
    $running = Get-Port
    Write-Host ''
    if (-not (Get-Image $image)) { Write-Problem 'The download failed. You keep the version you had.'; return $false }
    if (-not $running) { Write-Good 'StackQuest is up to date.'; return $true }
    if (-not (Stop-StackQuest)) { return $false }
    return Start-StackQuest
}

# Tools of every language and the databases, so that no exercise has to download anything later.
function Save-Everything {
    if (-not (Start-Docker)) { return $false }
    if (-not (Test-Image $image)) {
        if (-not (Get-Image $image)) { Write-Problem 'The download failed. Check your internet connection and try again.'; return $false }
    }
    $wanted = @()
    foreach ($line in docker run --rm $image node bin/images.js list) {
        $what, $own, $published = $line -split ' '
        if ($what -notin 'base', 'jvm' -and -not (Test-Image $own)) { $wanted += $published }
    }
    $wanted += docker run --rm $image sh -c 'cat /repo/lab-*/exercises/*/exercise.yaml | sed -n s/^.*image:.//p | grep : | sort -u' | ForEach-Object { $_.Trim() }
    $wanted = @($wanted | Where-Object { $_ -and -not (Test-Image $_) })
    if (-not $wanted) { Write-Good 'You already have everything: every exercise works without internet.'; return $true }
    $failed = 0
    foreach ($i in 0..($wanted.Count - 1)) {
        Write-Host "`n  $($i + 1) of $($wanted.Count): $($wanted[$i] -replace '^.*/', '')"
        if (-not (Get-Image $wanted[$i])) { $failed++ }
    }
    if ($failed) { Write-Problem "$failed could not be downloaded. Try again: what is done is kept."; return $false }
    Write-Good 'Done: every exercise works without internet.'
    return $true
}

$actions = @{ play = 'Start-StackQuest'; download = 'Save-Everything'; update = 'Update-StackQuest'; stop = 'Stop-StackQuest' }
if ($env:STACKQUEST_ACTION) {
    if (-not $actions.ContainsKey($env:STACKQUEST_ACTION)) { Write-Host 'Usage: StackQuest.cmd [play | download | update | stop]'; exit 2 }
    if (& $actions[$env:STACKQUEST_ACTION]) { exit 0 } else { exit 1 }
}
while ($true) {
    Write-Host "`n  StackQuest: practise coding interviews`n" -ForegroundColor Cyan
    Write-Host '  1  Play'
    Write-Host '  2  Download everything now, to play without internet (several GB)'
    Write-Host '  3  Update'
    Write-Host '  4  Stop'
    Write-Host '  5  Exit'
    Write-Host "`n  Choose a number and press Enter (Enter alone: Play): " -NoNewline
    $answer = [Console]::ReadLine()
    if ($null -eq $answer) { exit 0 }
    switch ($answer.Trim()) {
        { $_ -in '', '1' } { $null = Start-StackQuest }
        '2' { $null = Save-Everything }
        '3' { $null = Update-StackQuest }
        '4' { $null = Stop-StackQuest }
        '5' { exit 0 }
        default { Write-Host "`n  Write a number from 1 to 5." }
    }
}
