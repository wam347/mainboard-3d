# Mainboard 3D – GIGABYTE B760 DS3H GEN5

Interaktives 3D-Lernmodell für den Unterricht (FISI / TAI).
Alles läuft offline im Schulnetz – three.js liegt lokal im Ordner `site/vendor`.

## Stand
- **Etappe 1:** Board nach Layoutplan und Foto, alle Steckplätze, Chips, Header, I/O-Blende
- **Etappe 2:** Herausnehmbare Teile (CPU, Kühler, 4 × RAM, Grafikkarte, 2 × NVMe, M.2-Kühler,
  CMOS-Batterie, 24-Pin- und 8-Pin-Stecker), Systemcheck und POST-Simulation mit Debug-LEDs
- Etappe 3 (geplant): animierter Boot-Ablauf und Datenfluss
- Etappe 4 (geplant): ausführliche Detailseiten je Komponente
- Etappe 5 (geplant): Quiz, Feinschliff

## Start mit Portainer
**Variante A – aus einem Git-Repository**
1. Diesen Ordner in ein GitHub-Repo hochladen (z. B. `mainboard-3d`).
2. Portainer → *Stacks* → *Add stack* → *Repository*.
3. Repository-URL eintragen, *Compose path*: `docker-compose.yml`.
4. *Deploy the stack* → Aufruf: `http://<server-ip>:8080`

**Variante B – direkt auf dem Server**
```bash
docker compose up -d --build
```

## Lokal testen (ohne Docker)
Die Seite muss über einen Webserver laufen (ES-Module funktionieren nicht per Doppelklick / file://):
```bash
cd site
python -m http.server 8000
```
Dann im Browser `http://localhost:8000` öffnen.

## Inhalte anpassen
Alle Texte, technischen Daten und CPU-Modelle stehen in `site/data/components.json`.
Dort kann man Beschreibungen ändern oder weitere CPU-Modelle ergänzen, ohne Code anzufassen.

## Bedienung
| Aktion | Wirkung |
|---|---|
| Linke Maustaste ziehen (auf Bauteil) | Bauteil herausnehmen / in einen Steckplatz ziehen |
| Linke Maustaste ziehen (daneben) | Ansicht drehen |
| Rechte Maustaste | Ansicht verschieben |
| Doppelklick auf Bauteil | schnell aus- / einbauen |
| E / L / R / C / P | Explosion / Beschriftung / Drehen / Systemcheck / Einschalten |
| Esc | Auswahl schließen |

## Dateien
```
site/index.html          Hauptseite
site/js/main.js          Szene, Bedienung, Regeln, POST-Simulation
site/js/board.js         Platine und fest verlötete Bauteile (Koordinaten aus dem Layoutplan)
site/js/parts.js         herausnehmbare Bauteile
site/js/textures.js      erzeugte Texturen (Siebdruck, Chip-Aufdrucke, Anschlüsse)
site/data/components.json  alle Texte und technischen Daten
```
