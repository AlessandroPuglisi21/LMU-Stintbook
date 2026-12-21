# Crea (o aggiorna) il collegamento "LMU Stintbook (beta)" sul Desktop, per la copia compilata in locale.
# "LMU Stintbook" senza (beta) è dell'app installata con l'installer e non si tocca.
# Il Desktop può essere su OneDrive: si usa GetFolderPath('Desktop').
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root 'release\win-unpacked\LMU Stintbook.exe'

if (-not (Test-Path $exe)) {
  Write-Error "Eseguibile non trovato: $exe. Esegui prima 'npm run dist'."
}

$desktop = [Environment]::GetFolderPath('Desktop')
$lnk = Join-Path $desktop 'LMU Stintbook (beta).lnk'
$shell = New-Object -ComObject WScript.Shell

# Il collegamento di prima con il nome senza (beta): si toglie solo se apre la copia locale.
$plain = Join-Path $desktop 'LMU Stintbook.lnk'
if ((Test-Path $plain) -and ($shell.CreateShortcut($plain).TargetPath -eq $exe)) { Remove-Item $plain }

# Il vecchio collegamento, di prima che l'app cambiasse nome.
$old = Join-Path $desktop 'LMU Lap Tracker.lnk'
if (Test-Path $old) { Remove-Item $old }

$sc = $shell.CreateShortcut($lnk)
$sc.TargetPath = $exe
$sc.WorkingDirectory = Split-Path -Parent $exe
$sc.IconLocation = "$exe,0"
$sc.Description = 'LMU Stintbook (beta, compilazione locale): tempi, record e progressi in Le Mans Ultimate'
$sc.Save()

Write-Host "Collegamento aggiornato: $lnk"
Write-Host "Destinazione: $exe"
