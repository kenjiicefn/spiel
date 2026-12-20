# Kiezkaffee online

Nur eine Person benötigt ein Hosting-Konto. Die Windows-Spieler brauchen keine Zusatzsoftware.

1. Bei Render mit GitHub anmelden. Zugriff nur auf das Repository spiel gewähren. Alternativ einen eigenen Fork mit dem Branch cafe-weiterentwicklung verwenden.
2. New → Web Service → Repository auswählen. Branch `cafe-weiterentwicklung`, Root Directory `kiez-cafe/relay`, Python 3 (mindestens 3.10), Region Frankfurt.
3. Build Command `pip install -r requirements.txt`, Start Command `python server.py`, Health Check Path `/health`. Eine Instanz, automatisches Deployment aus. Falls verfügbar Free auswählen. Preise vor dem Erstellen prüfen.
4. Nach dem Deployment im Browser die HTTPS-Adresse mit angehängtem `/health` öffnen. Sobald OK erscheint, die HTTPS-Adresse **ohne** /health allen Mitspielern geben. Bei schlafenden Gratisdiensten vor Spielbeginn wiederholen.
5. Gleiche Spielversion starten. Online wählen, Serveradresse einfügen, eigenes neues Spielpasswort mit mindestens acht Zeichen festlegen und Café auswählen. Der Code steht im Pausenmenü. Die anderen wählen Online, geben dieselbe Adresse, den Code und das Passwort ein und treten bei.
6. Nur vertrauenswürdige Personen einladen. Die TLS-Verbindung endet beim Anbieter. Der Betreiber kann Spieldaten und das Spielpasswort sehen. Kein Kontopasswort verwenden. Serveradresse wird lokal gespeichert. Das Café speichert nur der Host. Er muss mitspielen. Beim regulären Beenden verfällt der Code. Bei kurzem Netzausfall versucht das Spiel, sich wieder zu verbinden. Serverneustarts löschen alle Lobbys.

Der Relay ist für private Gruppen gedacht. Alle mit der Adresse können Räume erstellen. Nutzung und Traffic beim Anbieter im Blick behalten. Kein dauerhaftes Speichern von Spielständen auf dem Server. Die Konfiguration in render.yaml ist alternativ als Blueprint gedacht.

## Lokal prüfen

Python 3.10+, im Ordner relay mit `python -m pip install -r requirements.txt` installieren und `python server.py` starten. Ohne Render bindet der Dienst an 127.0.0.1. In einem zweiten Terminal `python ../tests/kern/relay.py` ausführen. Für lokale Spieltests ist ws://127.0.0.1:8787 erlaubt. Öffentlich nur mit TLS betreiben.
