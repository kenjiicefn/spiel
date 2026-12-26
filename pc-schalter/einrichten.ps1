# Richtet den PC-Schalter ein oder entfernt ihn wieder (-Entfernen).
param([switch]$Entfernen)
$ErrorActionPreference = 'Stop'

$name = 'PC-Schalter'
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

function Find-Port {
    # Probiert echt aus, ob Windows den Port hergibt. Manche sind belegt oder reserviert.
    # Der Port vom letzten Mal kommt zuerst, damit die Adresse am Handy gleich bleibt.
    $letzter = ''
    $bisher = @()
    $alt = Join-Path $ziel 'config.json'
    if (Test-Path -LiteralPath $alt) { $bisher = @([int](Get-Content -LiteralPath $alt -Raw | ConvertFrom-Json).port) }
    foreach ($p in $bisher + 8765, 18765, 28765, 38765, 48765) {
        $probe = New-Object Net.HttpListener
        $probe.Prefixes.Add("http://+:$p/")
        try { $probe.Start(); return $p }
        catch { $letzter = "$_"; Write-Host "Port $p geht nicht, nehme den nächsten. ($letzter)" }
        finally { $probe.Close() }
    }
    throw "Kein Port ist nutzbar: $letzter"
}

function Get-TailscaleAdresse {
    # Liefert die Tailscale-Adresse des PCs oder nichts, wenn es fehlt oder nicht angemeldet ist.
    $cli = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'
    if (-not (Test-Path -LiteralPath $cli)) { return $null }
    $ip = & $cli ip -4 | Select-Object -First 1
    if ($LASTEXITCODE -ne 0 -or -not $ip) { return $null }
    # Damit die Verbindung nach dem Einschalten auch ohne Windows-Anmeldung steht.
    & $cli set --unattended=true | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Warning 'Stell in Tailscale neben der Uhr unter Preferences bitte "Run unattended" selbst ein.' }
    return "$ip".Trim()
}

function Test-Seite([int]$Port) {
    # Ohne Proxy, sonst landet die Anfrage bei manchen PCs im Internet statt hier.
    $anfrage = [Net.WebRequest]::Create("http://localhost:$Port/api/status")
    $anfrage.Proxy = $null
    $anfrage.Timeout = 5000
    $antwort = $anfrage.GetResponse()
    try { return [int]$antwort.StatusCode -eq 200 } finally { $antwort.Close() }
}

function Show-Diagnose([string]$Fehler) {
    Write-Host "`n--- DIAGNOSE (bitte alles fotografieren) ---" -ForegroundColor Yellow
    Write-Host "Letzter Fehler: $Fehler"
    Write-Host "Port: $port"
    try {
        $info = Get-ScheduledTaskInfo -TaskName $name
        Write-Host "Aufgabe: $((Get-ScheduledTask -TaskName $name).State), Ergebnis 0x$('{0:X}' -f $info.LastTaskResult)"
    }
    catch { Write-Host "Aufgabe: $_" }
    Write-Host 'Protokoll:'
    $datei = Join-Path $ziel 'protokoll.txt'
    if (Test-Path -LiteralPath $datei) { Get-Content -LiteralPath $datei -Encoding UTF8 -Tail 12 | ForEach-Object { Write-Host "  $_" } }
    else { Write-Host '  keins vorhanden, das Programm ist gar nicht gestartet.' }

    Write-Host 'Direkter Start:'
    Stop-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    $aus = Join-Path $ziel 'start-aus.txt'; $err = Join-Path $ziel 'start-fehler.txt'
    $p = Start-Process -FilePath $exe -ArgumentList "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$ziel\server.ps1`"" -RedirectStandardOutput $aus -RedirectStandardError $err -WindowStyle Hidden -PassThru
    Start-Sleep -Seconds 8
    try { Write-Host "  Seite antwortet: $(Test-Seite $port)" } catch { Write-Host "  Seite antwortet nicht: $_" }
    if (-not $p.HasExited) { $p.Kill(); $p.WaitForExit() }
    Get-Content -LiteralPath $aus, $err | Select-Object -First 15 | ForEach-Object { Write-Host "  $_" }
    Write-Host '--- ENDE ---' -ForegroundColor Yellow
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
    $port = Find-Port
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

    # 5. Firewall nur fürs Heimnetz und Tailscale (100.64.0.0/10) öffnen, dann beim Windows-Start mitlaufen lassen
    New-NetFirewallRule -Name $name -DisplayName $name -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port -RemoteAddress LocalSubnet, '100.64.0.0/10' -Profile Any | Out-Null
    $exe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $aktion = New-ScheduledTaskAction -Execute $exe -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$ziel\server.ps1`""
    $start = New-ScheduledTaskTrigger -AtStartup
    $konto = New-ScheduledTaskPrincipal -UserId 'S-1-5-18' -LogonType ServiceAccount -RunLevel Highest
    $regeln = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 99 -RestartInterval (New-TimeSpan -Minutes 1)
    Register-ScheduledTask -TaskName $name -Action $aktion -Trigger $start -Principal $konto -Settings $regeln | Out-Null
    Start-ScheduledTask -TaskName $name

    # 6. Prüfen, ob die Seite wirklich antwortet
    $laeuft = $false; $letzter = ''
    foreach ($i in 1..40) {
        Start-Sleep -Seconds 1
        try { if (Test-Seite $port) { $laeuft = $true; break } }
        catch { $letzter = "$_"; Write-Host '.' -NoNewline }
    }
    if (-not $laeuft) { Show-Diagnose $letzter; throw 'Die Seite antwortet nicht. Mach ein Foto von diesem Fenster und schick es Claude.' }

    Write-Host "`nFertig. Der PC-Schalter läuft." -ForegroundColor Green
    if ($karten.Count -eq 0) { Write-Warning 'Keine aktive LAN-Verbindung gefunden. Steckt das Kabel?' }
    foreach ($karte in $karten) {
        $ip = Get-NetIPAddress -InterfaceIndex $karte.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($ip) { Write-Host "Adresse nur im WLAN zu Hause: http://$($ip.IPAddress):$port" }
        Write-Host "MAC-Adresse für Alexa:        $($karte.MacAddress -replace '-', ':')" -ForegroundColor Cyan
    }
    $tail = Get-TailscaleAdresse
    if ($tail) { Write-Host "Adresse fürs Handy unterwegs: http://${tail}:$port" -ForegroundColor Cyan }
    else { Write-Warning 'Tailscale fehlt oder ist nicht angemeldet. Installieren, anmelden und dieses Skript noch einmal starten.' }
    try {
        $schutz = (Get-BitLockerVolume -MountPoint $env:SystemDrive).KeyProtector.KeyProtectorType
        if (@($schutz | Where-Object { "$_" -match 'Pin|StartupKey|^Password$' }).Count -gt 0) {
            Write-Warning 'BitLocker fragt vor dem Windows-Start nach PIN, Passwort oder USB-Stick. Aus der Ferne bleibt der PC dort hängen.'
        }
    }
    catch { Write-Host 'BitLocker ließ sich nicht prüfen (bei Windows Home normal).' }
    Write-Host 'Weiter geht es in ANLEITUNG.md bei Schritt 3.'
}

try { Main }
catch { Write-Host "`nFEHLER: $_" -ForegroundColor Red }
Read-Host 'Enter drücken zum Schließen' | Out-Null
