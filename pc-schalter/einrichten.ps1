# Richtet den PC-Schalter ein oder entfernt ihn wieder (-Entfernen).
param([switch]$Entfernen)
$ErrorActionPreference = 'Stop'

$name = 'PC-Schalter'
$port = 8765
$ziel = Join-Path $env:ProgramFiles $name
$vorherDatei = Join-Path $ziel 'vorher.json'
$powerKey = 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Power'

function Get-StandbyMinuten {
    # Die letzten beiden Hex-Werte sind Netzbetrieb und Akku, egal in welcher Sprache.
    $text = (powercfg /query SCHEME_CURRENT SUB_SLEEP STANDBYIDLE) -join "`n"
    $werte = [regex]::Matches($text, '0x[0-9a-fA-F]{8}')
    if ($werte.Count -lt 2) { return $null }
    return [int]([Convert]::ToInt64($werte[$werte.Count - 2].Value, 16) / 60)
}

function Stop-Schalter {
    if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
        Stop-ScheduledTask -TaskName $name
        Unregister-ScheduledTask -TaskName $name -Confirm:$false
        Start-Sleep -Seconds 2
    }
    Get-NetFirewallRule -Name $name -ErrorAction SilentlyContinue | Remove-NetFirewallRule
}

function Main {
    $ich = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    if (-not $ich.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Bitte über einrichten.bat starten und die Windows-Abfrage mit Ja bestätigen.'
    }

    if ($Entfernen) {
        Stop-Schalter
        if (Test-Path -LiteralPath $vorherDatei) {
            $alt = Get-Content -LiteralPath $vorherDatei -Raw | ConvertFrom-Json
            if ($null -ne $alt.schnellstart) { Set-ItemProperty -Path $powerKey -Name HiberbootEnabled -Value $alt.schnellstart -Type DWord }
            if ($null -ne $alt.standby) { powercfg /change standby-timeout-ac $alt.standby }
        }
        if (Test-Path -LiteralPath $ziel) { Remove-Item -LiteralPath $ziel -Recurse -Force }
        Write-Host 'PC-Schalter ist entfernt. Schnellstart und Energiesparzeit sind wie vorher.' -ForegroundColor Green
        return
    }

    # 1. PIN
    do {
        $pin = (Read-Host 'Denk dir eine PIN aus (6 bis 12 Ziffern)').Trim()
    } until ($pin -match '^[0-9]{6,12}$')
    $salt = New-Object byte[] 16
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($salt); $rng.Dispose()
    $kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($pin, $salt, 100000)
    $hash = [Convert]::ToBase64String($kdf.GetBytes(20)); $kdf.Dispose()

    # 2. Dateien. Nur Administratoren und SYSTEM dürfen in den Ordner.
    Stop-Schalter
    New-Item -ItemType Directory -Path $ziel -Force | Out-Null
    icacls $ziel /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Die Ordnerrechte ließen sich nicht setzen.' }
    foreach ($datei in 'server.ps1', 'seite.html') {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $datei) -Destination $ziel -Force
        Unblock-File -LiteralPath (Join-Path $ziel $datei)
    }
    @{ port = $port; salt = [Convert]::ToBase64String($salt); hash = $hash } | ConvertTo-Json |
        Set-Content -LiteralPath (Join-Path $ziel 'config.json') -Encoding UTF8

    # 3. Alte Windows-Einstellungen merken, dann Schnellstart und automatisches Einschlafen ausschalten
    if (-not (Test-Path -LiteralPath $vorherDatei)) {
        $schnell = (Get-ItemProperty -Path $powerKey -Name HiberbootEnabled -ErrorAction SilentlyContinue).HiberbootEnabled
        @{ schnellstart = $schnell; standby = (Get-StandbyMinuten) } | ConvertTo-Json | Set-Content -LiteralPath $vorherDatei -Encoding UTF8
    }
    Set-ItemProperty -Path $powerKey -Name HiberbootEnabled -Value 0 -Type DWord
    powercfg /change standby-timeout-ac 0

    # 4. Netzwerkkarte aufs Wecken einstellen (nicht jeder Treiber kennt jede Einstellung)
    $karten = @(Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' -and $_.MediaType -eq '802.3' })
    foreach ($karte in $karten) {
        foreach ($schluessel in '*WakeOnMagicPacket', 'S5WakeOnLan') {
            $e = Get-NetAdapterAdvancedProperty -Name $karte.Name -RegistryKeyword $schluessel -ErrorAction SilentlyContinue
            if ($e) {
                try { Set-NetAdapterAdvancedProperty -Name $karte.Name -RegistryKeyword $schluessel -RegistryValue 1 -NoRestart }
                catch { Write-Warning "$schluessel ließ sich nicht einschalten: $_" }
            }
        }
        powercfg /deviceenablewake $karte.InterfaceDescription
        if ($LASTEXITCODE -ne 0) { Write-Warning "Windows erlaubt das Wecken über '$($karte.InterfaceDescription)' nicht." }
    }

    # 5. Firewall nur fürs Heimnetz öffnen, dann beim Windows-Start mitlaufen lassen
    New-NetFirewallRule -Name $name -DisplayName $name -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port -RemoteAddress LocalSubnet -Profile Any | Out-Null
    $exe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $aktion = New-ScheduledTaskAction -Execute $exe -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$ziel\server.ps1`""
    $start = New-ScheduledTaskTrigger -AtStartup
    $konto = New-ScheduledTaskPrincipal -UserId 'S-1-5-18' -LogonType ServiceAccount -RunLevel Highest
    $regeln = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 99 -RestartInterval (New-TimeSpan -Minutes 1)
    Register-ScheduledTask -TaskName $name -Action $aktion -Trigger $start -Principal $konto -Settings $regeln | Out-Null
    Start-ScheduledTask -TaskName $name

    # 6. Prüfen, ob die Seite wirklich antwortet
    $laeuft = $false
    foreach ($i in 1..15) {
        Start-Sleep -Seconds 1
        try { if ((Invoke-RestMethod -Uri "http://localhost:$port/api/status" -TimeoutSec 3).ok) { $laeuft = $true; break } }
        catch { Write-Host '.' -NoNewline }
    }
    if (-not $laeuft) { throw 'Die Seite antwortet nicht. Mach ein Foto von diesem Fenster und schick es Claude.' }

    Write-Host "`nFertig. Der PC-Schalter läuft." -ForegroundColor Green
    if ($karten.Count -eq 0) { Write-Warning 'Keine aktive LAN-Verbindung gefunden. Steckt das Kabel?' }
    foreach ($karte in $karten) {
        $ip = Get-NetIPAddress -InterfaceIndex $karte.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($ip) { Write-Host "Adresse fürs Handy: http://$($ip.IPAddress):$port" -ForegroundColor Cyan }
    }
    try {
        $schutz = (Get-BitLockerVolume -MountPoint $env:SystemDrive).KeyProtector.KeyProtectorType
        if (@($schutz | Where-Object { "$_" -match 'Pin|StartupKey|^Password$' }).Count -gt 0) {
            Write-Warning 'BitLocker fragt vor dem Windows-Start nach PIN, Passwort oder USB-Stick. Aus der Ferne bleibt der PC dort hängen.'
        }
    }
    catch { Write-Host 'BitLocker ließ sich nicht prüfen (bei Windows Home normal).' }
    Write-Host 'Weiter geht es in ANLEITUNG.md bei Schritt 2.'
}

try { Main }
catch { Write-Host "`nFEHLER: $_" -ForegroundColor Red }
Read-Host 'Enter drücken zum Schließen' | Out-Null
