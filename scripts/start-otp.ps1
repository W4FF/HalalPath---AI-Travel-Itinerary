param(
  [ValidateRange(1, 65535)]
  [int]$Port = 8081
)

$ErrorActionPreference = 'Stop'

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$otpDirectory = Join-Path $projectRoot 'otp'
$dataDirectory = Join-Path $otpDirectory 'data'
$jarPath = Join-Path $otpDirectory 'otp-shaded-2.7.0.jar'

if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
  throw 'Java 21 or later is required. Install a Java 21 JDK, then reopen PowerShell.'
}

$javaVersionOutput = (& java -version 2>&1 | Out-String)
if ($javaVersionOutput -notmatch 'version "(\d+)') {
  throw 'Could not determine the installed Java version.'
}
$javaMajorVersion = [int]$Matches[1]
if ($javaMajorVersion -eq 1 -and $javaVersionOutput -match 'version "1\.(\d+)') {
  $javaMajorVersion = [int]$Matches[1]
}
if ($javaMajorVersion -lt 21) {
  throw "OTP 2.7 requires Java 21 or later. Found Java $javaMajorVersion."
}

if (-not (Test-Path $jarPath -PathType Leaf)) {
  throw "Download otp-shaded-2.7.0.jar from the official OTP tutorial and place it at: $jarPath"
}
if (-not (Test-Path $dataDirectory -PathType Container)) {
  throw "Create $dataDirectory and add Osaka-area GTFS .zip and matching OpenStreetMap .pbf files."
}

$gtfsFiles = Get-ChildItem -Path $dataDirectory -File -Filter '*gtfs*.zip'
$osmFiles = Get-ChildItem -Path $dataDirectory -File -Filter '*.pbf'
if ($gtfsFiles.Count -eq 0) {
  throw "No GTFS ZIP found in $dataDirectory. The filename must contain 'gtfs', for example operator.gtfs.zip."
}
if ($osmFiles.Count -eq 0) {
  throw "No OpenStreetMap PBF file found in $dataDirectory."
}

Write-Host "Building the local OpenTripPlanner graph and starting its server on port $Port..."
& java -Xmx4G -jar $jarPath --build --serve --port $Port $dataDirectory
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}
