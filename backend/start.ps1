# CarePulse Backend Starter Script (Windows PowerShell)
# Loads backend/.env (if present) and starts Spring Boot with portable Maven.

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptDir

$mvn = "C:\Users\LENOVO\AppData\Local\Programs\apache-maven-3.9.9\bin\mvn.cmd"
if (-not (Test-Path $mvn)) {
  $mvnCmd = Get-Command mvn -ErrorAction SilentlyContinue
  if ($mvnCmd) { $mvn = $mvnCmd.Source } else { throw "Maven not found at $mvn" }
}

$envFile = Join-Path $scriptDir ".env"
if (Test-Path $envFile) {
  Write-Host "Loading environment variables from backend/.env..." -ForegroundColor Cyan
  Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
      $parts = $line.Split("=", 2)
      [System.Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1].Trim(), "Process")
    }
  }
}

$profile = if ($args[0]) { $args[0] } else { "dev" }
Write-Host "Starting CarePulse Backend (profile: $profile)..." -ForegroundColor Green
& $mvn spring-boot:run "-Dspring-boot.run.profiles=$profile"
