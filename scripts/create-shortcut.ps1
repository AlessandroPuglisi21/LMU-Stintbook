# Crea (o aggiorna) il collegamento "LMU Stintbook" sul Desktop.
# Il Desktop può essere su OneDrive: si usa GetFolderPath('Desktop').
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root 'release\win-unpacked\LMU Stintbook.exe'
$icon = Join-Path $root 'build\icon.ico'

if (-not (Test-Path $exe)) {
  Write-Error "Eseguibile non trovato: $exe. Esegui prima 'npm run dist'."
}

$desktop = [Environment]::GetFolderPath('Desktop')
$lnk = Join-Path $desktop 'LMU Stintbook.lnk'

# Il vecchio collegamento, di prima che l'app cambiasse nome.
$old = Join-Path $desktop 'LMU Lap Tracker.lnk'
if (Test-Path $old) { Remove-Item $old }

$shell = New-Object -ComObject WScript.Shell
$sc = $shell.CreateShortcut($lnk)
$sc.TargetPath = $exe
$sc.WorkingDirectory = Split-Path -Parent $exe
$sc.IconLocation = "$icon,0"
$sc.Description = 'LMU Stintbook: tempi, record e progressi in Le Mans Ultimate'
$sc.Save()

Write-Host "Collegamento aggiornato: $lnk"
Write-Host "Destinazione: $exe"
