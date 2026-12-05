# Mainboard 3D – GIGABYTE B760 DS3H GEN5

Interaktives 3D-Lernmodell für den Unterricht (FISI / TAI) – mit Schülerkonten, Quiz und Bestenlisten.
Alles läuft offline im Schulnetz. Ein einziger Container: Node.js liefert die Seite aus und speichert die Daten in SQLite.

## Inhalt
- **3D-Board** nach Layoutplan und Foto, herausnehmbare Teile (CPU, Kühler, RAM, Grafikkarte, NVMe, M.2-Kühler, CMOS-Batterie, Stromstecker)
- **Start-Ablauf** in 13 animierten Schritten mit Datenstrom, Debug-LEDs und Fehlerstopp
- **Datenfluss:** 24 Busse, 7 Datenwege (z. B. USB-Stick → RAM)
- **23 Lernszenarien** mit neutralen Titeln (Grundaufbau, defekter RAM, CMOS leer, BIOS-Update, Netzteil, Front-Panel, Kurzschluss, Sockel-Pins, CPU-Lüfter, Bootreihenfolge, Clear CMOS, Windows 11, VT-x, XMP, Lüfterkurve, CSM/Legacy, Überraschungsfehler …)
- **BIOS-Setup-Simulation:** UEFI-Menü mit Tastatur (← → ↑ ↓, Enter, +/−, F7, F10, Esc), erreichbar mit **Entf** beim Start
- **Gehäuse-Modus:** ATX-Gehäuse mit Abstandsbolzen, I/O-Blende, Netzteil, Slotblenden, Schrauben (Board, Netzteil, Grafikkarte, M.2), Front-Panel-Kabel und Glas-Seitenteil
- **Teams:** gemeinsam an einem PC (Partner-Anmeldung), Team-Bestenliste, Team-Wertung im Wettkampf
- **Zweisprachig:** Deutsch bleibt stehen, darunter klein Englisch, Ukrainisch oder Türkisch (🌐 oben links)
- **Abzeichen:** 17 Abzeichen für Schüler (z. B. Fehlerjäger, BIOS-Kenner, Gehäuse-Profi, Quiz-Ass, IT-Berater)
- **Handbuch-Knopf:** öffnet das Original-Handbuch (lokale PDF oder GIGABYTE-Webseite)
- **PC-Konfigurator:** Kundenaufträge mit Budget, Teilekatalog mit Richtpreisen, Kompatibilitätsprüfung, Varianten A/B/C, gewichtete Entscheidungsmatrix, Abgabe mit Begründung, Bewertung durch die Lehrkraft, Aufbau im 3D-Modell
- **Diagnose-Werkzeuge:** Multimeter, Netzteiltester, F_PANEL überbrücken, Board-Unterseite, Sockel-Lupe, BIOS-Setup, Clear CMOS, Pieptöne
- **Reparaturbericht** (Symptom, Diagnose, Maßnahme, Test) nach jedem gelösten Szenario
- **Lexikon** mit 13 Detailseiten, Rechnern und Kontrollfragen (Einfach/Experte, Druck A4)
- **Quiz** mit 64 Fragen zu allen Themen (je Thema oder gemischt)
- **Konten und Bestenlisten:** Sterne, Punkte, Erstlöser, Bestzeiten – pro Klasse und gesamt
- **Lehrer-Ansicht** (`/lehrer.html`): eigene Konten je Lehrkraft, Klassen und Codes, Schülerliste, Passwort zurücksetzen, CSV-Export, Beamer-Rangliste
- **Wettkampf-Modus:** alle Schüler einer oder mehrerer Klassen starten gleichzeitig dasselbe Szenario – mit Countdown, Live-Rangliste und Siegertreppchen
- **Prüfungsmodus:** mehrere Aufgaben, Pflicht-Reparaturbericht, Bewertung durch die Lehrkraft, CSV-Export und Druckprotokolle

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

## Prüfungsmodus
1. Lehrer-Ansicht → **Wettkampf & Prüfung** → Art **📝 Prüfung**.
2. Aufgaben anklicken (die Reihenfolge der Klicks = Reihenfolge der Aufgaben), Zeitlimit, Lexikon ja/nein, Hinweise ja/nein,
   Punkte für die Lösung (automatisch) und für den Bericht (vergibt die Lehrkraft), Klasse(n) → **Warteraum öffnen** → **Prüfung starten**.
3. Die Schüler bearbeiten die Aufgaben nacheinander. Nach jeder gelösten Aufgabe ist ein **Reparaturbericht** Pflicht:
   Symptom – Diagnose – Maßnahme – Test. Danach startet automatisch die nächste Aufgabe. Überspringen ist möglich (zählt als nicht gelöst).
4. Gesperrt während der Prüfung: Lösung, Quiz, Bestenliste, andere Szenarien und (wenn gewählt) Lexikon und Hinweise.
5. Live-Übersicht: Fortschritt jeder Person (✓ gelöst, ⏭ übersprungen, … in Arbeit).
6. **Bewerten:** Bericht lesen, das **Protokoll der Arbeitsschritte** ansehen (was wurde wann aus- und eingebaut, gemessen, gestartet),
   Punkte und Kommentar vergeben.
7. **⬇ CSV** für die Notenliste, **🖨 Protokolle drucken**: eine A4-Seite je Schüler mit Übersicht und Berichten.

Nach dem Beenden haben die Schüler noch 5 Minuten, um einen angefangenen Bericht abzugeben.

Im Wettkampf gibt es keine Lösung zum Anzeigen, kein Neustarten und keinen Wechsel in andere Szenarien.
Die Ergebnisse zählen zusätzlich ganz normal für Sterne und Bestenliste. Wer zu spät kommt, kann noch einsteigen –
die Uhr läuft aber ab dem gemeinsamen Start.

## BIOS-Setup
- Beim Start erscheint im Ablauf-Fenster **„⌨ Entf: BIOS-Setup öffnen“** (oder Taste **Entf**/F2 drücken). Das Setup öffnet sich nach dem
  Speichertraining – wie im echten PC. Bricht der Start vorher ab (z. B. zu hoher RAM-Takt), kommt man nicht hinein → Clear CMOS.
- Auch über das Info-Fenster des BIOS-Chips: **„BIOS-Setup öffnen (Neustart + Entf)“**.
- Reiter: **Main** (Version, CPU, RAM, Datum/Uhrzeit), **Tweaker** (XMP, Speichertakt), **Settings** (Temperatur, Lüfterdrehzahl, Lüfterkurve,
  CPU_FAN-Warnung, VT-x, VT-d, Intel PTT), **Boot** (Bootreihenfolge, CSM, Secure Boot), **Save & Exit** (Speichern, Verwerfen, Werkseinstellungen, Boot Override).
- Begriffe auf Englisch wie im echten BIOS, Erklärungen rechts auf Deutsch. Beim Speichern (F10) wird eine Liste aller Änderungen angezeigt.
- Die Einstellungen liegen im CMOS: Clear CMOS (Jumper oder Batterie) setzt sie zurück, Datum und Uhrzeit stehen danach auf 01/01/2023.
- Neue Szenarien: **Die Installation bricht ab** (Windows 11: TPM/PTT, Secure Boot, CSM), **Die virtuelle Maschine will nicht** (VT-x),
  **Langsamer als bezahlt** (XMP), **Lärm im Büro** (Lüfterkurve), **Das Prüfprogramm vom Hersteller** (CSM, Secure Boot, Boot Override).
  Alle sind auch in Wettkampf und Prüfung wählbar (nicht im Überraschungsfehler, weil die Geschichte zum Lösen nötig ist).

## PC-Konfigurator
- Knopf **🛒 Konfigurator** unten in der Leiste. Fünf Kundenaufträge (Arztpraxis, Schulungslabor, Gaming, CAD, Hotelempfang) mit Budget und Anforderungen.
- Schritt 1: Teile wählen (CPU, Mainboard, RAM, SSD, 2. Laufwerk, Grafikkarte, Kühler, Netzteil, Gehäuse). Rechts laufend: Gesamtpreis,
  geschätzte Höchstlast mit Netzteil-Empfehlung, **Prüfung** (Sockel, DDR4/DDR5, Steckplätze, M.2-Plätze, F-CPU ohne Grafik, Kühlerleistung,
  Kühlerhöhe, Grafikkartenlänge, Formfaktor, Netzteilleistung, Budget) und die Kundenanforderungen. Bis zu drei Varianten (A/B/C).
  „Unpassende Teile markieren“ kann man für schwächere Schüler einschalten.
- Schritt 2: **Kennzahlen** aller Varianten und **gewichtete Entscheidungsmatrix** (Kriterien und Gewichtung änderbar, Punkte 0–10).
- Schritt 3: Variante empfehlen, **Begründung** schreiben, abgeben. Es gibt eine automatische Vorbewertung (0–10: vollständig, fehlerfrei, im Budget, Anforderungen).
- Mit dem **GIGABYTE B760 DS3H GEN5** und einer Intel-CPU: **„Im 3D-Modell aufbauen“** startet einen Übungsaufbau mit genau diesen Teilen.
- Lehrer-Ansicht: **Konfigurator-Abgaben** (alle Varianten, Prüfergebnisse, Matrix, Begründung → Punkte und Kommentar; die Schüler sehen beides)
  und **Teilekatalog & Richtpreise** (Preise, Budgets, Teile aus-/einblenden; neue Teile und Aufträge über „JSON bearbeiten“;
  Administratoren können auf die mitgelieferte Liste zurücksetzen). Die mitgelieferten Preise sind gerundete Richtwerte (Stand 12/2026).

## Gehäuse-Modus
- Knopf **🖥 Gehäuse** (oder Szenario **„Umzug ins neue Gehäuse“**). Das Gehäuse liegt auf der Seite, das Seitenteil ist ab – wie in der Werkstatt.
- **Gelbe Ringe** = freie Gewinde für Abstandsbolzen (anklicken: Bolzen setzen/entfernen). Nur 6 Gewinde liegen unter Montagelöchern des Boards –
  ein Bolzen an einer anderen Stelle verursacht einen Kurzschluss. Im Info-Fenster des Gehäuses: „Abstandsbolzen mit dem Board vergleichen“.
- Info-Fenster **I/O-Blende** und **Netzteil** (anklicken): einsetzen, Netzteil mit 4 Schrauben befestigen.
- Info-Fenster **Gehäuse**: Mainboard einsetzen/ausbauen (vorher I/O-Blende!), Front-Panel-Kabel, Seitenteil, Checkliste.
- **Grüne Ringe** = hier fehlt eine Schraube (Mainboard 6×, Grafikkarte am Slotblech 2×, M.2-SSD). Anklicken schraubt rein bzw. wieder raus.
- **Slotblenden** an der Rückwand anklicken, um sie zu entfernen – eine Grafikkarte braucht zwei.
- **M.2-SSDs** stecken nach dem Einsetzen schräg und werden erst erkannt, wenn sie festgeschraubt sind (in M2A_CPU hält auch der M.2-Kühlkörper die SSD).
  Das gilt auch außerhalb des Gehäuse-Modus.
- Die Stromkabel (24-Pin, 8-Pin) kommen im Gehäuse-Modus vom eingebauten Netzteil.

## Klassen gemeinsam betreuen und Doppelte vermeiden
- In der Lehrer-Ansicht bei jeder Klasse Spalte **„Berechtigte“**: über „+ Lehrkraft …“ weitere Kolleginnen und Kollegen eintragen. Sie sehen die Klasse
  wie ihre eigene (Schüler, Teams, Wettkämpfe, Prüfungen, Auswertungen, Konfigurator-Abgaben). Eintragen, Austragen und Löschen der Klasse darf nur
  die Lehrkraft, der die Klasse gehört, oder ein Administrator. Berechtigte können sich selbst wieder austragen.
- **Doppelte werden verhindert** (Groß-/Kleinschreibung und Leerzeichen zählen nicht):
  - Klassen: gleicher Name im gleichen Schuljahr („TAI 10a“ = „tai10A“). Beim Tippen erscheint sofort ein Hinweis – auch, wenn die Klasse einer
    anderen Lehrkraft gehört (dann: dort als Berechtigte(r) eintragen lassen). Ältere Doppelte sind in der Liste mit „⚠ doppelt“ markiert.
  - Lehrkräfte: Benutzername (immer gesperrt) und gleicher Name (Rückfrage, z. B. bei echter Namensgleichheit).
  - Schüler: gleicher Vorname + Nachnamen-Buchstabe in derselben Klasse. Die Registrierung prüft schon beim Tippen und zeigt die Klasse zum Code an.
    Die Anmeldung ist jetzt unabhängig von Groß-/Kleinschreibung.

## Teams
- **Gemeinsam an einem PC:** Nach der Anmeldung auf **👥** klicken – bis zu zwei Partner aus derselben Klasse melden sich mit ihrem eigenen
  Passwort dazu. Gelöste Szenarien und Quiz zählen dann für alle (auch im Wettkampf, nicht in Prüfungen). In der Lehrer-Ansicht sieht man bei
  den Versuchen, wer zusammengearbeitet hat.
- **Team-Bestenliste:** In der Lehrer-Ansicht unter **👥 Teams** Teams anlegen oder **zufällig einteilen** (Größe 2–5). Zuordnung auch in der
  Schülerliste (Spalte „Team“). In der Bestenliste gibt es den Reiter **Teams** – sortiert nach Durchschnittspunkten pro Kopf.
- **Team-Wettkampf:** Beim Wettkampf **„Team-Wertung“** anhaken. Gewertet wird: Anteil der Teammitglieder, die es geschafft haben, danach die
  Durchschnittszeit. Live-Ansicht, Beamer und das Wettkampf-Banner der Schüler zeigen die Team-Platzierung.

## Zweisprachige Anzeige
- Oben links unter dem Titel: **🌐 Nur Deutsch / Deutsch + English / Deutsch + Українська / Deutsch + Türkçe** (wird im Browser gespeichert).
- Deutsch bleibt immer sichtbar, die Übersetzung steht klein und blau darunter bzw. dahinter – so lernen die Schüler die deutschen Fachbegriffe mit.
- Übersetzt sind Oberfläche, Szenarien (Geschichte, Aufgaben, Hinweise, Lösung), Start-Ablauf, Datenwege, Bauteil-Infos, Quiz, Meldungen,
  Gehäuse-Modus und Kundenaufträge (ca. 1 100 Texte). Noch nur Deutsch: Lexikon-Seiten und die Hilfetexte im BIOS-Setup.
- Die Übersetzungen stehen in `site/data/i18n.json` (Schlüssel = deutscher Text). Korrekturen durch Muttersprachler einfach dort eintragen.

## Abzeichen
Werden automatisch vergeben und sind sofort sichtbar (Knopf 🎖 neben dem Namen, kleine Symbole in der Bestenliste, Spalte in der Lehrer-Ansicht):
🔧 Erste Reparatur · 🧱 Baumeister · 🖥 Gehäuse-Profi · 🔍 Fehlerjäger (10 Szenarien) · 🏆 Werkstattmeister (alle) · ⭐ Ohne Spickzettel (5 × 3 Sterne) ·
⚡ Blitzschnell (< 60 s) · 🥇 Erstlöser in der Klasse · 🎲 Detektiv (3 Überraschungsfehler) · ⚙ BIOS-Kenner · 🔌 Stromexperte · 🧠 Quiz-Ass (100 %) ·
📚 Allwissend (alle Quiz-Themen) · 📝 Dokumentar (5 Berichte) · 🛒 IT-Berater (Konfigurator 10/10) · 🏁 Champion (Wettkampf gewonnen) · 🎓 Prüfling.

## Handbuch
Der Knopf **📘 Handbuch** öffnet eine lokale PDF, wenn eine da ist, sonst das Online-Handbuch von GIGABYTE.
Die PDF (z. B. `GIGABYTE_B760_52757_MAN-EN.pdf`) einfach in den Ordner `mainboard-3d/` oder `mainboard-3d/handbuch/` legen und das Image neu bauen.
Alternativ in den Docker-Datenordner (`/data` bzw. `/data/handbuch`) kopieren – dann ist kein Neubau nötig.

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
**In der Lehrer-Ansicht (Administratoren):** Karte „Datensicherung“ → „⬇ Sicherung herunterladen“ speichert alle Daten (Klassen, Lehrkräfte, Schüler, Teams, Ergebnisse, Quiz, Wettkämpfe, Berichte, Konfigurator-Abgaben, Einstellungen) als JSON-Datei. „⬆ Sicherung einspielen“ ersetzt die aktuellen Daten durch die der Datei. Anmeldesitzungen werden nicht gesichert – nach dem Einspielen ggf. neu anmelden.

**Automatisch:** Der Server legt jeden Tag eine Sicherung im Datenordner unter `backups/auto-JJJJ-MM-TT.json` an (im Docker-Volume, also auch nach Updates vorhanden). Aufgehoben werden die letzten 14 Tage (Umgebungsvariable `BACKUP_KEEP`). Die Dateien stehen in der Lehrer-Ansicht zum Herunterladen bereit und lassen sich mit „Sicherung einspielen“ zurückholen.

Zusätzlich auf Dateiebene:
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

## Freischalten nach Unterrichtsstand
In der Lehrer-Ansicht hat jede Klasse die Spalte **„Unterrichtsstand“**. Bis zur gewählten Stufe ist alles frei, der Rest bleibt sichtbar, aber mit 🔒 und dem Hinweis, in welchem Thema es drankommt. „🔓 alles frei“ schaltet für die Klasse auf einmal alles frei (Standard). Gäste ohne Anmeldung sehen immer alles. Während eines Wettkampfs oder einer Prüfung gelten keine Sperren.

| Stufe | Thema | wird frei |
|---|---|---|
| 1 | 2.4.1/2.4.2 Zentraleinheit, Mainboard | 3D-Modell, Einschalten, Lexikon/Quiz Mainboard, Chipsatz, Takt |
| 2 | 2.4.3 Prozessoren | CPU und Kühler ein-/ausbauen, Lexikon/Quiz CPU, Kühlung, Szenario Überhitzung |
| 3 | 2.4.4 Arbeitsspeicher | RAM, Lexikon/Quiz RAM, RAM-Szenarien |
| 4 | 2.4.5 Schnittstellen | Busse/Datenfluss, Grafikkarte, PCIe, Anschlüsse, passende Szenarien |
| 5 | 2.4.6 Netzteile | 24-/8-Pin-Stecker, Netzteil-Werkbank, Stromversorgung, Netzteil-Szenarien |
| 6 | 2.4.7 Festplatten | NVMe/M.2, Massenspeicher, Grundaufbau, Bootlaufwerk |
| 7 | 2.4.14 IT-Systeme | PC-Konfigurator, Gehäuse-Einbau, Luftstrom-/Kabel-Szenarien |
| 8 | LF2 03 Betriebs-/Dateisysteme | Szenarien Windows 11, VM |
| 9 | LF2 04 Bootprozess, BIOS/UEFI | BIOS-Setup, CMOS-Batterie, BIOS-Szenarien, Lexikon/Quiz Firmware, CMOS, Debug |
| 10 | LF2 05 Betriebssysteme | 💿 Installation (Windows 11, Ubuntu Server, VirtualBox), Überraschungsfehler, Mix-Quiz – alles |

Die Zuordnung steht in `site/js/stages.js` und lässt sich dort leicht ändern.

## Lernpfad und Auswertung
**Schüler:** Reiter „📋 Aufträge“ in der Seitenleiste – 38 kleine Aufträge, 2–5 je Unterrichtsstufe (z. B. „Dual-Channel richtig bestücken“, „Vom Tastendruck zum Bild“, „XMP aktivieren“). Die App hakt sie automatisch ab, sobald die Handlung erledigt ist; gesperrte Stufen erscheinen mit 🔒. Gäste: Fortschritt nur im Browser.

**Lehrkraft:**
- **📋 Lernpfad:** Tabelle Schüler × Aufträge (✓ mit Zeitpunkt, · offen, 🔒 noch nicht freigeschaltet), Quote je Auftrag; Filter nach Stufe; Klasse über „Schülerinnen und Schüler“ wählen.
- **📊 Auswertung:** Quiz-Trefferquote je Thema, die schwierigsten Fragen mit der häufigsten falschen Antwort, am wenigsten erledigte Aufträge, Szenarien (Versuche, Lösungsquote, Ø Hinweise, Lösung angesehen, Ø Zeit, Ø Starts) und Überraschungsfehler nach Fehlerart.

Die Aufträge stehen in `site/js/tasks.js`.

## Netzteil-Werkbank (🔌 Netzteil)
- **Multimeter:** 24-Pin ATX, 8-Pin EPS, 8-Pin PCIe und SATA-Strom mit Normfarben. Schwarze Spitze auf Masse, rote auf den Pin; Messbereiche V⎓, V~, Ω (Warnung bei Widerstandsmessung unter Spannung). Netzschalter und Büroklammer-Trick (PS_ON auf Masse). Toleranzen nach ATX (±5 %, −12 V ±10 %).
- **Netzteiltester:** Stecker einstecken, alle Spannungen und die Power-Good-Zeit auf einen Blick, LL/HH bei Fehlern.
- **Fehlersuche:** zufällige Prüflinge (in Ordnung, +12 V zu niedrig, 5VSB fehlt, Power Good fehlt, +3,3 V zu hoch) – messen und Diagnose stellen.
- **Effizienz (80 PLUS):** Wirkungsgrad je Klasse und Auslastung (Diagramm, 230 V EU), Leistung aus der Steckdose, Abwärme, kWh und Kosten pro Jahr, Vergleich mit Bronze.

## Gehäuse-Modus: Luftstrom und Kabel
- **Lüfter:** vier Plätze (Front oben/unten, Heck, Deckel). Anklicken: einsetzen (Zuluft) → umdrehen (Abluft) → ausbauen. Pfeile zeigen die Richtung; „💨 Luftstrom anzeigen“ im Info-Fenster des Gehäuses zeigt den Luftweg (blau = kühl, rot = warm).
- **Bewertung:** gut / mittel (nur Zu- oder Abluft, verkehrt herum) / schlecht (keine Lüfter, Lüfter gegeneinander). Daraus und aus losen Kabeln ergeben sich CPU- und GPU-Temperaturen unter Last; ab 90 °C bzw. 88 °C meldet der Start-Ablauf Thermal Throttling.
- **Kabelmanagement:** Jedes Kabel (24-Pin, 8-Pin, PCIe, Front-Panel, Lüfter) anklicken → läuft hinter dem Mainboard-Träger durch die Gummitüllen statt quer durchs Gehäuse.
- **PCIe-Zusatzstrom:** Die Grafikkarte braucht im Gehäuse das 8-Pin-PCIe-Kabel (grüner Ring oben an der Karte). Ohne: VGA-LED, kein Bild.
- **Neue Szenarien:** „Der Gaming-PC wird zu heiß“ (Lüfter falsch, Kabelsalat) und „Neue Grafikkarte – Bildschirm bleibt schwarz“ (PCIe-Strom fehlt). Das Szenario „Umzug ins neue Gehäuse“ verlangt jetzt auch den PCIe-Strom.

## Betriebssysteme installieren (💿 Installation, LF2 05)
Aufträge: **Kassen-PC für Marios Pizza** (Windows 11 auf diesem PC), **Bestellserver** (Ubuntu Server 24.04 in VirtualBox) und freie Installationen (Windows/Ubuntu auf dem PC oder in der VM).
- **VirtualBox:** neue VM mit RAM, CPUs, VDI-Größe, Netzwerk (NAT, Netzwerkbrücke, internes Netz, Host-only), EFI/TPM/Secure Boot. Braucht VT-x im BIOS; Plausibilitätsprüfung gegen den Wirt.
- **Windows 11:** Sprache, Product Key/Edition, Prüfung der Systemanforderungen (TPM/PTT, Secure Boot, UEFI aus dem BIOS bzw. den VM-Einstellungen), Installationsart, Partitionierung (Löschen/Formatieren/Neu; die zweite SSD enthält Kundendaten!), Installation, PC-Name (NetBIOS-Regeln), Kontoart (Microsoft, lokal, Domäne nur Pro), Datenschutz, Geräte-Manager mit fehlenden Treibern (LAN zuerst, dann Windows Update).
- **Ubuntu Server:** Sprache, Tastatur, Installationsart, Netzwerk (DHCP oder statisch mit Subnetz/Gateway/DNS-Prüfung), Speicher (ganze Platte, LVM, ext4/xfs/btrfs), Profil (Hostname- und Benutzernamen-Regeln), OpenSSH, Snaps, Installation, danach **Konsole** mit echten Befehlsausgaben: `ip a`, `ip r`, `hostnamectl`, `lsblk`, `df -h`, `free -h`, `cat /etc/netplan/…`, `systemctl status ssh`, `ping`, `sudo apt update/upgrade`, `sudo vgs/lvs`. Ausgaben passen zu den gewählten Einstellungen (z. B. kein Internet bei falschem Gateway oder NAT statt Brücke).
- **Installationsprotokoll:** wird automatisch aus allen Schritten erstellt, mit Prüfung gegen den Auftrag (Punkte), eigenen Bemerkungen, Druck/PDF und Abgabe an die Lehrkraft. In der Lehrer-Ansicht: Karte „💿 Installationsprotokolle“.
- Nach einer Installation auf diesem PC bootet das Modell von der neuen SSD (Boot-Reihenfolge im BIOS).

## iPhone und Cardboard (v30)
- iPhone: Kopfbereich, Tabs und rechte Leiste halten Abstand zu Uhr, Kamera-Insel und Home-Balken. Hochkant beginnt die rechte Leiste unter den Tabs, die Tabs starten links.
- Cardboard: Seitenverhältnis je Auge korrigiert (Board war gestaucht).
- „Kamera folgt“ ist beim Start aus.

## Leiste oben und Werkbank (v28/v29)
- Oben: **⏻ Einschalten/Ausschalten** (immer erreichbar) und die Bereiche Gehäuse · Netzteil · Installation · Konfigurator · Lexikon · Quiz. Ein zweiter Klick auf den aktiven Bereich führt zurück zum Mainboard (z. B. Gehäuse-Modus verlassen).
- Lernpfad Stufe 2: Reihenfolge CPU ausbauen → Sockel untersuchen → CPU und Kühler einbauen (wird so geprüft).
- Netzteil-Werkbank: Schritt-Anzeige über dem Multimeter; Masse-Pins bekommen automatisch die schwarze, alle anderen die rote Messspitze – die Reihenfolge ist egal. Effizienz-Auftrag zählt bei jeder Eingabe.

## Bereichs-Tabs, Szenario-Prüfung, Cardboard (v27)
- **Bereichs-Tabs oben:** Mainboard · System · Gehäuse · Netzteil · Installation · Konfigurator · Lexikon · Quiz. Ein Klick wechselt den Bereich und schließt den vorherigen; der aktive Bereich ist markiert. Die Ansichts-Werkzeuge (Busse, Explosion, Namen, Drehen, AR, Cardboard …) stehen jetzt immer in der Leiste rechts. Bei wenig Platz rutschen die Tabs unter den Kopfbereich bzw. zeigen nur Symbole.
- **Szenarien:** Die letzte Aufgabe („PC startet …“) gilt erst, wenn der Fehler behoben ist UND danach neu gestartet wurde. Jede Änderung an Hardware, BIOS oder Gehäuse macht den letzten Start ungültig. Ist die Reparatur fertig, kommt der Hinweis „jetzt den PC starten“.
- **Cardboard:** eigene Stereo-Darstellung mit richtiger Schärfe-Ebene (Board-Entfernung) und echtem Augenabstand. Unten einstellbar: Bildabstand („enger/weiter“, passend zu den Linsen) und 3D-Stärke; wird im Browser gespeichert.

## Bedienung und Fehlerbehebungen nach dem Testbericht (v26)
- **Klick-und-Ziel:** Bauteil auf der Ablage antippen → passende Steckplätze leuchten (grün = empfohlen, blau = möglich, rot = passt gerade nicht) → Steckplatz antippen. Das Info-Fenster zeigt, wohin „⬇ Einsetzen“ steckt (z. B. „RAM 3 → DDR5_B2“), RAM wird nach Handbuch zuerst in A2/B2 gesteckt.
- Info-Fenster: Aktionen stehen oben, das 3D-Bild rückt nach links, damit die Ablage sichtbar bleibt.
- Start-Ablauf: „✕“ blendet nur das Fenster aus (Klick auf den Status oben holt es zurück), „⏻ Ausschalten“ schaltet aus. „Entf: BIOS-Setup öffnen“ ist anklickbar. Der Ablauf läuft in Echtzeit (auch nach F10 → Yes).
- „⬇ Einbauen“ ist in Szenarien gesperrt. Gehäuse-Modus: Stromstecker werden beim Verlassen wieder angesteckt; außerhalb von Szenarien zeigt „👉 Nächster Schritt“ die Reihenfolge.
- Sprung-Knöpfe „→“ bei den Aufträgen (Lernpfad) und Szenario-Aufgaben; im Windows-Setup „⚙ Neu starten ins BIOS-Setup“ mit Rückkehr ins Setup.
- Kleinere Korrekturen: Hinweis PTT/CSM/Secure Boot, −12-V-Toleranz, DDR5-Werte im Start-Ablauf, System Time im BIOS, XMP-Zeile, Quiz-Anmeldelink, Konfigurator-Kopieren ohne Popup, Hinweise über Vollbild-Fenstern, Scroll-Hinweis an der rechten Leiste, Start-Fenster neben der Seitenleiste.

## Anmeldeschutz (v25)
- Früher zählte der Server jede Anmeldung pro IP-Adresse (max. 15 in 5 Minuten). Hinter dem Reverse Proxy bzw. im Schulnetz haben aber alle Schüler dieselbe IP – deshalb kam bei vielen Anmeldungen „Zu viele Versuche“.
- Jetzt zählen nur **falsche** Passwörter: höchstens 8 pro Schülername in 5 Minuten (nur dieser Name wird gesperrt), 5 pro Lehrerkonto, und als Notbremse 150 Fehlversuche pro IP. Richtige Anmeldungen und Registrierungen sind unbegrenzt.

## Offline-Betrieb und zweiter M.2-Kühler (v24)
- **Offline:** Beim ersten Aufruf über https speichert der Browser die ganze App (ca. 4 MB, Service Worker). Danach laufen Bauen, Start-Ablauf, Datenfluss, Lexikon, Werkbank und beide Boards auch ohne Netz – auch als App vom iPad-Homebildschirm. Der Knopf „📥 Offline“ zeigt den Stand und speichert auf Wunsch zusätzlich die Handbücher (ca. 30 MB). Anmelden, Bestenliste, Aufträge und Ergebnisse brauchen weiter den Server.
- Updates: Ändert sich eine Datei auf dem Server, lädt der Service Worker die neue Version automatisch nach (Hinweis „neu laden“).
- **B760:** Zusätzlicher „M.2-Kühler 2“ (Zubehör) für die SSD in M2P_SB. Ein Kondensator, der unter der SSD in M2P_SB lag, sitzt jetzt neben dem Steckplatz.

## Vergleichsboard GIGABYTE B550 GAMING X V2 (v23)
- Oben in der Leiste: **„🔁 Board“** wechselt zwischen B760 DS3H GEN5 (Intel, LGA1700, DDR5) und B550 GAMING X V2 (AMD, AM4, DDR4). Die Wahl wird im Browser gespeichert; ein Link mit `?board=b550` oder `?board=b760` öffnet direkt das gewünschte Board.
- B550: eigenes 3D-Modell nach dem Layoutplan des Handbuchs (AM4-Sockel mit Hebel, DDR4, PCIEX16 + PCIEX2 + 3 × x1, M2A_CPU/M2B_SB ohne Kühlkörper, DVI-D/HDMI, Q-Flash-Plus-Taster hinten, keine Debug-LEDs). Alle Bauteile mit eigenen Infotexten und Sprungmarken ins B550-Handbuch.
- CPUs: Ryzen 5 5600G (mit Grafik, nur PCIe 3.0), Ryzen 5 5600X, Ryzen 7 5700X, Ryzen 7 5800X3D, Ryzen 5 3600. Die Datenraten auf den Bussen hängen von der CPU ab.
- Start-Ablauf und Datenfluss laufen auch auf dem B550 (Texte an AMD angepasst). Szenarien, BIOS-Simulation, Konfigurator, Gehäuse-Modus und Installation bleiben beim B760.
- Neue Lexikon-Seite „Vergleich: B760 und B550“. Das B550-Handbuch liegt in `handbuch/GIGABYTE_B550_GAMING_X_V2.pdf`.

## Lexikon: neue Seiten und Sprungmarken ins Handbuch (v22)
- Neue Lexikon-Seiten **„Einbau ins Gehäuse“** (Stufe 7), **„Netzteil-Werkbank“** (Stufe 5) und **„Betriebssysteme installieren“** (Stufe 10, mit Befehlsreferenz) – jeweils mit „Was kann ich in der App machen?“, Knöpfen zum direkten Öffnen und Kontrollfragen. Passende Quiz-Themen sind dazugekommen.
- Jede Lexikon-Seite zeigt oben **„📖 Im Handbuch“** mit Links direkt auf die passende Seite im GEN5-Handbuch (`handbuch.pdf#page=N`). Im Info-Fenster eines Bauteils gibt es zusätzlich „📘 Handbuch S. N“.
- Das GEN5-Handbuch (`GIGABYTE_B760_52757_MAN-EN.pdf`) liegt jetzt im Ordner `handbuch/` und wird mit ins Image gebaut. Die Seitenzahlen gelten nur für dieses Handbuch.
- Korrigiert laut Handbuch: Netzwerk = Realtek **GbE (1 Gbit/s)**, Audio = Realtek High Definition Audio; Treiber laut S. 34 über GIGABYTE Control Center (GCC).

## Als App auf iPad/iPhone
In Safari: Teilen → „Zum Home-Bildschirm“. Die Seite startet dann mit eigenem Symbol im Vollbild (ohne Adressleiste).

## Bedienung
| Aktion | Wirkung |
|---|---|
| Linke Maustaste ziehen (auf Bauteil) | Bauteil herausnehmen / in einen Steckplatz ziehen |
| Linke Maustaste ziehen (daneben) | Ansicht drehen |
| Rechte Maustaste | Ansicht verschieben |
| Doppelklick auf Bauteil | schnell aus- / einbauen |
| E / L / R / D / P | Explosion / Beschriftung / Drehen / alle Busse / Einschalten |
| Leertaste, ← → | Ablauf pausieren, Schritt zurück / vor |
| Entf / F2 (beim Start) | BIOS-Setup öffnen |

**Tablet und Smartphone:** Die Bedienleiste steht als Leiste am rechten Rand (auf dem Handy nur Symbole). Die Seitenleiste ist eine Schublade über „☰“ und schließt sich, wenn das Info-Fenster aufgeht – und umgekehrt. Hochkant erscheint das Info-Fenster als Blatt von unten. Bedienung: ein Finger dreht bzw. zieht ein Bauteil, zwei Finger zoomen und verschieben, **Doppeltippen** baut ein Bauteil schnell aus/ein. Der Konfigurator scrollt auf kleinen Bildschirmen als Ganzes.

**AR (📱):** Auf iPhone/iPad öffnet sich das Mainboard in AR Quick Look in Originalgröße auf dem Tisch – genau so bestückt wie gerade im 3D-Modell (ausgebaute Teile fehlen, im Gehäuse-Modus mit Gehäuse). Das Modell wird beim Antippen im Browser als USDZ-Datei erzeugt (ca. 7 MB). Auf anderen Geräten kann die Datei heruntergeladen werden.

**Cardboard (🥽):** Stereo-Ansicht für Cardboard-Brillen, Handy quer. Kopfbewegung steuert den Blick (beim ersten Mal fragt iOS nach „Bewegung und Ausrichtung“ – erlauben). Mittelpunkt auf ein Bauteil richten und ca. 1,5 s halten (oder Bildschirm/Cardboard-Taste antippen): Bauteile werden aus- bzw. eingebaut, andere Elemente zeigen ihren Namen. Beenden über den Knopf oben in der Mitte. Für echtes Vollbild auf dem iPhone die Seite über „Teilen → Zum Home-Bildschirm“ als App ablegen.

**Meta Quest 3 – Mixed Reality (🥽 Quest MR):** Der Knopf erscheint nur in Browsern mit WebXR (Meta-Quest-Browser). Seite in der Brille öffnen, „Quest MR“ antippen, Zugriff erlauben. Das Mainboard steht dann im echten Raum auf Tischhöhe vor dir (Passthrough), 2-fach vergrößert.
- **Hände:** Daumen und Zeigefinger zusammen (Pinch) an einem Bauteil = greifen, bewegen, loslassen. In der Nähe eines passenden Steckplatzes rastet es ein (grüne Markierung), sonst wandert es zurück auf die Ablage. Kurzer Pinch = Bauteil bzw. Element darunter anzeigen (Infotafel rechts, mit Übersetzung). Pinch auf der Matte = ganzes Modell verschieben.
- **Knopfleiste** vor dem Board mit dem Zeigefinger antippen: Ein/Aus (Start-Ablauf läuft auf der Infotafel), − / + Größe, ↺ neu platzieren, alle aus / alle ein, Ende.
- **Controller** gehen auch: Strahl auf Bauteil richten, Trigger halten und ziehen.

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
site/js/bios.js          BIOS-Setup (UEFI-Menü)
site/js/konfig.js        PC-Konfigurator (Oberfläche)
site/js/konfig-rules.js  Prüfregeln des Konfigurators (Browser und Server)
site/data/catalog.json   mitgelieferter Teilekatalog, Richtpreise und Kundenaufträge
site/js/online.js        Anmeldung, Quiz, Bestenliste
site/js/teacher.js       Lehrer-Ansicht (Konten, Klassen, Wettkampf, Prüfung, Bewertung)
site/data/components.json  Texte und technische Daten der Bauteile
```


## iPhone-Kopf und Cardboard-Abstand (v31)
- Handy hochkant: Der Kopfkasten (Board, Anmelden, Sprache) sitzt etwas tiefer und ist so breit wie die Tab-Leiste.
- Cardboard startet mit Bildabstand 60 mm und 3D 60 %. Die Kamera steht anderthalbmal so weit vom Board weg wie bisher.
- Neue Knöpfe „näher“ und „weiter weg“ (80–300 %). Der Wert bleibt gespeichert; die Bildschärfe-Ebene (Konvergenz) wandert mit.

## iPhone-Feinschliff und Cardboard-Schrauben (v32)
- iPhone hochkant: Zeile 1 enthält Status-Punkt und Boardname, Zeile 2 „Anmelden“ und Sprache.
- Start-Ablauf auf dem Handy: Es stehen nur noch die Schritt-Überschriften da. Ein Tipp auf die Überschrift (ⓘ) blendet die Erklärung ein. „Ausschalten“ ist nur noch als ⏻ zu sehen.
- Cardboard startet mit einem Abstand von 170 %.
- Cardboard: Wer auf das Schraubenende der NVMe schaut, zieht die M.2-Schraube fest oder löst sie. Die Schraube hat Vorrang vor der SSD, mit größerer Trefferfläche.
- Kühler ohne CPU: Statt „Kein freier Steckplatz“ erscheint jetzt der echte Grund: „Erst die CPU einsetzen (und Wärmeleitpaste auftragen)“. Das gilt im Cardboard und am PC.

## Taster, Grafikkarte, I/O-Blende (v33)
- Die Bauteilnamen sind beim Start ausgeblendet („🏷 Namen“ blendet sie ein). Steckplatz-Ziele und Datenweg-Hinweise bleiben trotzdem sichtbar.
- Werkbank: An den PW-Pins von F_PANEL hängt ein kleiner Ein/Aus-Taster am Kabel; anklicken schaltet den PC ein oder aus (auch im Cardboard). Sobald das Board im Gehäuse liegt, verschwindet er.
- Gehäuse: Der Power-Taster vorne schaltet ein und aus, der rote Reset-Taster startet einen laufenden PC neu. Beide funktionieren nur mit angeschlossenem Front-Panel-Kabel.
- Grafikkarte: Das Slotblech ist genau 2 Slots breit, sitzt bündig an der Platine und ist oben für die Schrauben umgebogen. Die Slotblenden des Gehäuses sind um einen halben Slot korrigiert. Die 8-Pin-Buchse hat Kontaktöffnungen und Rastnase; gesteckt ist ein echter Stecker mit Adern zu sehen.
- Gehäuse-Kabel: Sobald das Netzteil eingebaut ist, kommen 24-Pin und 8-Pin aus dem Netzteilkabel; die losen bunten Adern verschwinden. Das Kabel von Heck- und Deckellüfter läuft an der Board-Oberkante entlang statt quer über RAM und CPU.
- I/O-Blende: Die Öffnungen werden aus den echten Anschlüssen des Boards berechnet (B760 und B550). Eingebaut sieht man die Anschlüsse durch die Blende.
- Netzteil und I/O-Blende lassen sich ins Gehäuse ziehen (Zielrahmen wird grün) oder wieder herausziehen. Die Knöpfe gibt es weiterhin.

## Cardboard: Menü und Start-Ablauf per Blick (v34)
- Im Cardboard schweben hinter dem Board drei Tafeln:
  - links das Menü: Ein/Aus, Gehäuse, Busse, Explosion, Namen, Drehen, Ansicht, Ausbauen, Einbauen, dazu näher/weiter weg und „Cardboard beenden“;
  - in der Mitte der Start-Ablauf mit Überschrift, Erklärung und Zurück, Pause/Weiter, Nächster, Tempo, Ausschalten und Ausblenden;
  - rechts der „Nächste Schritt“ im Gehäuse und das ausgewählte Bauteil mit seinen Aktionen.
- Bedienung: Knopf anschauen, bis sich der Ring füllt (1,6 s). Danach ist der Knopf gesperrt, bis man kurz wegschaut. So wird z. B. „Einschalten“ nicht gleich wieder zu „Ausschalten“.
- Die Tafeln zeigen dieselben Knöpfe wie die normale Ansicht, aber nur Funktionen, die im 3D-Bild wirken. Lexikon, Quiz, Netzteil-Werkbank, Installation, Konfigurator und BIOS öffnen eigene Fenster und fehlen deshalb im Cardboard.
- Hinweise (z. B. „Erst die CPU einsetzen“) erscheinen im Cardboard unter dem Fadenkreuz.

## Ablage, Lüfter und Cardboard-Bewegung (v35)
- Ablage (ESD-Matte):
  - Die RAM-Module liegen 2 cm tiefer.
  - Der 2. M.2-Kühler liegt zwischen dem 1. Kühler und dem RAM; beide Kühler sind 1 cm nach links gerückt.
  - Die 24-Pin-Adern sind rechts um ein Drittel kürzer.
- Gehäuse:
  - Das PCIe-Kabel der Grafikkarte (hinter dem Träger verlegt) kommt aus der Tülle unter dem Frontlüfter heraus. Es läuft an der Kartenrückseite hoch, dann quer und von oben auf den Stecker – nicht mehr durch den Lüfter.
  - Ausgebaute Lüfter liegen flach neben dem Gehäuse. Einbauen geht per Klick oder durch Hineinziehen auf den Platzhalter; dabei werden Front-Lüfter zu Zuluft, Heck- und Deckel-Lüfter zu Abluft. Ein Klick auf einen eingebauten Lüfter dreht die Luftrichtung um, ausbauen geht durch Herausziehen.
- Cardboard:
  - Startabstand 290 %.
  - Die Tafeln stehen weiter hinten und höher, ihre Unterkante liegt immer über Gehäuse und Teilen.
  - Neue Gehäuse-Tafel mit dem „Nächsten Schritt“, links hinter dem Gehäuse. Rechts steht die Bauteil-Tafel mit RAM, Chipsatz usw.
  - Menü ohne Einschalten, Drehen und Ansicht, dafür „Bewegen“: links/rechts drehen, steiler/flacher, schieben, näher/weiter, Mitte.
  - „Namen“ funktioniert jetzt auch im Cardboard (als 3D-Schilder).
  - Der Fokusring hat eine sichtbare Spur und läuft bis zum Auslösen voll.
  - Gehäuse-Teile wie Lüfter, Netzteil, Schrauben, Kabel und die Taster lassen sich jetzt auch per Blick anklicken.
  - Die HTML-Hinweise sind im Cardboard ausgeblendet; die Einstellleiste unten ist flacher und ohne näher/weiter.

## Cardboard-Feinschliff (v36)
- Bewegen: Die Kamera gleitet weich und das Board bleibt dabei im Blick.
  - links/rechts geht um das Board herum.
  - steiler/flacher hebt bzw. senkt die Kamera und neigt den Blick mit.
  - schieben geht seitlich.
  - „Mitte“ setzt alles zurück und richtet den Blick neu aus.
- Der Fokusring läuft wie ein Uhrzeiger einmal voll bis zum Auslösen. Vorher war er wegen der Zeichenrichtung unsichtbar.
- Wer ein Bauteil oder einen Board-Bereich anschaut und auslöst, bekommt die Info-Tafel dazu. Sie bleibt offen, bis etwas anderes gewählt oder „✕ Schließen“ angeschaut wird.
- Mainboard-Schrauben, Abstandsbolzen und Slotblech-Schrauben lassen sich per Blick eindrehen; sie haben Vorrang vor der Platine darunter.

## Updates (ab Dezember 2026)
- Portainer-Stack `mainboard-3d` wird aus dem Git-Repository gebaut (Build method „Repository“, `refs/heads/main`, `docker-compose.yml`, Port 8093).
- Jeder Push auf `main` löst über den GitHub-Webhook ein „Pull and redeploy“ aus. `pull_policy: build` sorgt dafür, dass das Image neu gebaut wird.
- Das Daten-Volume (Konten, Ergebnisse) bleibt dabei erhalten. Den Stack nicht mehr löschen.
- Falls der Webhook einmal nicht greift: in Portainer beim Stack auf „Pull and redeploy“ klicken.

## Info-Fenster und Cardboard-Fokus (Dez. 2026)
- PC: Das Info-Fenster beginnt unter der Bereichs-Tab-Leiste und wird nicht mehr überlappt.
- Cardboard: Wer ein Bauteil anschaut, sieht bei halb gefülltem Fokusring die Info-Tafel dazu; bei vollem Ring wird es ein- oder ausgebaut. Die Info-Tafel bleibt auch beim Einschalten des PCs offen.

## Gerätekatalog für das Kundenprojekt

Der Katalog (`site/data/catalog.json`, in der Lehrer-Ansicht unter Konfigurator → Katalog bearbeitbar) enthält neben den PC-Bauteilen auch
Fertiggeräte (`devices`: Laptops, Tablets, Thin Clients, Monitore, Kassen-Zubehör) und Finanzierungswerte (`finance`: Leasingfaktor, Miete, DaaS, Kreditzins).
Das Lernspiel **Kundenprojekt – Marios Pizzakette** (Repo `wam347/kundenprojekt`) lädt diese Daten über `GET /api/catalog`.
Preise also nur hier ändern – das Kundenprojekt übernimmt sie automatisch (alle 15 Minuten oder per „Jetzt neu laden“).
Ein früher gespeicherter Katalog wird beim Abruf automatisch um neue Geräte ergänzt; gespeicherte Preise bleiben erhalten.
