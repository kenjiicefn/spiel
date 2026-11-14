# Soundquelle

Windows-Programm: Ton **einzelner Programme** (Spotify, Browser, Spiel …) wird gemischt und als eigene Audioquelle ausgegeben, die du in **TikTok Live Studio** als Mikrofon/Audioquelle wählst. Du hörst die Programme dabei weiter ganz normal selbst.

Fertig zum Benutzen: `Soundquelle-Windows.zip` entpacken, `LIESMICH.txt` lesen.

## Wie es funktioniert

- Pro angehaktem Programm wird der Ton über die Windows-Funktion „Application Loopback“ (WASAPI Process Loopback, Windows 10 ab 2004 / Windows 11) abgegriffen. Das Programm läuft unverändert weiter über deine Lautsprecher/Kopfhörer, die Soundquelle bekommt eine Kopie.
- Die Kopien werden mit eigener Lautstärke pro Programm gemischt und auf ein **virtuelles Audiogerät** ausgegeben: `CABLE Input` von [VB-CABLE](https://vb-audio.com/Cable/) (kostenlos). Ein eigenes Gerät kann dieses Programm nicht erzeugen, dafür braucht Windows einen Treiber.
- TikTok Live Studio wählt dann `CABLE Output` als Mikrofon.
- Die Bedienung ist eine kleine lokale Webseite (`http://localhost:3010`), das Programm öffnet sie selbst.

## Stumm und „bin noch da“

`Stumm` blendet den Mix weich aus (kein Knacken). Solange stumm, wird alle `KeepAliveSeconds` (Standard 1200 = 20 Minuten) für `PulseSeconds` (Standard 3) entstummt; optional kommt dabei ein sehr leiser 1-kHz-Ton (ca. −48 dBFS) dazu, falls sonst nichts spielt. API: `POST /api/mute` (`{"value":true}` oder leer = umschalten), `POST /api/keepalive`. Das Stream-Deck-Plugin nutzt genau diese Schnittstelle.

## Entwickeln

```bash
dotnet build -c Release
dotnet bin/Release/net8.0/Soundquelle.dll --demo      # Oberfläche mit Beispieldaten (läuft auch auf Linux/Mac)
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:EnableCompressionInSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o publish
```

Optionen: `--port=3010`, `--no-browser`, `--demo`, `--selftest` (prüft Stumm-Blende und Signalton ohne Audiogerät).

Aufbau: `AppLoopbackCapture.cs` (Tonabgriff pro Programm), `MixEngine.cs` (Mischen und Ausgabe), `Service.cs` (Logik), `Program.cs` (lokaler Webserver, nur von `localhost`, Schreibzugriffe nur mit Header), `wwwroot/index.html` (Oberfläche).
