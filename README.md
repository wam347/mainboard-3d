# Mainboard 3D – GIGABYTE B760 DS3H GEN5

Interaktives 3D-Lernmodell für den Unterricht (FISI / TAI) – mit Schülerkonten, Quiz und Bestenlisten.
Alles läuft offline im Schulnetz. Ein einziger Container: Node.js liefert die Seite aus und speichert die Daten in SQLite.

## Inhalt
- **3D-Board** nach Layoutplan und Foto, herausnehmbare Teile (CPU, Kühler, RAM, Grafikkarte, NVMe, M.2-Kühler, CMOS-Batterie, Stromstecker)
- **Start-Ablauf** in 13 animierten Schritten mit Datenstrom, Debug-LEDs und Fehlerstopp
- **Datenfluss:** 24 Busse, 7 Datenwege (z. B. USB-Stick → RAM)
- **11 Lernszenarien** (Grundaufbau, defekter RAM, CMOS leer, BIOS-Update, Überraschungsfehler …)
- **Lexikon** mit 13 Detailseiten, Rechnern und Kontrollfragen (Einfach/Experte, Druck A4)
- **Quiz** mit 64 Fragen zu allen Themen (je Thema oder gemischt)
- **Konten und Bestenlisten:** Sterne, Punkte, Erstlöser, Bestzeiten – pro Klasse und gesamt
- **Lehrer-Ansicht** (`/lehrer.html`): eigene Konten je Lehrkraft, Klassen und Codes, Schülerliste, Passwort zurücksetzen, CSV-Export, Beamer-Rangliste
- **Wettkampf-Modus:** alle Schüler einer oder mehrerer Klassen starten gleichzeitig dasselbe Szenario – mit Countdown, Live-Rangliste und Siegertreppchen

## Start mit Portainer
**Variante A – aus einem Git-Repository**
1. Diesen Ordner in ein GitHub-Repo hochladen (z. B. `mainboard-3d`).
2. Portainer → *Stacks* → *Add stack* → *Repository*.
3. Repository-URL eintragen, *Compose path*: `docker-compose.yml`.
4. Optional unter *Environment variables* `ADMIN_PASSWORD` setzen.
5. *Deploy the stack* → Aufruf: `http://<server-ip>:8080`

**Variante B – direkt auf dem Server**
```bash
docker compose up -d --build
```

**Update auf eine neue Version:** Stack neu bauen (*Pull and redeploy* bzw. `docker compose up -d --build`).
Die Datenbank liegt im Volume `mainboard3d-data` und bleibt dabei erhalten.

## Erster Start (Lehrkraft)
1. `http://<server-ip>:8080/lehrer.html` öffnen.
2. Mit Benutzername **`admin`** und Passwort **`lehrer`** anmelden (oder dem Wert aus `ADMIN_PASSWORD`) und **sofort ändern**.
   Wer schon eine ältere Version nutzt: Das bisherige gemeinsame Passwort gilt jetzt für das Konto `admin`.
3. Klasse anlegen, z. B. „TAI 10a“, Schuljahr „2025/2026“. Es entsteht ein 6-stelliger **Klassencode**.
4. Den Code an die Tafel schreiben. Schüler klicken im 3D-Modell auf **Anmelden / Registrieren**.

## Lehrer-Konten
- Das Konto `admin` ist **Administrator**. Unter „Lehrkräfte“ legt es weitere Konten an (Name, Benutzername, Start-Passwort).
  Beim ersten Anmelden werden neue Lehrkräfte aufgefordert, ein eigenes Passwort zu setzen.
- **Jede Lehrkraft sieht nur ihre eigenen Klassen**, deren Schüler und Ergebnisse. Administratoren sehen alles,
  können Klassen einer anderen Lehrkraft zuweisen und Passwörter zurücksetzen.
- Klassen aus älteren Versionen gehören automatisch dem Konto `admin`.
- Die Bestenlisten im 3D-Modell bleiben für alle sichtbar (Klasse oder alle Klassen eines Schuljahres).

## Wettkampf-Modus
1. Lehrer-Ansicht → **Wettkampf**: Titel, Szenario (z. B. „Überraschungsfehler“ – dann haben alle denselben zufälligen Fehler),
   Zeitlimit, Hinweise erlaubt ja/nein, Klasse(n) wählen → **Warteraum öffnen**.
2. Angemeldete Schüler dieser Klassen sehen oben rechts den Warteraum und treten automatisch bei.
3. **Start!** → nach 3 Sekunden Countdown startet das Szenario bei allen gleichzeitig. Die Zeit läuft für alle ab demselben Moment.
4. **📽 Auf den Beamer**: großer Countdown, Live-Rangliste („sucht …“ / Zeit und Sterne), am Ende Siegertreppchen.
5. Ende nach Ablauf des Zeitlimits automatisch oder per **Beenden**.

Im Wettkampf gibt es keine Lösung zum Anzeigen, kein Neustarten und keinen Wechsel in andere Szenarien.
Die Ergebnisse zählen zusätzlich ganz normal für Sterne und Bestenliste. Wer zu spät kommt, kann noch einsteigen –
die Uhr läuft aber ab dem gemeinsamen Start.

## Schülerkonten
- Registrierung mit Klassencode, Vorname, erstem Buchstaben des Nachnamens und Passwort.
- Angezeigt wird z. B. „Lena K.“. Gibt es den Namen in der Klasse schon, kann man zwei Buchstaben nehmen („Lena Ko.“).
- Passwort vergessen → in der Lehrer-Ansicht ein neues Passwort setzen.
- Nach Schuljahresende: Klasse auf **geschlossen** stellen. Die Ergebnisse bleiben, neue Anmeldungen sind nicht mehr möglich.

## Punkte und Bestenlisten
| Was | Wertung |
|---|---|
| Szenario ohne Hinweis gelöst | ★★★ |
| mit 1–2 Hinweisen | ★★ |
| mit allen Hinweisen | ★ |
| Lösung angesehen | 0 Sterne, zählt nicht für Erstlöser und Bestzeit |
| 1 Stern | 10 Punkte (`STAR_POINTS`) |
| 1 richtige Quizantwort | 2 Punkte (`QUIZ_POINTS`) |

- Es zählt jeweils das **beste** Ergebnis je Szenario bzw. je Quiz-Thema. Wiederholen lohnt sich also.
- Die Zeit misst der **Server** (Start bis Lösung). Lösungen unter 5 Sekunden werden nicht gewertet.
- Bestenlisten: **Gesamt**, **Szenarien**, **Quiz**, **Erstlöser & Bestzeiten** – jeweils für eine Klasse oder alle Klassen eines Schuljahres.
- In der Lehrer-Ansicht kann man einzelne Versuche löschen (z. B. bei Schummelverdacht).

## Datensicherung
Die Datenbank liegt im Docker-Volume `mainboard3d-data` (Datei `mainboard3d.db`). Sicherung z. B.:
```bash
docker run --rm -v mainboard3d-data:/data -v "$PWD":/backup alpine cp /data/mainboard3d.db /backup/
```

## Datenschutz
- Gespeichert werden nur: Vorname, erster Buchstabe des Nachnamens, Klasse, Schuljahr und die Ergebnisse.
- Keine E-Mail-Adressen. Passwörter werden nur verschlüsselt (scrypt) gespeichert.
- Die Daten verlassen den Schulserver nicht. Löschen ist jederzeit in der Lehrer-Ansicht möglich.
- Empfehlung: kurz mit dem Datenschutzbeauftragten der Schule abstimmen.

## Lokal testen (ohne Docker)
Node.js 22 oder neuer:
```bash
node server/server.js
```
Dann `http://localhost:8080` öffnen. Die Datenbank landet in `server/data/`.

## Bedienung
| Aktion | Wirkung |
|---|---|
| Linke Maustaste ziehen (auf Bauteil) | Bauteil herausnehmen / in einen Steckplatz ziehen |
| Linke Maustaste ziehen (daneben) | Ansicht drehen |
| Rechte Maustaste | Ansicht verschieben |
| Doppelklick auf Bauteil | schnell aus- / einbauen |
| E / L / R / D / P | Explosion / Beschriftung / Drehen / alle Busse / Einschalten |
| Leertaste, ← → | Ablauf pausieren, Schritt zurück / vor |

## Dateien
```
server/server.js         Server: Seite ausliefern, Konten, Ergebnisse, Ranglisten (ohne npm-Pakete)
server/quizbank.js       Quizfragen mit Lösungen (nur auf dem Server – Schüler sehen die Lösungen nicht)
site/index.html          3D-Modell
site/lehrer.html         Lehrer-Ansicht
site/js/main.js          Szene, Bedienung, Regeln, Start-Simulation
site/js/board.js         Platine und fest verlötete Bauteile (Koordinaten aus dem Layoutplan)
site/js/parts.js         herausnehmbare Bauteile
site/js/flow.js          Busse und Datenstrom-Animation
site/js/sim.js           Start-Ablauf, Datenwege und Lernszenarien
site/js/details.js       Lexikon-Seiten
site/js/online.js        Anmeldung, Quiz, Bestenliste
site/js/teacher.js       Lehrer-Ansicht
site/data/components.json  Texte und technische Daten der Bauteile
```
