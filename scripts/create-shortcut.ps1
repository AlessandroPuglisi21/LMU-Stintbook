# Crea (o aggiorna) il collegamento "LMU Lap Tracker" sul Desktop.
# Il Desktop può essere su OneDrive: si usa GetFolderPath('Desktop').
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root 'release\win-unpacked\LMU Lap Tracker.exe'
$icon = Join-Path $root 'build\icon.ico'

if (-not (Test-Path $exe)) {
  Write-Error "Eseguibile non trovato: $exe. Esegui prima 'npm run dist'."
}

$desktop = [Environment]::GetFolderPath('Desktop')
$lnk = Join-Path $desktop 'LMU Lap Tracker.lnk'

$shell = New-Object -ComObject WScript.Shell
$sc = $shell.CreateShortcut($lnk)
$sc.TargetPath = $exe
$sc.WorkingDirectory = Split-Path -Parent $exe
$sc.IconLocation = "$icon,0"
$sc.Description = 'LMU Lap Tracker: tempi, record e progressi in Le Mans Ultimate'
$sc.Save()

Write-Host "Collegamento aggiornato: $lnk"
Write-Host "Destinazione: $exe"
