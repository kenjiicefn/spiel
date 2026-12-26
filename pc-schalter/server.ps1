# PC-Schalter: kleine Handy-Seite zum Herunterfahren und Neustarten.
# Läuft als geplante Aufgabe unter SYSTEM, eingerichtet von einrichten.ps1.
param(
    [string]$ConfigPath,
    [switch]$Probelauf   # führt keine Befehle aus, nur zum Testen
)
$ErrorActionPreference = 'Stop'
$ordner = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ConfigPath) { $ConfigPath = Join-Path $ordner 'config.json' }
$protokoll = Join-Path (Split-Path -Parent $ConfigPath) 'protokoll.txt'

function Write-Protokoll([string]$Text) {
    Write-Host $Text
    try { Add-Content -LiteralPath $protokoll -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $Text" -Encoding UTF8 }
    catch { Write-Host "Protokoll nicht beschreibbar: $_" }
}
trap { Write-Protokoll "ABBRUCH: $_ ($($_.InvocationInfo.PositionMessage))"; exit 1 }
Set-Content -LiteralPath $protokoll -Value "PowerShell $($PSVersionTable.PSVersion)" -Encoding UTF8

$config = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
$salt = [Convert]::FromBase64String($config.salt)
$page = [IO.File]::ReadAllBytes((Join-Path $ordner 'seite.html'))

$countdown = 60       # Sekunden bis zum Ausschalten
$maxFehler = 5        # danach ist die PIN-Eingabe gesperrt
$sperrMinuten = 15

$script:fehler = 0
$script:gesperrtBis = [DateTime]::MinValue
$script:geplant = $null
$script:faelligUm = [DateTime]::MinValue

function Test-Pin([string]$Pin) {
    if (-not $Pin -or $Pin.Length -gt 64) { return $false }
    $kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($Pin, $salt, 100000)
    try { $hash = [Convert]::ToBase64String($kdf.GetBytes(20)) } finally { $kdf.Dispose() }
    return $hash -ceq $config.hash
}

function Invoke-Shutdown([string[]]$Argumente) {
    if ($Probelauf) { Write-Host "BEFEHL shutdown $Argumente"; return 0 }
    $p = Start-Process -FilePath "$env:SystemRoot\System32\shutdown.exe" -ArgumentList $Argumente -Wait -PassThru -WindowStyle Hidden
    return $p.ExitCode
}

function Send-Antwort($Context, [int]$Code, [byte[]]$Bytes, [string]$Typ) {
    $r = $Context.Response
    $r.StatusCode = $Code
    $r.ContentType = $Typ
    $r.Headers['Cache-Control'] = 'no-store'
    $r.Headers['X-Frame-Options'] = 'DENY'
    $r.ContentLength64 = $Bytes.Length
    $r.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $r.Close()
}

function Send-Json($Context, [int]$Code, $Daten) {
    Send-Antwort $Context $Code ([Text.Encoding]::UTF8.GetBytes(($Daten | ConvertTo-Json -Compress))) 'application/json; charset=utf-8'
}

function Get-Status {
    # Wurde der Countdown direkt am PC abgebrochen, hier nach einer Weile vergessen.
    if ($script:geplant -and [DateTime]::UtcNow -gt $script:faelligUm.AddSeconds(30)) { $script:geplant = $null }
    $rest = 0
    if ($script:geplant) { $rest = [int][Math]::Max(0, ($script:faelligUm - [DateTime]::UtcNow).TotalSeconds) }
    return @{ ok = $true; geplant = $script:geplant; rest = $rest }
}

function Invoke-Anfrage($Context) {
    $pfad = $Context.Request.Url.AbsolutePath
    $methode = $Context.Request.HttpMethod

    if ($methode -eq 'GET' -and $pfad -eq '/') { Send-Antwort $Context 200 $page 'text/html; charset=utf-8'; return }
    if ($methode -eq 'GET' -and $pfad -eq '/api/status') { Send-Json $Context 200 (Get-Status); return }
    if ($methode -ne 'POST' -or $pfad -notin '/api/aus', '/api/neustart', '/api/abbrechen') {
        Send-Json $Context 404 @{ fehler = 'Nicht gefunden.' }; return
    }

    # Die PIN steckt in einem eigenen Header, fremde Webseiten können ihn nicht mitschicken.
    if ([DateTime]::UtcNow -lt $script:gesperrtBis) {
        Send-Json $Context 429 @{ fehler = "Zu viele falsche PINs. Warte bis zu $sperrMinuten Minuten." }; return
    }
    if (-not (Test-Pin $Context.Request.Headers['X-PIN'])) {
        $script:fehler++
        if ($script:fehler -ge $maxFehler) {
            $script:fehler = 0
            $script:gesperrtBis = [DateTime]::UtcNow.AddMinutes($sperrMinuten)
        }
        Send-Json $Context 401 @{ fehler = 'Die PIN stimmt nicht.' }; return
    }
    $script:fehler = 0

    if ($pfad -eq '/api/abbrechen') {
        $code = Invoke-Shutdown @('/a')
        # 1116: Es war gar nichts geplant.
        if ($code -notin 0, 1116) { Send-Json $Context 500 @{ fehler = "Abbrechen ging nicht (Fehler $code)." }; return }
        $script:geplant = $null
    }
    else {
        [void](Get-Status)
        if ($script:geplant) { Send-Json $Context 409 @{ fehler = 'Es läuft schon ein Countdown.' }; return }
        $art = '/s'; $name = 'aus'
        if ($pfad -eq '/api/neustart') { $art = '/r'; $name = 'neustart' }
        $code = Invoke-Shutdown @($art, '/t', "$countdown")
        if ($code -ne 0) { Send-Json $Context 500 @{ fehler = "Windows hat abgelehnt (Fehler $code)." }; return }
        $script:geplant = $name
        $script:faelligUm = [DateTime]::UtcNow.AddSeconds($countdown)
    }
    Send-Json $Context 200 (Get-Status)
}

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://+:$($config.port)/")
$listener.Start()
Write-Protokoll "PC-Schalter läuft auf Port $($config.port)."
try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        try { Invoke-Anfrage $context }
        catch {
            Write-Protokoll "Fehler: $_ ($($_.InvocationInfo.PositionMessage))"
            try { $context.Response.Abort() } catch { Write-Host 'Verbindung war schon zu.' }
        }
    }
}
finally { $listener.Close() }
