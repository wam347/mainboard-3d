// Detailseiten (Lexikon). Jede Seite: Abschnitte (HTML), optional Experten-Abschnitte, Kontrollfragen, interaktive Teile.
// Texte bewusst in einfacher Sprache; Fachbegriffe werden beim ersten Auftreten erklärt.

const C = { cpu: '#ef4444', ram: '#22c55e', power: '#facc15', pcie: '#a855f7', storage: '#3b82f6', pch: '#f97316', rom: '#22d3ee', clk: '#fb923c', io: '#cbd5e1', video: '#e879f9' };

// ---------------------------------------------------------------- kleine Bausteine
const table = (head, rows, cls = '') => `<div class="tbl-wrap"><table class="${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const box = (kind, html) => `<div class="note ${kind}">${html}</div>`;
const merke = (html) => box('merke', `<b>Merke:</b> ${html}`);

// ---------------------------------------------------------------- Diagramme
function blockDiagram() {
  // Blockschaltbild der Plattform (vereinfacht)
  const B = (x, y, w, h, t, s, c, big) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${c}22" stroke="${c}" stroke-width="2"/><text x="${x + w / 2}" y="${y + h / 2 - (s ? 6 : -5)}" text-anchor="middle" class="bt${big ? ' big' : ''}">${t}</text>${s ? `<text x="${x + w / 2}" y="${y + h / 2 + 14}" text-anchor="middle" class="bs">${s}</text>` : ''}</g>`;
  const Lk = (x1, y1, x2, y2, c, t, tx, ty, anchor = 'middle') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>${t ? `<text x="${tx}" y="${ty}" text-anchor="${anchor}" class="lt" fill="${c}">${t}</text>` : ''}`;
  const bottom = [[20, 'SATA', '4 × 6 Gb/s', C.storage], [185, 'USB', 'hinten + Header', C.io], [350, 'LAN · Audio', 'Realtek', C.io], [515, 'x1-Steckplätze', '4 × PCIe 3.0', C.pcie], [680, 'NVMe-SSD', 'M2P_SB · PCIe 4.0 x4', C.storage]];
  return `<figure class="fig"><svg viewBox="0 0 860 500" role="img" aria-label="Blockschaltbild Mainboard">
  ${Lk(365, 75, 210, 75, C.ram, 'DDR5 Kanal A', 288, 65)}${Lk(535, 75, 690, 75, C.ram, 'DDR5 Kanal B', 612, 65)}
  ${Lk(390, 125, 130, 190, C.pcie, 'PCIe 5.0 x16', 230, 140)}${Lk(430, 125, 320, 190, C.video, '', 0, 0)}${Lk(510, 125, 770, 190, C.storage, 'PCIe 4.0 x4', 680, 140)}
  ${Lk(450, 125, 450, 300, C.pch, 'DMI 4.0 x4 · ca. 8 GB/s', 462, 230, 'start')}
  ${bottom.map(([x, , , c]) => Lk(450, 380, x + 75, 430, c, '', 0, 0)).join('')}
  ${Lk(535, 340, 680, 340, C.rom, 'SPI / eSPI', 607, 330)}
  ${B(40, 40, 170, 70, 'RAM', 'DDR5_A1 · A2', C.ram)}${B(365, 25, 170, 100, 'CPU', 'Core i3 / i5 / i7 / i9', C.cpu, true)}${B(690, 40, 170, 70, 'RAM', 'DDR5_B1 · B2', C.ram)}
  ${B(40, 190, 180, 62, 'Grafikkarte', 'PCIEX16', C.pcie)}${B(250, 190, 140, 62, 'HDMI / DP', 'integrierte Grafik', C.video)}${B(680, 190, 180, 62, 'NVMe-SSD', 'M2A_CPU', C.storage)}
  ${B(365, 300, 170, 80, 'Chipsatz', 'Intel B760 (PCH)', C.pch, true)}${B(680, 305, 180, 70, 'BIOS · Super-I/O', 'Firmware, Lüfter, Sensoren', C.rom)}
  ${bottom.map(([x, t, st, c]) => B(x, 430, 150, 58, t, st, c)).join('')}
  </svg><figcaption>Blockschaltbild: Was hängt direkt an der CPU, was am Chipsatz? (vereinfacht)</figcaption></figure>`;
}

function cacheLadder() {
  const rows = [
    ['Register', 'wenige Byte', '&lt; 0,3 ns', 1, C.cpu],
    ['L1-Cache', '80–96 KB pro Kern', 'ca. 1 ns', 1.3, C.cpu],
    ['L2-Cache', '1,25–2 MB pro P-Core', 'ca. 4 ns', 2.2, C.pch],
    ['L3-Cache', '12–36 MB (gemeinsam)', 'ca. 15 ns', 3.4, C.clk],
    ['Arbeitsspeicher', '16–256 GB', 'ca. 80 ns', 4.6, C.ram],
    ['NVMe-SSD', '0,5–4 TB', 'ca. 50 µs', 8.4, C.storage],
    ['Festplatte (HDD)', '1–20 TB', 'ca. 8 ms', 10.6, C.io],
  ];
  return `<figure class="fig"><div class="ladder">${rows.map(([n, s, t, w, c]) => `
    <div class="lad-row"><span class="lad-n">${n}</span><div class="lad-bar"><i style="width:${w / 10.6 * 100}%;background:${c}"></i></div><span class="lad-t">${t}</span><span class="lad-s">${s}</span></div>`).join('')}
  </div><figcaption>Speicherhierarchie: je weiter unten, desto größer – aber desto langsamer. Balken = Zugriffszeit (logarithmisch). Werte sind Größenordnungen.</figcaption></figure>`;
}

function cycleDiagram() {
  const st = [['1 · Holen', 'Fetch', 'Befehl aus dem Cache/RAM laden'], ['2 · Dekodieren', 'Decode', 'Was soll getan werden?'], ['3 · Ausführen', 'Execute', 'Rechenwerk (ALU) rechnet'], ['4 · Zurückschreiben', 'Write Back', 'Ergebnis ins Register']];
  const pos = [[300, 40], [520, 160], [300, 280], [80, 160]];
  return `<figure class="fig"><svg viewBox="0 0 600 340" role="img" aria-label="Befehlszyklus">
    <circle cx="300" cy="170" r="120" fill="none" stroke="#334155" stroke-width="3" stroke-dasharray="8 8"/>
    <text x="300" y="165" text-anchor="middle" class="bt big">Befehlszyklus</text><text x="300" y="188" text-anchor="middle" class="bs">bei 4,6 GHz: 4,6 Mrd. Takte pro Sekunde</text>
    ${st.map(([a, b, c], i) => `<g><rect x="${pos[i][0] - 85}" y="${pos[i][1] - 30}" width="170" height="62" rx="10" fill="${C.cpu}22" stroke="${C.cpu}" stroke-width="2"/><text x="${pos[i][0]}" y="${pos[i][1] - 6}" text-anchor="middle" class="bt">${a}</text><text x="${pos[i][0]}" y="${pos[i][1] + 16}" text-anchor="middle" class="bs">${c}</text></g>`).join('')}
  </svg><figcaption>Jeder Befehl durchläuft diese Schritte. Moderne CPUs bearbeiten viele Befehle gleichzeitig in verschiedenen Stufen (Pipelining).</figcaption></figure>`;
}

function ddrSignal() {
  // Takt und Daten an beiden Flanken
  let clk = 'M 20 60', data = '';
  for (let i = 0; i < 8; i++) { const x = 20 + i * 70; clk += ` L ${x} 30 L ${x + 35} 30 L ${x + 35} 60 L ${x + 70} 60`; }
  for (let i = 0; i < 16; i++) { const x = 20 + i * 35; data += `<rect x="${x + 2}" y="95" width="31" height="26" rx="4" fill="${C.ram}33" stroke="${C.ram}"/><text x="${x + 17.5}" y="113" text-anchor="middle" class="bs">${i + 1}</text>`; }
  return `<figure class="fig"><svg viewBox="0 0 600 140" role="img" aria-label="Double Data Rate">
    <text x="20" y="20" class="bs">Takt (z. B. 2800 MHz)</text><path d="${clk}" fill="none" stroke="${C.clk}" stroke-width="3"/>
    <text x="20" y="90" class="bs">Daten: bei jeder steigenden UND fallenden Flanke → 5600 MT/s</text>${data}
  </svg><figcaption>DDR = Double Data Rate: pro Takt werden zwei Datenpakete übertragen.</figcaption></figure>`;
}

function dramCell() {
  return `<figure class="fig small"><svg viewBox="0 0 320 170" role="img" aria-label="DRAM-Zelle">
    <line x1="20" y1="40" x2="300" y2="40" stroke="${C.clk}" stroke-width="3"/><text x="300" y="30" text-anchor="end" class="bs">Wortleitung (Adresse)</text>
    <line x1="60" y1="20" x2="60" y2="160" stroke="${C.ram}" stroke-width="3"/><text x="68" y="160" class="bs">Bitleitung (Daten)</text>
    <rect x="130" y="70" width="44" height="40" rx="6" fill="#1e293b" stroke="#94a3b8"/><text x="152" y="95" text-anchor="middle" class="bs">T</text>
    <line x1="152" y1="40" x2="152" y2="70" stroke="#94a3b8" stroke-width="2"/><line x1="60" y1="90" x2="130" y2="90" stroke="#94a3b8" stroke-width="2"/>
    <line x1="174" y1="90" x2="230" y2="90" stroke="#94a3b8" stroke-width="2"/><line x1="230" y1="72" x2="230" y2="108" stroke="#e2e8f0" stroke-width="4"/><line x1="242" y1="72" x2="242" y2="108" stroke="#e2e8f0" stroke-width="4"/>
    <text x="236" y="130" text-anchor="middle" class="bs">Kondensator</text><text x="236" y="146" text-anchor="middle" class="bs">geladen = 1</text>
  </svg><figcaption>Eine DRAM-Zelle: 1 Transistor + 1 Kondensator. Der Kondensator verliert Ladung und muss ständig aufgefrischt werden (Refresh).</figcaption></figure>`;
}

function buck() {
  return `<figure class="fig"><svg viewBox="0 0 640 220" role="img" aria-label="Spannungswandler-Phase">
    <rect x="20" y="80" width="90" height="60" rx="8" fill="${C.power}22" stroke="${C.power}" stroke-width="2"/><text x="65" y="108" text-anchor="middle" class="bt">12 V</text><text x="65" y="128" text-anchor="middle" class="bs">8-Pin</text>
    <line x1="110" y1="110" x2="160" y2="110" stroke="${C.power}" stroke-width="4"/>
    <rect x="160" y="60" width="110" height="100" rx="8" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/><text x="215" y="95" text-anchor="middle" class="bt">MOSFETs</text><text x="215" y="117" text-anchor="middle" class="bs">schalten schnell</text><text x="215" y="135" text-anchor="middle" class="bs">ein und aus</text>
    <rect x="215" y="10" width="140" height="34" rx="8" fill="${C.clk}22" stroke="${C.clk}"/><text x="285" y="32" text-anchor="middle" class="bs">PWM-Controller</text><line x1="240" y1="44" x2="230" y2="60" stroke="${C.clk}" stroke-width="2"/>
    <line x1="270" y1="110" x2="310" y2="110" stroke="#94a3b8" stroke-width="4"/>
    <path d="M310 110 q 15 -25 30 0 q 15 -25 30 0 q 15 -25 30 0 q 15 -25 30 0" fill="none" stroke="#e2e8f0" stroke-width="4"/><text x="370" y="80" text-anchor="middle" class="bs">Spule (Choke)</text>
    <line x1="430" y1="110" x2="520" y2="110" stroke="${C.cpu}" stroke-width="4"/>
    <line x1="470" y1="110" x2="470" y2="150" stroke="#94a3b8" stroke-width="3"/><line x1="452" y1="150" x2="488" y2="150" stroke="#e2e8f0" stroke-width="4"/><line x1="452" y1="160" x2="488" y2="160" stroke="#e2e8f0" stroke-width="4"/><text x="470" y="185" text-anchor="middle" class="bs">Kondensator glättet</text>
    <rect x="520" y="80" width="100" height="60" rx="8" fill="${C.cpu}22" stroke="${C.cpu}" stroke-width="2"/><text x="570" y="108" text-anchor="middle" class="bt">CPU</text><text x="570" y="128" text-anchor="middle" class="bs">ca. 1,2 V</text>
  </svg><figcaption>Eine Phase des Spannungswandlers (Abwärtswandler). Das Board hat 8+2+1 solcher Phasen, die abwechselnd arbeiten.</figcaption></figure>`;
}

function atxPinout() {
  const pins = [
    [1, '+3,3 V', '#f28c28'], [2, '+3,3 V', '#f28c28'], [3, 'Masse', '#151515'], [4, '+5 V', '#d62828'], [5, 'Masse', '#151515'], [6, '+5 V', '#d62828'], [7, 'Masse', '#151515'], [8, 'Power Good', '#8a8f96'], [9, '+5 V SB', '#8e44ad'], [10, '+12 V', '#f5d000'], [11, '+12 V', '#f5d000'], [12, '+3,3 V', '#f28c28'],
    [13, '+3,3 V', '#f28c28'], [14, '−12 V', '#2a6dd6'], [15, 'Masse', '#151515'], [16, 'PS_ON', '#2e9e44'], [17, 'Masse', '#151515'], [18, 'Masse', '#151515'], [19, 'Masse', '#151515'], [20, 'frei', '#3a3d42'], [21, '+5 V', '#d62828'], [22, '+5 V', '#d62828'], [23, '+5 V', '#d62828'], [24, 'Masse', '#151515'],
  ];
  const cell = ([n, t, c]) => `<div class="pin" style="--pc:${c}"><i></i><b>${n}</b><span>${t}</span></div>`;
  return `<figure class="fig"><div class="pinout"><div class="prow">${pins.slice(0, 12).map(cell).join('')}</div><div class="prow">${pins.slice(12).map(cell).join('')}</div></div>
  <figcaption>24-Pin-ATX-Stecker: Pin-Nummern und Aderfarben (Standard). Pin 20 ist bei heutigen Netzteilen nicht belegt.</figcaption></figure>`;
}

function uefiPhases() {
  const ph = [['SEC', 'Security', 'CPU startet, Cache dient als Mini-Speicher'], ['PEI', 'Pre-EFI Init', 'RAM wird eingerichtet (Speichertraining)'], ['DXE', 'Driver Execution', 'Treiber, Geräte, PCIe-Erkennung'], ['BDS', 'Boot Device Select', 'Bootreihenfolge, Laufwerk wählen'], ['TSL', 'Transient System Load', 'Bootloader läuft'], ['RT', 'Runtime', 'Betriebssystem übernimmt']];
  return `<figure class="fig"><div class="chev">${ph.map(([a, b, c], i) => `<div class="ch" style="--i:${i}"><b>${a}</b><small>${b}</small><span>${c}</span></div>`).join('')}</div>
  <figcaption>Die Phasen der UEFI-Firmware vom Einschalten bis zum Betriebssystem.</figcaption></figure>`;
}

function dividerChain() {
  const steps = [32768, 16384, 8192, 4096, 2048, 1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 1];
  return `<figure class="fig"><div class="divchain">${steps.map((s, i) => `<span class="${i === 0 ? 'q' : i === steps.length - 1 ? 'one' : ''}">${s.toLocaleString('de-DE')} Hz</span>`).join('<i>÷2</i>')}</div>
  <figcaption>32 768 = 2¹⁵. Nach 15 Halbierungen bleibt genau 1 Schwingung pro Sekunde – der Sekundentakt der Echtzeituhr.</figcaption></figure>`;
}

function pcieSlots() {
  const s = [['x1', 1], ['x4', 4], ['x8', 8], ['x16', 16]];
  return `<figure class="fig"><div class="slots">${s.map(([n, l]) => `<div class="sl"><b>${n}</b><div class="slb" style="width:${8 + l * 5.2}%"><i></i></div><span>${l} Lane${l > 1 ? 's' : ''}</span></div>`).join('')}</div>
  <figcaption>Steckplatzgrößen. Auf diesem Board sind die x1-Steckplätze mechanisch x16 lang – elektrisch aber nur x1.</figcaption></figure>`;
}

function nandLevels() {
  const t = [['SLC', 1, 2], ['MLC', 2, 4], ['TLC', 3, 8], ['QLC', 4, 16]];
  return `<figure class="fig"><div class="nand">${t.map(([n, b, s]) => `<div class="nr"><b>${n}</b><div class="lv">${Array.from({ length: s }, (_, i) => `<i style="opacity:${0.35 + 0.65 * i / (s - 1)}"></i>`).join('')}</div><span>${b} Bit = ${s} Ladungsstufen</span></div>`).join('')}</div>
  <figcaption>Je mehr Bits pro Zelle, desto mehr Speicher auf gleicher Fläche – aber die Stufen liegen enger zusammen: langsamer und weniger Schreibzyklen.</figcaption></figure>`;
}

function m2Keys() {
  return `<figure class="fig"><div class="m2k">
    <div><b>M-Key</b><div class="mk"><i style="left:78%"></i></div><span>PCIe x4 (NVMe) – dieses Board</span></div>
    <div><b>B-Key</b><div class="mk"><i style="left:14%"></i></div><span>SATA oder PCIe x2</span></div>
    <div><b>B+M-Key</b><div class="mk"><i style="left:14%"></i><i style="left:78%"></i></div><span>passt in beide, max. x2</span></div>
  </div><div class="m2len">${[['2230', 30], ['2242', 42], ['2260', 60], ['2280', 80], ['22110', 110]].map(([n, l]) => `<div><i style="width:${l / 110 * 100}%"></i><span>${n} · 22 × ${l} mm</span></div>`).join('')}</div>
  <figcaption>M.2-Kerbe (Key) bestimmt die Schnittstelle, die Zahl die Größe: 2280 = 22 mm breit, 80 mm lang.</figcaption></figure>`;
}

function heatPath() {
  const s = [['CPU-Kern', 'bis 100 °C', C.cpu], ['Heatspreader', 'Metalldeckel', '#94a3b8'], ['Wärmeleitpaste', 'füllt Luftspalte', '#cbd5e1'], ['Kühlerboden', 'Kupfer', '#c87a45'], ['Lamellen', 'Aluminium', '#cbd5e1'], ['Luft', 'Lüfter bläst', '#38bdf8']];
  return `<figure class="fig"><div class="heat">${s.map(([a, b, c]) => `<div style="--c:${c}"><b>${a}</b><span>${b}</span></div>`).join('<i>→</i>')}</div>
  <figcaption>Der Weg der Wärme von der CPU in die Raumluft.</figcaption></figure>`;
}

function troubleshoot() {
  const Q = (q, a) => `<div class="tq"><b>${q}</b><span>${a}</span></div>`;
  return `<figure class="fig"><div class="tflow">
    ${Q('Gar keine Reaktion?', 'Netzteil-Schalter, Netzkabel, 24-Pin-Stecker, Front-Panel-Kabel (PW) prüfen')}
    ${Q('CPU-LED bleibt an', '8-Pin-Stecker? CPU richtig eingesetzt? BIOS unterstützt die CPU?')}
    ${Q('DRAM-LED bleibt an', 'RAM neu einstecken, Module einzeln testen, Steckplatz A2 verwenden')}
    ${Q('VGA-LED bleibt an', 'Grafikkarte richtig gesteckt + Strom? F-CPU ohne Grafikkarte? Monitor-Anschluss?')}
    ${Q('BOOT-LED bleibt an', 'Startlaufwerk eingebaut? Bootreihenfolge im BIOS?')}
    ${Q('Startet und geht sofort aus', 'Kühler montiert? Kurzschluss (Abstandsbolzen)? Überhitzung?')}
  </div><figcaption>Systematische Fehlersuche mit den Debug-LEDs.</figcaption></figure>`;
}

// ---------------------------------------------------------------- Seiten
export const PAGES = [
  {
    id: 'board', title: 'Das Mainboard', cat: 'board', items: ['board', 'pcie1'],
    manual: [[4, '1-1 Board-Layout'], [7, '2-2 Technische Daten']],
    lead: 'Das Mainboard ist die zentrale Platine im PC. Alle anderen Bauteile werden darauf gesteckt oder daran angeschlossen.',
    sections: [
      { h: 'Was macht ein Mainboard?', html: `<p>Das Mainboard (auch Hauptplatine oder Motherboard) hat vier Hauptaufgaben:</p>
        <ul><li><b>Verbinden:</b> Leiterbahnen verbinden CPU, RAM, Grafikkarte, Laufwerke und Anschlüsse.</li>
        <li><b>Versorgen:</b> Es verteilt den Strom vom Netzteil und erzeugt eigene Spannungen (z. B. für die CPU).</li>
        <li><b>Steuern:</b> Der Chipsatz regelt den Datenverkehr zu USB, SATA, Netzwerk und Audio.</li>
        <li><b>Starten:</b> Die Firmware (UEFI) im BIOS-Chip prüft die Hardware und startet das Betriebssystem.</li></ul>` },
      { h: 'Blockschaltbild', html: blockDiagram() + merke('Die schnellsten Verbindungen (RAM, Grafikkarte, erste M.2-SSD) gehen <b>direkt zur CPU</b>. Alles andere läuft über den <b>Chipsatz</b> und teilt sich den DMI-Link.') },
      { h: 'Formfaktoren', html: table(['Formfaktor', 'Größe', 'Steckplätze', 'Einsatz'], [
        ['E-ATX', '30,5 × 33,0 cm', 'bis 7', 'Workstations, High-End'],
        ['<b>ATX</b>', '<b>30,5 × 24,4 cm</b>', '<b>bis 7</b>', '<b>Standard-PC – dieses Board</b>'],
        ['Micro-ATX', '24,4 × 24,4 cm', 'bis 4', 'Büro-PC, kleine Gehäuse'],
        ['Mini-ITX', '17,0 × 17,0 cm', '1', 'Mini-PC, HTPC']]) +
        '<p>Der Formfaktor legt Größe, Lage der Schraublöcher und der I/O-Blende fest. Ein kleineres Board passt in ein größeres Gehäuse, umgekehrt nicht.</p>' },
      { h: 'Das GIGABYTE B760 DS3H GEN5 auf einen Blick', html: table(['Merkmal', 'Wert'], [
        ['Sockel', 'LGA1700 – Intel Core 12., 13. und 14. Generation'], ['Chipsatz', 'Intel B760'], ['RAM', '4 × DDR5, max. 256 GB, Dual-Channel'],
        ['Erweiterung', '1 × PCIe 5.0 x16 (CPU), 4 × PCIe 3.0 x1 (Chipsatz)'], ['Laufwerke', '2 × M.2 PCIe 4.0 x4, 4 × SATA 6 Gb/s'],
        ['Spannungswandler', '8+2+1 Phasen'], ['Firmware', '128 Mbit SPI-Flash, AMI UEFI'], ['Netzwerk', 'Realtek 1 Gbit/s'], ['Platine', '6 Lagen']]) },
      { h: 'Wie ist eine Platine aufgebaut?', expert: true, html: `<p>Die Platine besteht aus mehreren Lagen (Layer) aus Glasfaser-Epoxid mit Kupferschichten dazwischen. Dieses Board hat <b>6 Lagen</b>: außen die Leiterbahnen für Signale, innen meist Masse- und Versorgungsflächen. Mehr Lagen erlauben kürzere, besser abgeschirmte Leitungen – wichtig für sehr schnelle Signale wie PCIe 5.0 oder DDR5.</p>
        <p>Die grüne, hier schwarze Schicht ist <b>Lötstopplack</b>. Die weiße Schrift heißt <b>Siebdruck</b> (Silkscreen) und zeigt Namen der Steckplätze, z. B. <code>PCIEX16</code> oder <code>DDR5_A2</code>.</p>` },
    ],
    quiz: [
      ['Welche drei Bauteile sind direkt mit der CPU verbunden?', 'Arbeitsspeicher (DDR5), die Grafikkarte im PCIEX16 und die NVMe-SSD in M2A_CPU.'],
      ['Wie groß ist ein ATX-Mainboard?', '30,5 × 24,4 cm.'],
      ['Warum kann der DMI-Link ein Engpass sein?', 'Alle Geräte am Chipsatz (USB, SATA, LAN, zweite M.2-SSD …) müssen sich diese eine Verbindung zur CPU teilen.'],
    ],
  },
  {
    id: 'cpu', title: 'Prozessor (CPU)', cat: 'cpu', items: ['cpu', 'socket'], cpu: true,
    manual: [[10, '2-3 CPU und CPU-Kühler einbauen']],
    lead: 'Die CPU (Central Processing Unit) ist das Rechenwerk des Computers. Sie führt die Befehle aller Programme aus.',
    sections: [
      { h: 'Aufgabe der CPU', html: `<p>Jedes Programm besteht aus sehr vielen einfachen Befehlen: Zahlen addieren, vergleichen, Daten verschieben. Die CPU arbeitet diese Befehle im <b>Takt</b> ab – Milliarden Mal pro Sekunde.</p>` + cycleDiagram() },
      { h: 'Kerne und Threads', html: `<p>Ein <b>Kern</b> (Core) ist ein vollständiges Rechenwerk. Mehrere Kerne können gleichzeitig an verschiedenen Aufgaben arbeiten.</p>
        <ul><li><b>P-Cores</b> (Performance-Kerne): groß und schnell, für Spiele und rechenintensive Programme. Jeder P-Core kann dank <b>Hyper-Threading</b> zwei Aufgaben (Threads) abwechselnd bearbeiten.</li>
        <li><b>E-Cores</b> (Effizienz-Kerne): klein und sparsam, für Hintergrundaufgaben. Ein E-Core bearbeitet einen Thread. Vier E-Cores bilden einen Cluster.</li></ul>
        <p><b>Threads = 2 × P-Cores + E-Cores.</b> Beispiel i5-13400: 2 × 6 + 4 = 16 Threads.</p>
        <div class="cpu-sel"><label>Modell: <select id="cpu-model"></select></label></div><div id="cpu-map"></div>` },
      { h: 'Taktfrequenz', html: `<p>Der Takt gibt an, wie oft pro Sekunde die CPU einen Arbeitsschritt macht. 1 GHz = 1 Milliarde Takte pro Sekunde.</p>
        <p class="formula">CPU-Takt = Basistakt (BCLK) × Multiplikator</p>
        <div class="calc" id="clock-calc"></div>
        <ul><li><b>Basistakt:</b> garantierter Takt bei normaler Last.</li><li><b>Turbo:</b> die CPU taktet automatisch höher, solange Temperatur und Strom es erlauben.</li></ul>
        ${merke('Ein höherer Takt allein macht eine CPU nicht automatisch schneller. Wichtig sind auch Anzahl der Kerne, Cache und Architektur.')}` },
      { h: 'Cache – der schnelle Zwischenspeicher', html: `<p>Der RAM ist für die CPU viel zu langsam: Ein Zugriff dauert rund 80 ns – in dieser Zeit könnte ein Kern über 300 Takte arbeiten. Deshalb hat die CPU eigene, sehr schnelle Speicher: den <b>Cache</b>.</p>` + cacheLadder() +
        `<ul><li><b>L1:</b> winzig, direkt im Kern, getrennt für Befehle und Daten.</li><li><b>L2:</b> größer, pro Kern bzw. pro E-Cluster.</li><li><b>L3:</b> groß, gemeinsam für alle Kerne.</li></ul>` },
      { h: 'Vergleich der Modelle', html: '<div id="cpu-table"></div><p class="src">Herstellerangaben Intel. Turbo = maximaler Turbotakt der P-Cores.</p>' },
      { h: 'Was bedeuten die Buchstaben?', html: table(['Endung', 'Bedeutung', 'Beispiel'], [
        ['(keine)', 'normales Modell mit integrierter Grafik', 'i5-13400'], ['F', 'ohne integrierte Grafik – Grafikkarte nötig!', 'i5-13400F'],
        ['K', 'freier Multiplikator (übertaktbar, aber nur mit Z-Chipsatz)', 'i7-14700K'], ['KF', 'übertaktbar, ohne Grafik', 'i9-14900KF'], ['T', 'stromsparend (niedrige Leistung)', 'i5-13400T']]) },
      { h: 'Leistungsaufnahme (TDP)', expert: true, html: `<p>Intel gibt zwei Werte an: <b>Processor Base Power (PBP)</b> ist die Leistung bei Basistakt, <b>Maximum Turbo Power (MTP)</b> die Spitze im Turbo. Der i9-14900K darf kurzzeitig bis 253 W aufnehmen – das muss das VRM liefern und der Kühler abführen.</p>
        <p>Bei ca. 1,25 V und 253 W fließen etwa <b>200 A</b> (I = P / U). Deshalb braucht die CPU viele Spannungswandler-Phasen.</p>` },
      { h: 'Der Sockel LGA1700', html: `<p><b>LGA</b> = Land Grid Array. Die 1700 Federkontakte sitzen im Sockel, die CPU hat nur flache Kontaktflächen. Ein Stahlbügel drückt die CPU gleichmäßig an.</p>
        <ol><li>Hebel seitlich aushaken und hochklappen.</li><li>Bügel (Lastplatte) aufklappen.</li><li>CPU senkrecht einlegen – Kerben und goldenes Dreieck zeigen die Richtung.</li><li>Bügel schließen, Hebel einrasten. Die Schutzkappe springt dabei ab.</li></ol>
        ${box('warn', '<b>Achtung:</b> Verbogene Kontakte im Sockel sind der häufigste Montageschaden. Nie mit den Fingern berühren!')}` },
    ],
    quiz: [
      ['Wie viele Threads hat eine CPU mit 8 P-Cores und 16 E-Cores?', '2 × 8 + 16 = 32 Threads (i9-14900K).'],
      ['Berechne den Takt: BCLK 100 MHz, Multiplikator 56.', '100 MHz × 56 = 5600 MHz = 5,6 GHz.'],
      ['Warum braucht die CPU einen Cache?', 'Der RAM ist zu langsam. Häufig gebrauchte Daten liegen im schnellen Cache direkt in der CPU.'],
      ['Ein Kunde kauft einen i5-13400F und schließt den Monitor am Mainboard an. Was passiert?', 'Kein Bild: Das F-Modell hat keine integrierte Grafik. Eine Grafikkarte ist nötig.'],
    ],
  },
  {
    id: 'ram', title: 'Arbeitsspeicher (RAM)', cat: 'ram', items: ['ram', 'ramslots'],
    manual: [[13, '2-4 Arbeitsspeicher einbauen (empfohlene Bestückung)']],
    lead: 'Im Arbeitsspeicher liegen alle Programme und Daten, mit denen der Computer gerade arbeitet.',
    sections: [
      { h: 'Was ist RAM?', html: `<p>RAM heißt <b>Random Access Memory</b> – Speicher mit wahlfreiem Zugriff: Jede Speicherstelle kann direkt angesprochen werden. RAM ist sehr schnell, aber <b>flüchtig</b>: Ohne Strom sind alle Daten weg.</p>` + dramCell() +
        table(['', 'DRAM (Arbeitsspeicher)', 'SRAM (Cache)'], [['Aufbau', '1 Transistor + 1 Kondensator', '6 Transistoren'], ['Geschwindigkeit', 'schnell', 'sehr schnell'], ['Preis pro GB', 'günstig', 'sehr teuer'], ['Refresh nötig', 'ja', 'nein']]) },
      { h: 'DDR – Double Data Rate', html: ddrSignal() + `<p><b>MT/s</b> heißt Megatransfers pro Sekunde. DDR5-5600 überträgt 5600 Millionen Datenpakete pro Sekunde bei einem Takt von 2800 MHz. Oft wird fälschlich „5600 MHz“ gesagt.</p>` },
      { h: 'DDR3, DDR4 und DDR5 im Vergleich', html: table(['', 'DDR3', 'DDR4', 'DDR5'], [
        ['Spannung', '1,5 V (DDR3L 1,35 V)', '1,2 V', '1,1 V'], ['Geschwindigkeit', '800–2133 MT/s', '1600–3200 MT/s', 'ab 4800 MT/s'],
        ['Pins (DIMM)', '240', '288', '288'], ['Pins (SO-DIMM)', '204', '260', '262'], ['max. pro Modul (Desktop)', '8 GB', '32 GB', '64 GB'],
        ['Spannungsregler', 'auf dem Mainboard', 'auf dem Mainboard', '<b>auf dem Modul (PMIC)</b>'], ['Kanäle pro Modul', '1 × 64 Bit', '1 × 64 Bit', '<b>2 × 32 Bit</b>'], ['On-Die-ECC', 'nein', 'nein', 'ja']]) +
        merke('Jede Generation hat die Kerbe an einer anderen Stelle. DDR4 passt <b>nicht</b> in einen DDR5-Steckplatz.') },
      { h: 'Dual-Channel', html: `<p>Das Board hat zwei <b>Speicherkanäle</b> (A und B). Steckt in jedem Kanal ein Modul, kann die CPU auf beide gleichzeitig zugreifen – die Bandbreite verdoppelt sich.</p>
        ${table(['Anzahl Module', 'Steckplätze laut Handbuch', 'Betrieb'], [['1', 'DDR5_A2', 'Single-Channel'], ['2', '<b>DDR5_A2 + DDR5_B2</b>', 'Dual-Channel'], ['4', 'alle', 'Dual-Channel']])}
        <div class="calc" id="ram-calc"></div>` },
      { h: 'Bauformen', html: table(['Bauform', 'Einsatz', 'Besonderheit'], [
        ['DIMM', 'Desktop-PC', 'ca. 13,3 cm lang'], ['SO-DIMM', 'Notebook, Mini-PC', 'ca. 7 cm lang'], ['LPDDR', 'Notebook, Tablet', 'fest verlötet, sehr sparsam'],
        ['RDIMM (registered)', 'Server', 'mit Puffer-Chip, ECC, große Kapazität']]) },
      { h: 'Timings, XMP und ECC', expert: true, html: `<p><b>CL (CAS Latency)</b> ist die Wartezeit in Takten, bis nach einer Anfrage Daten kommen. Entscheidend ist die Zeit in Nanosekunden:</p>
        <p class="formula">Latenz (ns) = CL × 2000 ÷ Datenrate (MT/s)</p>
        <p>DDR5-5600 CL40 → 40 × 2000 ÷ 5600 ≈ 14,3 ns. DDR4-3200 CL16 → 10 ns. DDR5 hat also höhere Bandbreite, aber nicht unbedingt kürzere Wartezeit.</p>
        <p><b>XMP</b> (Extreme Memory Profile) ist ein gespeichertes Profil auf dem Modul. Wird es im BIOS aktiviert, läuft der RAM schneller als der Standard. Beim B760 ist das erlaubt.</p>
        <p><b>ECC</b> (Error Correction Code) erkennt und korrigiert Bitfehler – wichtig bei Servern. DDR5 hat <b>On-Die-ECC</b> im Chip, das ersetzt aber kein echtes ECC-Modul.</p>` },
    ],
    quiz: [
      ['Warum heißt RAM „flüchtig“?', 'Ohne Strom gehen alle Daten verloren.'],
      ['Welche Bandbreite hat ein Kanal DDR5-5600?', '5600 MT/s × 8 Byte = 44 800 MB/s ≈ 44,8 GB/s.'],
      ['Ein Kunde steckt zwei Module in A1 und A2. Was ist falsch?', 'Beide stecken in Kanal A → Single-Channel. Richtig: A2 + B2.'],
      ['Nenne zwei Neuerungen von DDR5.', 'Spannungsregler (PMIC) auf dem Modul, 2 × 32-Bit-Subkanäle, On-Die-ECC, höhere Datenraten.'],
    ],
  },
  {
    id: 'chipset', title: 'Chipsatz (PCH)', cat: 'pch', items: ['chipset', 'usbhub'],
    manual: [[7, '2-2 Technische Daten (Chipsatz, USB, SATA)']],
    lead: 'Der Chipsatz ist der Verteiler für alle Geräte, die nicht direkt an der CPU hängen.',
    sections: [
      { h: 'Aufgaben', html: `<p>Intel nennt den Chipsatz <b>PCH</b> (Platform Controller Hub). Er enthält Controller für USB, SATA, Netzwerk und Audio, stellt zusätzliche PCIe-Lanes bereit und erzeugt den Systemtakt. Außerdem sitzt darin die <b>Echtzeituhr (RTC)</b> mit dem CMOS-Speicher.</p>` + blockDiagram() },
      { h: 'DMI – die Verbindung zur CPU', html: `<p>CPU und Chipsatz sind über den <b>DMI-Link</b> (Direct Media Interface) verbunden. Beim B760 ist das DMI 4.0 x4 mit rund 8 GB/s pro Richtung. Alle Daten von USB, SATA, LAN und der zweiten M.2-SSD müssen hier durch.</p>` + merke('Wer mehrere sehr schnelle SSDs gleichzeitig nutzt, merkt den DMI-Engpass. Deshalb gehört das Systemlaufwerk in M2A_CPU.') },
      { h: 'Chipsätze im Vergleich', html: table(['', 'B760', 'H770', 'Z790'], [
        ['Verbindung zur CPU', 'DMI 4.0 x4', 'DMI 4.0 x8', 'DMI 4.0 x8'], ['PCIe-4.0-Lanes (Chipsatz)', '10', '16', '20'], ['PCIe-3.0-Lanes (Chipsatz)', '4', '8', '8'],
        ['CPU übertakten', 'nein', 'nein', 'ja'], ['RAM übertakten (XMP)', 'ja', 'ja', 'ja'], ['Zielgruppe', 'Mittelklasse', 'obere Mittelklasse', 'Enthusiasten']]) +
        '<p class="src">Quelle: Intel-Chipsatzangaben, zusammengefasst. Die CPU selbst liefert bei allen zusätzlich 16 × PCIe 5.0 und 4 × PCIe 4.0.</p>' },
    ],
    quiz: [
      ['Wofür steht PCH?', 'Platform Controller Hub – der Chipsatz.'],
      ['Wie heißt die Verbindung zwischen CPU und Chipsatz und wie schnell ist sie beim B760?', 'DMI 4.0 x4, ca. 8 GB/s.'],
      ['Kann man mit dem B760 einen i7-14700K übertakten?', 'Nein. CPU-Übertakten geht nur mit Z-Chipsätzen (z. B. Z790).'],
    ],
  },
  {
    id: 'power', title: 'Stromversorgung & VRM', cat: 'power', items: ['vrm', 'atx24', 'eps8'],
    manual: [[20, '2-8 Stromanschlüsse ATX und 12V_2X4']],
    lead: 'Das Netzteil liefert 12 V, 5 V und 3,3 V. Das Mainboard macht daraus die Spannungen, die CPU und andere Bauteile brauchen.',
    sections: [
      { h: 'Der 24-Pin-Hauptstecker', html: atxPinout() + `<ul><li><b>+5 V Standby (lila):</b> liegt immer an, solange das Netzteil eingeschaltet ist – für Einschalttaster, Wake-on-LAN, Q-Flash Plus.</li>
        <li><b>PS_ON (grün):</b> Das Mainboard zieht diese Leitung auf Masse → das Netzteil schaltet ein.</li><li><b>Power Good (grau):</b> Das Netzteil meldet „alle Spannungen stabil“.</li></ul>` },
      { h: 'Der 8-Pin-CPU-Stecker', html: `<p>Der Stecker <code>ATX_12V_2X4</code> (auch EPS) liefert nur 12 V für die CPU: 4 gelbe Adern +12 V und 4 schwarze Masse. Ohne ihn bekommt die CPU keinen Strom – die CPU-LED bleibt an.</p>` },
      { h: 'Spannungswandler (VRM)', html: `<p>Die CPU braucht nur etwa 0,7 bis 1,5 V – aber sehr viel Strom. Das <b>VRM</b> (Voltage Regulator Module) wandelt die 12 V um. Es arbeitet wie ein sehr schneller Schalter: Er lässt den Strom nur einen kleinen Teil der Zeit durch, Spule und Kondensator glätten das Ergebnis.</p>` + buck() +
        `<p><b>8+2+1 Phasen</b> bedeutet: 8 Phasen für die CPU-Kerne, 2 für die integrierte Grafik, 1 für Hilfsspannungen. Die Phasen arbeiten abwechselnd – so wird jede weniger warm und die Spannung bleibt glatter.</p>
        <div class="calc" id="power-calc"></div>` },
      { h: 'Strom für die Grafikkarte', expert: true, html: table(['Quelle', 'max. Leistung'], [['PCIe-Steckplatz', '75 W'], ['6-Pin-PCIe-Stecker', '75 W'], ['8-Pin-PCIe-Stecker', '150 W'], ['12V-2x6 (neu, ATX 3.1)', 'bis 600 W']]) },
    ],
    quiz: [
      ['Welche Farbe hat die Standby-Leitung und wozu dient sie?', 'Lila, +5 V Standby. Sie versorgt z. B. den Einschalttaster, auch wenn der PC aus ist.'],
      ['Was passiert ohne 8-Pin-Stecker?', 'Das VRM hat keine 12 V, die CPU keinen Strom. Der PC startet nicht, die CPU-LED leuchtet.'],
      ['Eine CPU nimmt 120 W bei 1,2 V auf. Wie viel Strom fließt?', 'I = P / U = 120 W / 1,2 V = 100 A.'],
    ],
  },
  {
    id: 'firmware', title: 'BIOS, UEFI & Bootvorgang', cat: 'rom', items: ['bios', 'qflash', 'tpm'],
    manual: [[31, '3 BIOS-Setup'], [17, '2-7 Q-Flash Plus']],
    lead: 'Die Firmware ist das erste Programm, das nach dem Einschalten läuft. Sie prüft die Hardware und startet das Betriebssystem.',
    sections: [
      { h: 'Was ist das BIOS?', html: `<p>BIOS heißt <b>Basic Input/Output System</b>. Heute ist es fast immer <b>UEFI</b> (Unified Extensible Firmware Interface), umgangssprachlich sagt man aber weiter „BIOS“. Die Firmware liegt im <b>BIOS-Chip</b> – einem Flash-Speicher (128 Mbit = 16 MB), der seinen Inhalt ohne Strom behält.</p>` },
      { h: 'Legacy-BIOS und UEFI', html: table(['', 'Legacy-BIOS', 'UEFI'], [
        ['Partitionstabelle', 'MBR', 'GPT'], ['max. Laufwerksgröße', '2 TB', 'praktisch unbegrenzt'], ['Partitionen', 'max. 4 primäre', 'bis 128 (Windows)'],
        ['Bedienung', 'nur Tastatur, Textmenü', 'Grafik, Maus'], ['Secure Boot', 'nein', 'ja'], ['Bootloader liegt', 'im ersten Sektor (MBR)', 'auf der EFI-Systempartition (FAT32)']]) +
        merke('Windows 11 braucht UEFI mit Secure Boot und TPM 2.0.') },
      { h: 'Die Phasen beim Start', html: uefiPhases() + `<p>Während der Phasen PEI und DXE läuft der <b>POST</b> (Power-On Self-Test): Die Firmware prüft CPU, RAM, Grafik und Laufwerke. Die Debug-LEDs zeigen, an welcher Stelle sie gerade ist.</p>` },
      { h: 'BIOS-Update', html: table(['Methode', 'So geht es', 'Wann?'], [
        ['Q-Flash', 'im BIOS-Menü, Datei vom USB-Stick', 'normaler Fall'], ['Q-Flash Plus', 'Taste auf dem Board, USB-Stick in den markierten Port – <b>ohne CPU und RAM</b>', 'neue CPU wird vom alten BIOS nicht erkannt'],
        ['Windows-Tool', 'Update-Programm des Herstellers', 'bequem, aber riskanter']]) +
        box('warn', '<b>Achtung:</b> Während eines BIOS-Updates nie den Strom unterbrechen. Ein abgebrochenes Update kann das Board unbrauchbar machen.') },
      { h: 'TPM', expert: true, html: `<p>Ein <b>TPM</b> (Trusted Platform Module) speichert kryptografische Schlüssel sicher, z. B. für BitLocker oder Windows Hello. Das Board hat einen Steckplatz <code>SPI_TPM</code> für ein Modul. Meist nutzt man aber das in der Firmware enthaltene <b>Intel PTT</b> (Firmware-TPM).</p>` },
    ],
    quiz: [
      ['Wofür steht UEFI?', 'Unified Extensible Firmware Interface.'],
      ['Warum braucht man für eine 4-TB-Festplatte GPT statt MBR?', 'MBR kann nur Laufwerke bis 2 TB verwalten.'],
      ['Was ist das Besondere an Q-Flash Plus?', 'BIOS-Update ohne CPU und RAM – nur Netzteil (Standby-Strom) und USB-Stick nötig.'],
      ['In welcher UEFI-Phase wird der Arbeitsspeicher eingerichtet?', 'In der PEI-Phase (Pre-EFI Initialization).'],
    ],
  },
  {
    id: 'cmos', title: 'CMOS, Echtzeituhr & Batterie', cat: 'rom', items: ['cmos', 'clrcmos'],
    manual: [[30, '2-8 CLR_CMOS und Batterie (BAT)']],
    lead: 'Woher weiß der PC nach dem Einschalten Datum, Uhrzeit und die BIOS-Einstellungen? Aus dem CMOS-Speicher.',
    sections: [
      { h: 'Drei Speicher – nicht verwechseln!', html: table(['', 'BIOS-Chip (Flash)', 'CMOS-Speicher', 'Arbeitsspeicher'], [
        ['Was liegt darin?', 'die Firmware (Programm)', 'Einstellungen, Datum, Uhrzeit', 'Programme, Daten'], ['Ohne Strom', 'bleibt erhalten', 'nur mit Batterie', 'gelöscht'],
        ['Wo?', 'eigener Chip (M_BIOS)', 'im Chipsatz', 'RAM-Module']]) +
        '<p>Der Name <b>CMOS</b> kommt von der Chiptechnik (Complementary Metal-Oxide-Semiconductor). Diese Technik braucht im Ruhezustand extrem wenig Strom – deshalb reicht eine Knopfzelle jahrelang.</p>' },
      { h: 'Die Batterie CR2032', html: table(['Merkmal', 'Wert'], [['Typ', 'Lithium-Knopfzelle'], ['Spannung', '3 V (neu ca. 3,0–3,2 V)'], ['Größe', '20 mm Durchmesser, 3,2 mm dick'], ['Lebensdauer im PC', 'mehrere Jahre']]) +
        `<p><b>Anzeichen für eine leere Batterie:</b> Uhrzeit und Datum stimmen nach dem Ausschalten nicht, BIOS-Einstellungen sind weg, Meldung „CMOS Checksum Error“ beim Start.</p>` },
      { h: 'Die Echtzeituhr (RTC)', html: `<p>Die <b>RTC</b> (Real Time Clock) zählt die Zeit auch bei ausgeschaltetem PC. Ihr Takt kommt von einem kleinen Quarz mit 32 768 Hz.</p>` + dividerChain() },
      { h: 'CMOS zurücksetzen (Clear CMOS)', html: `<ol><li>PC ausschalten und Netzstecker ziehen.</li><li>Die beiden Kontakte <code>CLR_CMOS</code> einige Sekunden mit einem Jumper oder Schraubendreher überbrücken – oder die Batterie für einige Minuten herausnehmen.</li><li>Wieder einschalten: Das BIOS lädt die Werkseinstellungen.</li></ol>
        <p>Das hilft z. B., wenn der PC nach falschen BIOS-Einstellungen (zu hoher RAM-Takt) nicht mehr startet.</p>` },
    ],
    quiz: [
      ['Was ist der Unterschied zwischen BIOS-Chip und CMOS?', 'Der BIOS-Chip enthält das Programm (Firmware), das CMOS die Einstellungen, Datum und Uhrzeit.'],
      ['Warum schwingt der RTC-Quarz mit genau 32 768 Hz?', '32 768 = 2¹⁵. Nach 15 Halbierungen ergibt sich genau 1 Hz – ein Sekundentakt.'],
      ['Eine Batterie misst 2,1 V. Was tust du?', 'Die Batterie ist leer → neue CR2032 einsetzen, danach Uhrzeit und BIOS-Einstellungen neu setzen.'],
    ],
  },
  {
    id: 'clock', title: 'Takt & Quarze', cat: 'clk', items: ['crystal'],
    manual: [[4, '1-1 Board-Layout']],
    lead: 'Alle Bauteile im PC arbeiten im Gleichschritt. Den Rhythmus gibt der Takt vor.',
    sections: [
      { h: 'Wie entsteht der Takt?', html: `<p>Ein <b>Quarz</b> ist ein Kristall, der bei Spannung sehr gleichmäßig schwingt (Piezo-Effekt). Der Chipsatz nutzt einen Quarz als Referenz und erzeugt daraus den <b>Basistakt BCLK = 100 MHz</b>.</p>` },
      { h: 'Vom Basistakt zu den Gigahertz', html: `<p>Aus den 100 MHz werden durch <b>Multiplikatoren</b> die Takte der Bauteile:</p>` + table(['Bauteil', 'Berechnung', 'Beispiel'], [
        ['CPU-Kern', 'BCLK × Kern-Multiplikator', '100 MHz × 46 = 4,6 GHz'], ['Arbeitsspeicher', 'BCLK × Speicher-Verhältnis', '2800 MHz → DDR5-5600'], ['PCIe', 'feste 100-MHz-Referenz', 'darf sich nicht ändern']]) + '<div class="calc" id="clock-calc2"></div>' },
      { h: 'Turbo und Energiesparen', html: `<p>Der Multiplikator ändert sich ständig: Im Leerlauf sinkt er (z. B. auf 8 → 800 MHz), unter Last steigt er bis zum Turbo. So spart die CPU Strom und bleibt kühl.</p>` + merke('Übertakten heißt: den Multiplikator über die Herstellergrenze erhöhen. Das geht nur bei K-CPUs auf Z-Chipsätzen.') },
    ],
    quiz: [
      ['Wie hoch ist der Basistakt BCLK?', '100 MHz.'],
      ['Die CPU läuft mit 3,8 GHz. Welcher Multiplikator ist eingestellt?', '3800 MHz ÷ 100 MHz = 38.'],
    ],
  },
  {
    id: 'pcie', title: 'PCI Express & Grafikkarte', cat: 'pcie', items: ['pcie16', 'gpu'],
    manual: [[14, '2-5 Erweiterungskarte einbauen'], [7, '2-2 Erweiterungssteckplätze']],
    lead: 'PCI Express (PCIe) ist die schnelle Verbindung für Grafikkarten, SSDs und Erweiterungskarten.',
    sections: [
      { h: 'Lanes – die Fahrspuren', html: `<p>PCIe überträgt Daten über <b>Lanes</b>. Eine Lane besteht aus je einem Leitungspaar zum Senden und zum Empfangen – sie arbeitet also in beide Richtungen gleichzeitig (Vollduplex). Mehr Lanes = mehr Fahrspuren = mehr Datendurchsatz.</p>` + pcieSlots() },
      { h: 'PCIe-Generationen', html: table(['Version', 'Transferrate', 'pro Lane (je Richtung)', 'x16'], [
        ['PCIe 3.0', '8 GT/s', 'ca. 1 GB/s', 'ca. 16 GB/s'], ['PCIe 4.0', '16 GT/s', 'ca. 2 GB/s', 'ca. 32 GB/s'], ['<b>PCIe 5.0</b>', '<b>32 GT/s</b>', '<b>ca. 4 GB/s</b>', '<b>ca. 64 GB/s</b>'], ['PCIe 6.0', '64 GT/s', 'ca. 8 GB/s', 'ca. 128 GB/s']]) +
        merke('Jede Generation verdoppelt die Geschwindigkeit. PCIe ist abwärtskompatibel: Eine PCIe-4.0-Karte läuft auch im 5.0-Steckplatz – mit 4.0-Geschwindigkeit.') + '<div class="calc" id="pcie-calc"></div>' },
      { h: 'Lanes auf diesem Board', html: table(['Steckplatz', 'angebunden an', 'Lanes', 'Bandbreite'], [
        ['PCIEX16', 'CPU', 'PCIe 5.0 x16', 'ca. 64 GB/s'], ['M2A_CPU', 'CPU', 'PCIe 4.0 x4', 'ca. 8 GB/s'], ['M2P_SB', 'Chipsatz', 'PCIe 4.0 x4', 'ca. 8 GB/s (über DMI)'],
        ['PCIEX1_1 … _5', 'Chipsatz', 'PCIe 3.0 x1', 'ca. 1 GB/s'], ['LAN-Chip', 'Chipsatz', 'PCIe x1', '–']]) },
      { h: 'Die Grafikkarte', html: `<p>Die Grafikkarte berechnet das Bild. Ihr Grafikprozessor (<b>GPU</b>) hat tausende kleine Rechenkerne, die viele einfache Rechnungen gleichzeitig ausführen – ideal für Bildpunkte. Texturen und Bilddaten liegen im eigenen, sehr schnellen <b>VRAM</b> (z. B. GDDR6).</p>
        ${table(['', 'Integrierte Grafik (iGPU)', 'Grafikkarte (dGPU)'], [['Ort', 'in der CPU', 'eigene Karte im PCIEX16'], ['Speicher', 'nutzt den Arbeitsspeicher', 'eigener VRAM'], ['Leistung', 'Büro, Video', '3D, Spiele, KI, Videoschnitt'], ['Monitor an', 'Mainboard (HDMI/DP)', 'Grafikkarte']])}
        ${box('warn', '<b>Typischer Fehler:</b> Monitor am Mainboard angeschlossen, obwohl eine Grafikkarte eingebaut ist. Das Bild kommt dann meist nur an der Grafikkarte.')}` },
      { h: 'Stromversorgung von Karten', expert: true, html: table(['Quelle', 'max. Leistung'], [['PCIe-Steckplatz', '75 W'], ['6-Pin', '75 W'], ['8-Pin', '150 W'], ['12V-2x6', 'bis 600 W']]) },
    ],
    quiz: [
      ['Wie viel Bandbreite hat PCIe 4.0 x4?', 'ca. 4 × 2 GB/s = 8 GB/s pro Richtung.'],
      ['Warum gehört die Grafikkarte in PCIEX16 und nicht in PCIEX1_3?', 'PCIEX16 hat 16 Lanes PCIe 5.0 direkt an der CPU (ca. 64 GB/s), PCIEX1_3 nur 1 Lane PCIe 3.0 (ca. 1 GB/s).'],
      ['Was ist der Unterschied zwischen GPU und Grafikkarte?', 'Die GPU ist der Grafikprozessor (Chip). Die Grafikkarte ist die ganze Karte mit GPU, VRAM, Spannungswandlern und Kühler.'],
    ],
  },
  {
    id: 'storage', title: 'Massenspeicher: NVMe, M.2 & SATA', cat: 'storage', items: ['nvme', 'm2a', 'm2p', 'm2hs', 'sata'],
    manual: [[24, '2-8 M.2-Anschlüsse M2A_CPU / M2P_SB'], [23, '2-8 SATA-Anschlüsse']],
    lead: 'Massenspeicher behalten Daten auch ohne Strom: Betriebssystem, Programme und Dateien.',
    sections: [
      { h: 'HDD, SATA-SSD und NVMe-SSD', html: table(['', 'Festplatte (HDD)', 'SATA-SSD', 'NVMe-SSD'], [
        ['Technik', 'magnetische Scheiben, Lesekopf', 'Flash-Speicher', 'Flash-Speicher'], ['Schnittstelle', 'SATA', 'SATA', 'PCIe (M.2)'],
        ['Lesen ca.', '0,2 GB/s', '0,55 GB/s', '3–7 GB/s (PCIe 4.0)'], ['Zugriffszeit', 'ca. 8 ms', 'ca. 0,1 ms', 'ca. 0,05 ms'],
        ['Bewegliche Teile', 'ja – stoßempfindlich', 'nein', 'nein'], ['Einsatz', 'große Datenarchive', 'Aufrüsten älterer PCs', 'Systemlaufwerk']]) },
      { h: 'M.2 – Bauform und Kerben', html: m2Keys() + merke('M.2 ist nur die <b>Bauform</b>. Eine M.2-SSD kann SATA oder NVMe sein – entscheidend ist die Kerbe und das Datenblatt.') },
      { h: 'NVMe statt AHCI', html: `<p><b>NVMe</b> (Non-Volatile Memory Express) ist das Protokoll, mit dem das Betriebssystem mit der SSD spricht. Es wurde für Flash-Speicher entwickelt. Das ältere <b>AHCI</b> stammt aus der Zeit der Festplatten.</p>` +
        table(['', 'AHCI (SATA)', 'NVMe'], [['Warteschlangen', '1', 'bis 65 535'], ['Befehle je Warteschlange', '32', 'bis 65 536'], ['Anbindung', 'SATA-Controller', 'direkt per PCIe']]) },
      { h: 'Wie speichert Flash Daten?', html: nandLevels() + table(['Typ', 'Bit pro Zelle', 'Schreibzyklen ca.', 'Einsatz'], [['SLC', '1', '50 000–100 000', 'Industrie, Cache'], ['MLC', '2', '3 000–10 000', 'selten geworden'], ['TLC', '3', '1 000–3 000', 'Standard'], ['QLC', '4', '100–1 000', 'günstige große SSDs']]) + '<p class="src">Schreibzyklen sind grobe Richtwerte und hängen stark vom Hersteller ab.</p>' },
      { h: 'Kühlung und Drosselung', html: `<p>Der Controller einer NVMe-SSD wird bei großen Kopiervorgängen heiß. Ab etwa 70–80 °C drosselt er die Geschwindigkeit (<b>Thermal Throttling</b>). Der M.2-Kühlkörper mit Wärmeleitpad verhindert das.</p>` },
      { h: 'SATA-Versionen', expert: true, html: table(['Version', 'Brutto', 'nutzbar ca.'], [['SATA I', '1,5 Gbit/s', '150 MB/s'], ['SATA II', '3 Gbit/s', '300 MB/s'], ['SATA III', '6 Gbit/s', '600 MB/s']]) + '<p>Wegen der 8b/10b-Kodierung werden aus 6 Gbit/s rund 600 MB/s.</p>' },
    ],
    quiz: [
      ['Was bedeutet „2280“ bei einer M.2-SSD?', '22 mm breit, 80 mm lang.'],
      ['Warum ist eine NVMe-SSD schneller als eine SATA-SSD?', 'Sie nutzt direkt PCIe-Lanes und das für Flash entwickelte NVMe-Protokoll mit vielen parallelen Warteschlangen.'],
      ['Wie viele Ladungsstufen braucht eine TLC-Zelle?', '2³ = 8 Stufen.'],
    ],
  },
  {
    id: 'io', title: 'Anschlüsse & Header', cat: 'io', items: ['io', 'fpanel', 'faudio', 'fusb', 'fu32', 'fu32c', 'com', 'fans', 'rgb', 'spdif', 'lan', 'codec', 'superio', 'rstsw', 'rst'],
    manual: [[15, '2-6 Anschlüsse auf der Rückseite'], [19, '2-8 Interne Anschlüsse'], [25, '2-8 F_PANEL']],
    lead: 'Über die Anschlüsse kommuniziert der PC mit der Außenwelt: Bildschirm, Tastatur, Netzwerk, Lautsprecher.',
    sections: [
      { h: 'USB – das Namens-Chaos', html: table(['Heutiger Name', 'früherer Name', 'Geschwindigkeit', 'auf diesem Board'], [
        ['USB 2.0', '–', '480 Mbit/s', '4 × hinten (schwarz), 2 Header'], ['USB 3.2 Gen 1', 'USB 3.0', '5 Gbit/s', 'Header F_U32, F_U32C'], ['USB 3.2 Gen 2', 'USB 3.1', '10 Gbit/s', '1 × hinten (rot)'],
        ['USB 3.2 Gen 2x2', '–', '20 Gbit/s', '1 × USB-C hinten'], ['USB4', '–', '40–80 Gbit/s', '–']]) + merke('USB-C ist nur die <b>Steckerform</b>. Wie schnell der Anschluss ist, steht im Handbuch.') },
      { h: 'Bildausgänge', html: table(['Anschluss', 'Version hier', 'Besonderheit'], [['HDMI', '2.1', 'auch mit Ton, an Fernsehern verbreitet'], ['DisplayPort', '1.2', 'an PC-Monitoren, mehrere Monitore hintereinander möglich']]) + '<p>Beide Ausgänge am Mainboard funktionieren nur mit einer CPU, die eine integrierte Grafik hat.</p>' },
      { h: 'Netzwerk und Audio', html: table(['Anschluss', 'Funktion'], [['RJ-45', 'Netzwerk, bis 1 Gbit/s (Realtek-Chip)'], ['grüne Buchse', 'Line-Out – Lautsprecher/Kopfhörer'], ['rosa Buchse', 'Mikrofon'], ['blaue Buchse', 'Line-In – Audioquelle anschließen'], ['PS/2 (lila/grün)', 'alte Tastatur oder Maus']]) },
      { h: 'Interne Anschlüsse (Header)', html: table(['Header', 'Wofür?'], [
        ['F_PANEL', 'Einschalter, Reset, Power-LED, Festplatten-LED, Lautsprecher am Gehäuse'], ['F_AUDIO', 'Kopfhörer- und Mikrofonbuchse vorne'], ['F_USB1/2', 'je 2 × USB 2.0 vorne'], ['F_U32', '2 × USB 3.2 Gen 1 vorne'], ['F_U32C', 'USB-C vorne'],
        ['CPU_FAN, SYS_FAN…', 'Lüfter (4-Pin)'], ['D_LED / LED_C', 'RGB-Beleuchtung'], ['COM', 'serielle Schnittstelle (RS-232)'], ['SPI_TPM', 'TPM-Modul']]) +
        box('warn', '<b>Tipp:</b> Die genaue Pin-Belegung von F_PANEL steht im Handbuch und meist auch klein auf der Platine. Plus und Minus bei den LEDs beachten!') },
      { h: 'Lüfteranschluss (4-Pin)', html: table(['Pin', 'Funktion'], [['1', 'Masse'], ['2', '+12 V'], ['3', 'Drehzahlsignal (Tacho)'], ['4', 'PWM-Steuersignal']]) + '<p>Über das <b>PWM-Signal</b> (Pulsweitenmodulation) regelt das Board die Drehzahl. Gemessen wird die Temperatur vom <b>Super-I/O-Chip</b> (iTE).</p>' },
    ],
    quiz: [
      ['Wie schnell ist USB 3.2 Gen 1 und wie hieß es früher?', '5 Gbit/s, früher USB 3.0.'],
      ['Wozu dient Pin 4 am Lüfteranschluss?', 'PWM-Signal zur Drehzahlregelung.'],
      ['An welche Buchse schließt man Lautsprecher an?', 'An die grüne Buchse (Line-Out).'],
    ],
  },
  {
    id: 'cooling', title: 'Kühlung', cat: 'cpu', items: ['cooler'],
    manual: [[12, '2-3 C. CPU-Kühler einbauen'], [21, '2-8 Lüfteranschlüsse']],
    lead: 'Fast die gesamte elektrische Leistung der CPU wird zu Wärme. Diese Wärme muss weg.',
    sections: [
      { h: 'Der Weg der Wärme', html: heatPath() + `<p>Die <b>Wärmeleitpaste</b> füllt winzige Unebenheiten zwischen CPU und Kühler. Luft leitet Wärme sehr schlecht – schon kleine Lufteinschlüsse machen die Kühlung deutlich schlechter.</p>` },
      { h: 'Was passiert bei Überhitzung?', html: table(['Temperatur', 'Reaktion'], [['bis ca. 80 °C', 'normal unter Last'], ['ca. 100 °C', 'CPU senkt den Takt (Thermal Throttling)'], ['deutlich darüber', 'Notabschaltung (THERMTRIP) – der PC geht sofort aus']]) +
        '<p>Die maximale Kerntemperatur (TjMax) liegt bei diesen Intel-CPUs bei 100 °C.</p>' },
      { h: 'Kühlerarten', html: table(['Art', 'Vorteile', 'Nachteile'], [['Boxed-Kühler', 'günstig, liegt manchen CPUs bei', 'laut bei hoher Last'], ['Tower-Luftkühler', 'leise, zuverlässig', 'groß, schwer'], ['AiO-Wasserkühlung', 'sehr leistungsstark, wenig Platz am Sockel', 'teurer, Pumpe kann ausfallen']]) },
      { h: 'Montage', html: `<ol><li>Alte Paste entfernen (Isopropanol).</li><li>Einen erbsengroßen Klecks Wärmeleitpaste in die Mitte der CPU.</li><li>Kühler gerade aufsetzen, über Kreuz befestigen.</li><li>Lüfterkabel an <code>CPU_FAN</code> anschließen.</li></ol>` },
    ],
    quiz: [
      ['Warum braucht man Wärmeleitpaste?', 'Sie füllt Lufteinschlüsse zwischen CPU und Kühler. Luft leitet Wärme schlecht.'],
      ['Was ist Thermal Throttling?', 'Die CPU senkt bei zu hoher Temperatur selbst ihren Takt, um sich zu schützen.'],
    ],
  },
  {
    id: 'diag', title: 'Fehlersuche & Debug-LEDs', cat: 'rom', items: ['debugled'],
    manual: [[18, '2-7 Status-LEDs'], [17, '2-7 Reset-Taster']],
    lead: 'Wenn der PC nicht startet, helfen die Debug-LEDs und ein systematisches Vorgehen.',
    sections: [
      { h: 'Die vier Debug-LEDs', html: table(['LED', 'leuchtet dauerhaft bei …'], [['CPU', 'keine CPU, CPU defekt, kein 8-Pin-Strom, BIOS kennt die CPU nicht'], ['DRAM', 'kein RAM, RAM falsch gesteckt oder defekt'], ['VGA', 'keine Grafikkarte und keine integrierte Grafik, Grafikkarte ohne Strom'], ['BOOT', 'kein Startlaufwerk, falsche Bootreihenfolge']]) +
        '<p>Beim normalen Start leuchten die LEDs nacheinander kurz auf. Bleibt eine an, steckt dort der Fehler.</p>' },
      { h: 'Pieptöne', html: `<p>Findet die Firmware beim Selbsttest einen Fehler, meldet sie ihn oft zusätzlich mit Pieptönen. So kann man Fehler auch ohne Bild erkennen.</p>
        ${table(['Muster', 'Bedeutung (typisch)'], [['1 × kurz', 'Selbsttest in Ordnung'], ['2 × kurz', 'Fehler in den CMOS-Einstellungen'], ['1 × lang, 2 × kurz', 'Fehler bei der Grafik'], ['lang, lang, lang … (wiederholt)', 'Fehler beim Arbeitsspeicher'], ['kein Ton', 'Firmware läuft gar nicht: CPU oder CPU-Strom fehlt – oder kein Lautsprecher angeschlossen']])}
        ${box('warn', '<b>Wichtig:</b> Jeder BIOS-Hersteller hat eigene Codes – immer im Handbuch nachsehen. Die Tabelle zeigt die Muster, die diese Simulation verwendet.')}
        <p>Das B760 DS3H GEN5 hat keinen eigenen Lautsprecher. Für die Pieptöne braucht man einen kleinen <b>Gehäuselautsprecher</b> am Front-Panel-Anschluss (<code>F_PANEL</code>, Kontakte SPEAK).</p>` },
      { h: 'Systematisch vorgehen', html: troubleshoot() + `<ol><li><b>Beobachten:</b> Was passiert genau? Lüfter, LEDs, Piepen, Bild?</li><li><b>Einfaches zuerst:</b> Kabel, Stecker, Schalter.</li><li><b>Minimalkonfiguration:</b> nur CPU, Kühler, ein RAM-Modul, Netzteil. Startet das, Teile einzeln wieder einbauen.</li><li><b>Ausschlussverfahren:</b> Verdächtiges Teil gegen ein funktionierendes tauschen.</li><li><b>Dokumentieren:</b> Was wurde geprüft, was war die Ursache?</li></ol>` },
      { h: 'Werkzeuge der Fehlersuche', html: table(['Werkzeug', 'Wofür?'], [
        ['Debug-LEDs und Pieptöne', 'zeigen, an welcher Stelle der Selbsttest hängen bleibt'],
        ['Multimeter', 'Spannungen messen: CMOS-Batterie (ca. 3 V), Netzteil (+12 V, +5 V, +3,3 V, Standby)'],
        ['Netzteiltester', 'prüft das Netzteil ohne Mainboard – liegen alle Spannungen innerhalb von ±5 %?'],
        ['Schraubendreher am F_PANEL', 'die Kontakte PW+ und PW− kurz überbrücken: Startet der PC, ist der Gehäuseschalter bzw. sein Kabel schuld'],
        ['Lupe und Pinzette', 'verbogene Kontakte im CPU-Sockel finden und vorsichtig ausrichten'],
        ['Clear CMOS', 'BIOS-Einstellungen zurücksetzen (Jumper CLR_CMOS oder Batterie kurz entfernen) – vorher Netzstecker ziehen!'],
        ['BIOS-Setup', 'Bootreihenfolge, Speicher-Einstellungen, Lüfter prüfen']]) +
        box('warn', '<b>Abstandsbolzen:</b> Nur dort setzen, wo das Mainboard Montagelöcher hat. Ein Bolzen an der falschen Stelle verursacht einen Kurzschluss – das Netzteil schaltet sofort ab.') },
      { h: 'Wichtige Regeln', html: box('warn', '<b>Sicherheit:</b> Nie im eingeschalteten Zustand Bauteile ein- oder ausbauen. Vor dem Arbeiten Netzstecker ziehen, ESD-Schutz verwenden (Armband, ESD-Matte).') },
    ],
    quiz: [
      ['Die DRAM-LED leuchtet. Was prüfst du zuerst?', 'Sitzen die RAM-Module richtig? Dann Module einzeln testen.'],
      ['Was ist eine Minimalkonfiguration?', 'Nur die Teile, die zum Start nötig sind: Netzteil, Mainboard, CPU mit Kühler, ein RAM-Modul (ggf. Grafik).'],
    ],
  },
  {
    id: 'case', title: 'Einbau ins Gehäuse', cat: 'board', items: ['case', 'psu', 'ioshield', 'slotcover', 'badbolt'],
    lead: 'Erst im Gehäuse wird aus dem Mainboard ein PC. Dabei kommt es auf die richtige Reihenfolge, Abstandsbolzen, Kabelführung und den Luftstrom an.',
    manual: [[6, '2-1 Sicherheitshinweise (Installation Precautions)'], [4, '1-1 Board-Layout mit Montagelöchern'], [15, '2-6 Rückseite / I/O-Blende'], [20, '2-8 Stromanschlüsse ATX und 12V_2X4'], [25, '2-8 F_PANEL (Front-Panel)'], [21, '2-8 Lüfteranschlüsse CPU_FAN / SYS_FAN']],
    sections: [
      { h: 'Was kann ich in der App machen?', html: `<p>Mit <b>„🖥 Gehäuse“</b> wechselst du in den Gehäuse-Modus. Das Mainboard liegt auf der Werkbank, daneben ein ATX-Midi-Tower, der auf der Seite liegt (wie in der Werkstatt). Alles wird angeklickt:</p>
        <ul><li><b>Bauteile im Gehäuse</b> (Netzteil, I/O-Blende, Abstandsbolzen, Schrauben, Slotblenden, Front-Panel, Seitenteil) einsetzen und festschrauben.</li>
        <li><b>Mainboard einsetzen:</b> erst wenn I/O-Blende und Abstandsbolzen sitzen und Grafikkarte/Stecker abgezogen sind.</li>
        <li><b>Lüfter</b> an vier Plätzen einsetzen und umdrehen, <b>💨 Luftstrom anzeigen</b> und die Temperaturen ablesen.</li>
        <li><b>Kabel</b> anklicken: Sie laufen dann hinter dem Mainboard-Träger (Kabelmanagement).</li>
        <li>Das Info-Fenster des Gehäuses zeigt eine <b>Checkliste</b> – grün = erledigt, rot = Fehler.</li></ul>
        <p class="d-actions"><button class="d-btn" data-open="case">🖥 Gehäuse-Modus öffnen</button></p>
        <p>Passende Szenarien: „Umzug ins neue Gehäuse“, „Der Gaming-PC wird zu heiß“, „Neue Grafikkarte – Bildschirm bleibt schwarz“.</p>` },
      { h: 'Die richtige Reihenfolge', html: `<ol>
        <li><b>Vorbereiten:</b> Netzstecker ziehen, ESD-Armband, Seitenteil abnehmen, Handbuch bereitlegen.</li>
        <li><b>Mainboard außerhalb vorbereiten:</b> CPU, CPU-Kühler, RAM (DDR5_A2 + DDR5_B2) und M.2-SSD einbauen – das geht auf dem Tisch viel leichter.</li>
        <li><b>Netzteil</b> einsetzen (Lüfter nach unten, wenn das Gehäuse unten Luftlöcher hat) und mit 4 Schrauben befestigen.</li>
        <li><b>I/O-Blende</b> von innen in die Rückwand drücken, bis sie einrastet.</li>
        <li><b>Abstandsbolzen</b> nur dort eindrehen, wo das Mainboard ein Montageloch hat.</li>
        <li><b>Mainboard</b> schräg einsetzen (Anschlüsse in die I/O-Blende), ablegen, mit allen Schrauben festschrauben.</li>
        <li><b>Grafikkarte:</b> passende Slotblenden entfernen, Karte in PCIEX16 stecken, an der Rückwand festschrauben, <b>PCIe-Stromkabel</b> anschließen.</li>
        <li><b>Kabel:</b> 24-Pin-ATX, 8-Pin 12V_2X4 (CPU), Front-Panel (F_PANEL), Lüfter, USB/Audio-Header – möglichst hinter dem Träger verlegen.</li>
        <li><b>Kontrolle:</b> Sitzt alles? Keine losen Schrauben im Gehäuse? Dann Seitenteil montieren und einschalten.</li></ol>
        ${merke('Erst alles einbauen, was auf dem Tisch leichter geht (CPU, Kühler, RAM, M.2). Grafikkarte und Stecker kommen erst ins Gehäuse, wenn das Board festgeschraubt ist.')}` },
      { h: 'Abstandsbolzen – warum so wichtig?', html: `<p>Das Mainboard darf das Blech des Gehäuses nicht berühren: Auf der Rückseite liegen Lötstellen und Leiterbahnen. Die <b>Abstandsbolzen</b> (Standoffs) halten es etwa 6 mm über dem Mainboard-Träger.</p>
        <ul><li>Das Gehäuse hat Löcher für alle Formfaktoren (E-ATX, ATX, Micro-ATX, Mini-ITX). Nicht jedes Loch passt zu diesem Board!</li>
        <li>Ein Bolzen ohne passendes Montageloch berührt die Rückseite der Platine → <b>Kurzschluss</b>. Das Netzteil schaltet sofort ab oder der PC startet gar nicht.</li>
        <li>Fehlt ein Bolzen, biegt sich die Platine beim Einstecken von RAM oder Stecker durch – Haarrisse in Leiterbahnen sind möglich.</li></ul>
        ${box('warn', '<b>Tipp aus der Werkstatt:</b> Mainboard kurz auflegen und von oben durch die Montagelöcher schauen – unter jedem Loch muss genau ein Bolzen sitzen, sonst nirgends.')}` },
      { h: 'Front-Panel (F_PANEL) anschließen', html: table(['Kontakt', 'Kabel vom Gehäuse', 'Hinweis'], [
        ['PW+ / PW−', 'Power-Taster', 'Richtung egal (Taster)'], ['RES+ / RES−', 'Reset-Taster', 'Richtung egal'], ['PLED+ / PLED−', 'Betriebs-LED', '+ beachten, sonst leuchtet sie nicht'],
        ['HD+ / HD−', 'Festplatten-LED', '+ beachten'], ['SPEAK', 'Lautsprecher (Piepser)', 'für Pieptöne beim Start'], ['CI', 'Gehäuseöffnungs-Schalter', 'optional']]) +
        '<p>Die genaue Belegung steht im Handbuch auf S. 25. Bei falsch gestecktem Power-Taster passiert beim Drücken einfach nichts.</p>' },
      { h: 'Luftstrom', html: `<p>Ein PC wird von <b>Luft</b> gekühlt: Kühle Luft strömt hinein, nimmt die Wärme der Bauteile auf und strömt warm hinaus. Warme Luft steigt nach oben.</p>
        ${table(['Platz', 'üblich', 'Warum?'], [['Front', 'Zuluft (rein)', 'kühle Raumluft, Staubfilter vorne'], ['Heck', 'Abluft (raus)', 'direkt hinter dem CPU-Kühler'], ['Deckel', 'Abluft (raus)', 'warme Luft steigt nach oben'], ['Boden', 'Zuluft oder Netzteil', 'Netzteil saugt eigene Luft von unten']])}
        <ul><li><b>Gut:</b> vorne rein, hinten/oben raus – ein gerichteter Luftstrom durch das ganze Gehäuse.</li>
        <li><b>Mittel:</b> nur Zuluft (Überdruck) oder nur Abluft (Unterdruck, viel Staub) oder verkehrt herum.</li>
        <li><b>Schlecht:</b> keine Lüfter oder Lüfter, die gegeneinander arbeiten (Luft-Kurzschluss).</li></ul>
        <p>Die Blasrichtung erkennt man an den <b>Pfeilen am Lüfterrahmen</b>. Die offene Seite mit den Flügeln saugt an, die Seite mit den Streben bläst aus.</p>
        ${merke('Läuft ein PC unter Last zu heiß, drosseln CPU und Grafikkarte ihren Takt (<b>Thermal Throttling</b>) – er wird langsam und laut.')}` },
      { h: 'Kabelmanagement', html: `<p>Moderne Gehäuse haben hinter dem Mainboard-Träger Platz für Kabel und <b>Gummitüllen</b> als Durchführungen. Kabel, die quer durchs Gehäuse hängen,</p>
        <ul><li>bremsen den Luftstrom,</li><li>sammeln Staub,</li><li>können in Lüfter geraten,</li><li>machen spätere Arbeiten unübersichtlich.</li></ul>
        <p>Deshalb: Kabel durch die nächste Tülle nach hinten führen, mit Kabelbindern bündeln, nur das letzte Stück zum Stecker sichtbar lassen.</p>` },
      { h: 'Zusatzstrom für die Grafikkarte', html: `<p>Der PCIe-Steckplatz liefert höchstens <b>75 W</b>. Fast alle Grafikkarten brauchen mehr und haben einen oder mehrere PCIe-Stromanschlüsse (6-Pin, 8-Pin oder 12V-2x6).</p>
        <p>Fehlt dieses Kabel, drehen die Lüfter der Karte nicht, die <b>VGA-LED</b> leuchtet, und es gibt kein Bild. Manche Karten zeigen auch eine Meldung „Bitte Stromkabel anschließen“.</p>` },
    ],
    quiz: [
      ['Warum baut man CPU, Kühler und RAM vor dem Einbau ins Gehäuse auf das Mainboard?', 'Auf dem Tisch ist mehr Platz, man sieht besser und kann sauberer arbeiten (z. B. Wärmeleitpaste, Kühlerhalterung).'],
      ['Was passiert, wenn ein Abstandsbolzen an einer Stelle ohne Montageloch sitzt?', 'Er berührt Leiterbahnen auf der Rückseite → Kurzschluss, der PC startet nicht oder das Netzteil schaltet ab.'],
      ['Wie sollten Front- und Hecklüfter ausgerichtet sein?', 'Front saugt kühle Luft hinein, Heck (und Deckel) bläst warme Luft hinaus.'],
      ['Eine neue Grafikkarte zeigt kein Bild, ihre Lüfter drehen nicht. Was prüfst du zuerst?', 'Ob das PCIe-Stromkabel vom Netzteil angeschlossen ist (der Slot liefert nur 75 W).'],
      ['Nenne zwei Vorteile von Kabelmanagement.', 'Besserer Luftstrom, weniger Staub, Übersicht bei Reparaturen, keine Kabel in den Lüftern.'],
    ],
  },
  {
    id: 'bench', title: 'Netzteil-Werkbank', cat: 'power', items: [],
    lead: 'Ein Netzteil prüft man in der Werkstatt mit Multimeter und Netzteiltester – ohne Mainboard. In der Werkbank übst du das gefahrlos.',
    manual: [[20, '2-8 Pinbelegung ATX (24-Pin) und 12V_2X4 (8-Pin)']],
    sections: [
      { h: 'Was kann ich in der App machen?', html: `<p>Öffne die Werkbank über den Knopf <b>„🔌 Netzteil“</b> oder im Info-Fenster des 24-Pin-Steckers. Sie hat vier Bereiche:</p>
        ${table(['Reiter', 'Was du machst', 'Lernziel'], [
          ['🔍 Multimeter', 'Netzteil einschalten, Messspitzen an einzelne Pins legen, Spannung ablesen', 'Pinbelegung, Spannungen, Toleranzen, richtiges Messen'],
          ['📟 Netzteiltester', 'Stecker einstecken, alle Werte auf einmal ablesen', 'schnelle Prüfung, Power-Good-Zeit, Fehlercodes LL/HH'],
          ['🛠 Fehlersuche', 'zufälliges Netzteil holen, messen, Diagnose stellen', 'defekte Netzteile erkennen'],
          ['⚡ Effizienz', 'Netzteil, Last, 80-PLUS-Klasse und Strompreis eingeben', 'Wirkungsgrad, Abwärme, Stromkosten, richtige Dimensionierung']])}
        <p class="d-actions"><button class="d-btn" data-open="bench">🔌 Werkbank öffnen</button> <button class="d-btn" data-open="bench:diag">🛠 Fehlersuche starten</button> <button class="d-btn" data-open="bench:eff">⚡ Effizienz-Rechner</button></p>` },
      { h: 'Die Spannungen eines ATX-Netzteils', html: atxPinout() + table(['Leitung', 'Farbe', 'Soll', 'Toleranz', 'erlaubter Bereich', 'versorgt …'], [
        ['+12 V', 'gelb', '12 V', '±5 %', '11,40–12,60 V', 'CPU (über VRM), Grafikkarte, Lüfter, Laufwerke'],
        ['+5 V', 'rot', '5 V', '±5 %', '4,75–5,25 V', 'USB, SATA-Laufwerke, Logik'],
        ['+3,3 V', 'orange', '3,3 V', '±5 %', '3,14–3,47 V', 'Chipsatz, M.2, RAM-Logik'],
        ['−12 V', 'blau', '−12 V', '±10 %', '−10,8 bis −13,2 V', 'heute kaum noch genutzt (alte serielle Schnittstellen)'],
        ['+5 V Standby (5VSB)', 'lila', '5 V', '±5 %', '4,75–5,25 V', 'liegt immer an: Einschalttaster, Wake-on-LAN, USB-Laden'],
        ['PS_ON#', 'grün', '–', '–', 'ca. 3–5 V wenn aus, 0 V wenn an', 'Einschaltsignal vom Mainboard'],
        ['PWR_OK', 'grau', 'ca. 5 V', '–', '100–500 ms nach dem Einschalten', '„alle Spannungen stabil“ an das Mainboard'],
        ['GND / COM', 'schwarz', '0 V', '–', '–', 'Masse, Bezugspunkt für alle Messungen']]) +
        '<p class="src">Werte nach ATX-Spezifikation (Intel ATX 3.x). Pinbelegung siehe Handbuch S. 20.</p>' },
      { h: 'So misst du mit dem Multimeter', html: `<ol>
        <li><b>Messbereich wählen:</b> Gleichspannung <code>V⎓</code> (20 V). Ein Netzteil liefert Gleichspannung – mit <code>V~</code> misst du nur 0.</li>
        <li><b>Netzschalter</b> am Netzteil auf „I“. Jetzt liegt nur die Standby-Spannung (lila) an.</li>
        <li><b>Netzteil starten:</b> Ohne Mainboard schaltet niemand PS_ON. Deshalb wird <b>PS_ON (grün, Pin 16)</b> mit einer <b>Masse (schwarz)</b> gebrückt – der <b>Büroklammer-Trick</b>. Jetzt läuft der Netzteillüfter an.</li>
        <li><b>Schwarze Messspitze</b> (COM) auf einen schwarzen Masse-Pin, z. B. Pin 15 oder 17.</li>
        <li><b>Rote Messspitze</b> nacheinander auf die farbigen Pins: gelb, rot, orange, lila, blau, grau.</li>
        <li><b>Ablesen und vergleichen:</b> Liegt der Wert im erlaubten Bereich? Die App sagt es dir.</li></ol>
        ${box('warn', '<b>Sicherheit:</b> Nur an den Steckern auf der Niederspannungsseite messen – das Netzteil niemals öffnen! Im Inneren liegen auch nach dem Ausschalten noch über 300 V an (Kondensatoren). Widerstand (Ω) nie an einem eingeschalteten Netzteil messen.')}
        ${merke('Gemessen wird immer <b>gegen Masse</b>. Liegen beide Spitzen auf Plus-Leitungen, misst man nur die Differenz – z. B. 12 V − 5 V = 7 V.')}` },
      { h: 'Der Netzteiltester', html: `<p>Ein Netzteiltester ist ein kleines Gerät mit Display und Buchsen für alle Stecker. Er schaltet das Netzteil selbst ein (PS_ON) und zeigt alle Spannungen und die <b>Power-Good-Zeit</b> gleichzeitig an.</p>
        ${table(['Anzeige', 'Bedeutung'], [['OK', 'Spannung im erlaubten Bereich'], ['LL', 'zu niedrig oder fehlt ganz (Low)'], ['HH', 'zu hoch (High)'], ['---', 'Stecker nicht angeschlossen'], ['PG 100–500 ms', 'Power Good kommt rechtzeitig'], ['PG ---', 'Power Good fehlt – das Mainboard würde nicht starten']])}
        <p>Bei einem Fehler piept der Tester. Er belastet das Netzteil aber kaum – ein Netzteil, das im Tester gut aussieht, kann unter Last trotzdem abschalten.</p>` },
      { h: 'Fehlersuche: typische Defekte', html: table(['Beobachtung', 'Messung', 'Diagnose'], [
        ['Nichts geht, auch nicht nach Büroklammer', '5VSB = 0 V, PS_ON = 0 V', '+5 V Standby fehlt (Standby-Schaltung defekt)'],
        ['Netzteillüfter dreht, Mainboard startet nicht', 'alle Spannungen ok, PWR_OK = 0 V', 'Power Good fehlt'],
        ['PC stürzt unter Last ab', '+12 V = 10,9 V (unter 11,4 V)', '+12 V zu niedrig'],
        ['Bauteile werden heiß / gehen kaputt', '+3,3 V = 3,58 V (über 3,47 V)', '+3,3 V zu hoch – sofort austauschen!']]) +
        `<p>So gehst du in der App vor: <b>🛠 Fehlersuche → „Neuen Prüfling holen“</b>, dann im Reiter Multimeter oder Netzteiltester messen, zurück zur Fehlersuche und Diagnose wählen.</p>
        ${merke('Ein Netzteil mit falschen Spannungen wird nicht repariert, sondern ausgetauscht. Es kann sonst andere Bauteile beschädigen.')}` },
      { h: 'Effizienz und 80 PLUS', html: `<p>Ein Netzteil wandelt 230 V Wechselspannung in Gleichspannung um. Dabei geht ein Teil als <b>Wärme</b> verloren. Der <b>Wirkungsgrad</b> η gibt an, wie viel ankommt:</p>
        <p class="formula">η = abgegebene Leistung ÷ aufgenommene Leistung &nbsp;→&nbsp; Aufnahme = Abgabe ÷ η</p>
        <p><b>Beispiel:</b> Der PC braucht 210 W, das Netzteil hat 90 % Wirkungsgrad → aus der Steckdose kommen 210 W ÷ 0,90 = <b>233 W</b>. 23 W werden im Netzteil zu Wärme.</p>
        ${table(['Klasse', '20 % Last', '50 % Last', '100 % Last'], [['80 PLUS', '82 %', '85 %', '82 %'], ['Bronze', '85 %', '88 %', '85 %'], ['Silver', '87 %', '90 %', '87 %'], ['Gold', '90 %', '92 %', '89 %'], ['Platinum', '92 %', '94 %', '90 %'], ['Titanium', '94 %', '96 %', '94 %']])}
        <p class="src">Mindestwerte 80 PLUS für 230 V (EU, intern). Titanium zusätzlich 90 % bei 10 % Last.</p>
        <p><b>Jahreskosten</b> = Aufnahme (kW) × Stunden pro Tag × Tage × Strompreis. Beispiel: 0,233 kW × 6 h × 200 Tage × 0,35 €/kWh ≈ <b>98 €</b>.</p>
        ${merke('Am besten arbeitet ein Netzteil bei etwa 40–60 % Auslastung. Ein viel zu großes Netzteil läuft fast immer im Teillastbereich – und dort ist der Wirkungsgrad schlechter. GIGABYTE empfiehlt für dieses Board mindestens 500 W (Handbuch S. 20).')}` },
      { h: 'Unterrichtsidee', expert: true, html: `<ol><li><b>Einstieg (10 min):</b> Pinbelegung im Lexikon, Farben und Spannungen notieren.</li>
        <li><b>Messen (15 min):</b> In der Werkbank alle Spannungen am 24-Pin-Stecker messen und in eine Tabelle eintragen (Soll – Ist – in Toleranz?).</li>
        <li><b>Fehlersuche (15 min):</b> Jede Gruppe holt drei Prüflinge und stellt die Diagnose – die App prüft.</li>
        <li><b>Effizienz (15 min):</b> Für den Kundenauftrag (z. B. Marios Pizza) Bronze und Gold vergleichen: Lohnt sich der Aufpreis?</li></ol>
        <p>Im Lernpfad (Stufe 5) werden „+12 V messen“, „Büroklammer-Trick“, „Defektes Netzteil finden“ und „Effizienz berechnen“ automatisch abgehakt.</p>` },
    ],
    quiz: [
      ['Welche Leitung muss man mit Masse brücken, um ein Netzteil ohne Mainboard einzuschalten?', 'PS_ON (grün, Pin 16) mit einer Masse (schwarz), z. B. Pin 15 oder 17.'],
      ['Du misst an der gelben Leitung 11,2 V. Ist das in Ordnung?', 'Nein. +12 V darf ±5 % abweichen, also 11,40–12,60 V. 11,2 V ist zu niedrig.'],
      ['Warum misst man mit V⎓ und nicht mit V~?', 'Am Ausgang liefert das Netzteil Gleichspannung. V~ misst Wechselspannung und zeigt 0.'],
      ['Der Netzteillüfter dreht, alle Spannungen stimmen, aber das Mainboard startet nicht. Woran kann es liegen?', 'Power Good (grau) fehlt – das Mainboard wartet auf dieses Signal.'],
      ['Ein PC braucht 300 W. Das Netzteil hat 88 % Wirkungsgrad. Wie viel Leistung nimmt es aus der Steckdose?', '300 W ÷ 0,88 ≈ 341 W.'],
    ],
  },
  {
    id: 'os', title: 'Betriebssysteme installieren', cat: 'rom', items: [],
    lead: 'Ohne Betriebssystem kann ein PC nichts. In der App installierst du Windows 11 auf dem PC und Ubuntu Server in einer virtuellen Maschine – mit Auftrag, Prüfung und Protokoll.',
    manual: [[33, '4-1 Betriebssystem installieren'], [34, '4-2 Treiber installieren (GIGABYTE Control Center)'], [31, '3 BIOS-Setup (Boot-Reihenfolge, Secure Boot)']],
    sections: [
      { h: 'Was kann ich in der App machen?', html: `<p>Über den Knopf <b>„💿 Installation“</b> wählst du einen Auftrag:</p>
        ${table(['Auftrag', 'System', 'Ziel', 'Was geübt wird'], [
          ['Kassen-PC für Marios Pizza', 'Windows 11 Pro', 'dieser PC (B760)', 'Systemanforderungen, Partitionierung, Daten schützen, Konto, Datenschutz, Treiber'],
          ['Bestellserver für Marios Pizza', 'Ubuntu Server 24.04', 'VirtualBox-VM', 'VM anlegen, feste IP, LVM, OpenSSH, Prüfung mit Befehlen'],
          ['Freie Installation', 'Windows oder Ubuntu', 'PC oder VM', 'ausprobieren ohne Vorgaben']])}
        <p>Am Ende entsteht automatisch ein <b>Installationsprotokoll</b> mit allen Schritten und einer Prüfung gegen den Auftrag. Du kannst es drucken (PDF) oder an die Lehrkraft abgeben.</p>
        <p class="d-actions"><button class="d-btn" data-open="os">💿 Installation starten</button></p>
        ${box('warn', '<b>Vorher im BIOS (Entf beim Start):</b> Für Windows 11 müssen <b>Intel PTT (TPM 2.0)</b> und <b>Secure Boot</b> an und CSM aus sein. Für VirtualBox muss <b>Intel Virtualization Technology (VT-x)</b> an sein (Settings → Miscellaneous).')}` },
      { h: 'Ablauf einer Installation', html: `<ol><li><b>Planen:</b> Welches System, welche Edition, welche Lizenz? Anforderungen prüfen, Daten sichern.</li>
        <li><b>Installationsmedium:</b> USB-Stick mit dem Media Creation Tool (Windows) oder Rufus/balenaEtcher (Ubuntu-ISO) erstellen.</li>
        <li><b>BIOS/UEFI:</b> vom USB-Stick starten (Boot-Menü F12 oder Boot-Reihenfolge), UEFI-Modus, Secure Boot.</li>
        <li><b>Installieren:</b> Sprache, Lizenz, Partitionierung, Benutzer, Netzwerk.</li>
        <li><b>Nacharbeiten:</b> Treiber, Updates, Programme, Sicherheit.</li>
        <li><b>Prüfen und dokumentieren:</b> Funktioniert alles? Protokoll an den Kunden.</li></ol>` },
      { h: 'Windows 11: Anforderungen und Editionen', html: table(['Anforderung', 'Minimum'], [['Prozessor', '1 GHz, 2 Kerne, 64 Bit, kompatible CPU (Intel ab 8. Gen.)'], ['RAM', '4 GB'], ['Speicher', '64 GB'], ['Firmware', 'UEFI mit Secure Boot'], ['TPM', 'Version 2.0 (bei Intel: PTT)'], ['Grafik', 'DirectX 12, WDDM 2.0'], ['Bildschirm', '9 Zoll, 720p']]) +
        table(['Edition', 'für …', 'wichtiger Unterschied'], [['Home', 'Privat', 'kein Domänenbeitritt, kein BitLocker-Management'], ['Pro', 'Firmen, Kassen-PC', 'Domäne, Gruppenrichtlinien, BitLocker, Hyper-V'], ['Education', 'Schulen', 'wie Pro/Enterprise, Lizenz über die Schule']]) },
      { h: 'Partitionierung', html: `<p>Windows legt auf einer leeren Festplatte im UEFI-Modus mit <b>GPT</b> (GUID-Partitionstabelle) automatisch an:</p>
        ${table(['Partition', 'Größe', 'Dateisystem', 'Aufgabe'], [['EFI-Systempartition', '100 MB', 'FAT32', 'Bootloader (Windows Boot Manager)'], ['MSR (reserviert)', '16 MB', '–', 'für Windows reserviert'], ['Windows (C:)', 'Rest', 'NTFS', 'System, Programme, Daten'], ['Wiederherstellung', 'ca. 700 MB', 'NTFS', 'Windows RE (Reparatur)']])}
        <p>Ubuntu Server legt mit „Use an entire disk“ an: <code>/boot/efi</code> (FAT32, 1 GB), <code>/boot</code> (ext4, 2 GB) und mit <b>LVM</b> eine Volume Group <code>ubuntu-vg</code> mit dem Volume für <code>/</code> (ext4).</p>
        ${box('warn', '<b>Achtung:</b> Vor dem Löschen immer prüfen, welches Laufwerk welches ist (Größe, Name). In der App enthält die zweite SSD Marios Daten – wer sie löscht, verliert Punkte.')}
        ${merke('<b>LVM</b> (Logical Volume Manager) fasst Platten zu einer Gruppe zusammen. Volumes lassen sich später vergrößern, ohne neu zu partitionieren.')}` },
      { h: 'Namen, Benutzer und Netzwerk', html: table(['Einstellung', 'Regel', 'Beispiel'], [
        ['Windows-PC-Name', 'max. 15 Zeichen, A–Z, 0–9, Bindestrich, nicht nur Ziffern', 'MARIO-KASSE01'],
        ['Linux-Hostname', 'Kleinbuchstaben, Ziffern, Bindestrich (nicht am Anfang/Ende)', 'pizza-srv01'],
        ['Linux-Benutzername', 'beginnt mit Kleinbuchstaben, a–z, 0–9, - und _', 'mario'],
        ['Kennwort', 'mind. 8 Zeichen, besser 12+', '–'],
        ['Feste IP-Adresse', 'im richtigen Subnetz, nicht doppelt vergeben', '192.168.10.20/24'],
        ['Gateway', 'Router im selben Subnetz', '192.168.10.1'],
        ['DNS-Server', 'löst Namen in IP-Adressen auf', '192.168.10.1']]) +
        '<p>Ein Server bekommt eine <b>feste IP-Adresse</b>, damit Clients ihn immer unter derselben Adresse finden. Arbeitsplatz-PCs bekommen ihre Adresse meist per <b>DHCP</b>.</p>' },
      { h: 'VirtualBox: Netzwerkmodi', html: table(['Modus', 'VM ist erreichbar …', 'typisch für'], [
        ['NAT', 'nur nach außen (Internet), nicht aus dem Firmennetz', 'Surfen, Updates; Adresse 10.0.2.15'],
        ['Netzwerkbrücke', 'wie ein eigener PC im Netz (eigene IP im Firmennetz)', 'Server, auf die andere zugreifen'],
        ['Internes Netzwerk', 'nur von anderen VMs im selben internen Netz', 'Testnetze ohne Internet'],
        ['Host-only', 'nur vom Wirt-PC aus', 'Tests am eigenen PC']]) +
        merke('Der Bestellserver muss für die Kassen erreichbar sein → <b>Netzwerkbrücke</b>. Mit NAT erreicht er das Netz 192.168.10.0/24 nicht.') },
      { h: 'Treiber unter Windows', html: `<p>Nach der Installation zeigt der <b>Geräte-Manager</b> (Rechtsklick auf Start) Geräte ohne Treiber mit einem gelben Warnsymbol.</p>
        <ol><li>Zuerst den <b>Netzwerktreiber</b> (Realtek GbE LAN) installieren – ohne Netzwerk gibt es kein Windows Update. Ihn holt man an einem anderen PC von der GIGABYTE-Support-Seite und bringt ihn per USB-Stick.</li>
        <li>Dann laut Handbuch (S. 34) das <b>GIGABYTE Control Center (GCC)</b> oder die Support-Seite für Chipsatz, Audio und Management Engine.</li>
        <li>Zum Schluss <b>Windows Update</b>, bis keine Updates mehr angeboten werden.</li></ol>` },
      { h: 'Wichtige Linux-Befehle', html: table(['Befehl', 'zeigt / macht', 'darauf achten'], [
        ['<code>ip a</code>', 'Netzwerkkarten und IP-Adressen', 'stimmt die Adresse? Schnittstelle UP?'],
        ['<code>ip r</code>', 'Routen, Standard-Gateway (default via …)', 'Gateway richtig?'],
        ['<code>hostnamectl</code>', 'Hostname, Betriebssystem, Kernel, Virtualisierung', 'Name laut Auftrag?'],
        ['<code>hostname</code>', 'nur den Hostnamen', ''],
        ['<code>whoami</code>', 'angemeldeter Benutzer', ''],
        ['<code>lsblk</code>', 'Festplatten und Partitionen als Baum', 'LVM vorhanden? Größen?'],
        ['<code>df -h</code>', 'belegter und freier Speicher je Dateisystem', 'genug frei auf „/“?'],
        ['<code>free -h</code>', 'Arbeitsspeicher und Swap', ''],
        ['<code>nproc</code>', 'Anzahl der CPU-Kerne/Threads', 'passt zur VM-Einstellung?'],
        ['<code>cat /etc/os-release</code>', 'genaue Ubuntu-Version', '24.04 LTS?'],
        ['<code>cat /etc/netplan/50-cloud-init.yaml</code>', 'gespeicherte Netzwerkkonfiguration', 'Adresse, Gateway, DNS'],
        ['<code>systemctl status ssh</code>', 'läuft der SSH-Dienst?', '„active (running)“'],
        ['<code>ping -c 2 8.8.8.8</code>', 'Verbindung ins Internet (ohne DNS)', '0 % packet loss'],
        ['<code>ping -c 2 ubuntu.com</code>', 'Namensauflösung (DNS) funktioniert?', ''],
        ['<code>sudo apt update</code>', 'Paketlisten aktualisieren', 'Fehler = keine Verbindung/DNS'],
        ['<code>sudo apt upgrade -y</code>', 'Updates installieren', 'erst nach apt update'],
        ['<code>sudo vgs</code> / <code>sudo lvs</code>', 'LVM-Volume-Groups / logische Volumes', 'freier Platz in ubuntu-vg'],
        ['<code>clear</code>, <code>help</code>', 'Bildschirm leeren, Befehlsliste (nur in der App)', '']]) +
        `<p>In der App kannst du die Befehle eintippen oder rechts anklicken. Die Ausgaben passen zu deinen Einstellungen – bei falschem Gateway schlägt z. B. <code>ping</code> fehl.</p>
        ${merke('Fehlersuche im Netzwerk immer von innen nach außen: <code>ip a</code> (eigene Adresse) → <code>ip r</code> (Gateway) → <code>ping 8.8.8.8</code> (Internet) → <code>ping ubuntu.com</code> (DNS).')}` },
      { h: 'Das Installationsprotokoll', html: `<p>Eine Installation ist erst fertig, wenn sie <b>dokumentiert</b> ist. Das Protokoll enthält:</p>
        <ul><li>Auftrag, System, Zielhardware bzw. VM-Einstellungen</li><li>alle wichtigen Einstellungen (Edition, Name, Konto, IP, Speicher …)</li><li>den Ablauf Schritt für Schritt</li><li>die Prüfung gegen den Auftrag</li><li>eigene Bemerkungen: Probleme und Lösungen</li></ul>
        <p>Die App erstellt das Protokoll automatisch. Deine Aufgabe: prüfen, Bemerkungen ergänzen, abgeben. Kennwörter gehören <b>nicht</b> ins Protokoll – sie werden dem Kunden getrennt übergeben.</p>` },
    ],
    quiz: [
      ['Welche zwei BIOS-Einstellungen braucht Windows 11 auf diesem Board?', 'Intel PTT (TPM 2.0) und Secure Boot (UEFI-Modus, CSM aus).'],
      ['Warum installiert man zuerst den Netzwerktreiber?', 'Ohne Netzwerk funktionieren Windows Update und das GIGABYTE Control Center nicht.'],
      ['Welcher VirtualBox-Netzwerkmodus macht eine VM im Firmennetz erreichbar?', 'Netzwerkbrücke (Bridged).'],
      ['Mit welchem Befehl prüfst du unter Ubuntu, ob der SSH-Dienst läuft?', 'systemctl status ssh – die Ausgabe zeigt „active (running)“.'],
      ['Ist „Pizza Server 1“ ein gültiger Linux-Hostname?', 'Nein: keine Großbuchstaben und keine Leerzeichen. Richtig wäre z. B. pizza-server1.'],
      ['Wozu dient LVM?', 'Mehrere Platten/Partitionen werden zu einer Volume Group zusammengefasst; Volumes lassen sich später einfach vergrößern.'],
    ],
  },
  {
    id: 'compare', title: 'Vergleich: B760 und B550', cat: 'board', items: [],
    lead: 'Zwei ATX-Mainboards von GIGABYTE, zwei Plattformen: Intel mit LGA1700 und DDR5, AMD mit AM4 und DDR4. Vieles ist gleich – die Unterschiede zeigen, worauf man beim Planen achten muss.',
    manual: [[4, 'B760: Board-Layout'], [7, 'B760: Technische Daten']],
    sections: [
      { h: 'Was kann ich in der App machen?', html: `<p>Mit dem Knopf <b>„🔁 Board“</b> in der Leiste wechselst du zwischen dem <b>B760 DS3H GEN5</b> und dem <b>B550 GAMING X V2</b>. Beim B550 kannst du alle Bauteile anklicken, CPU, RAM, SSD und Grafikkarte ein- und ausbauen, den PC starten und den Datenfluss beobachten.</p>
        <p>Szenarien, BIOS-Simulation, Konfigurator, Gehäuse-Modus und Installation gibt es nur beim B760.</p>
        <p class="d-actions"><button class="d-btn" data-open="board:b760">🔁 B760 anzeigen</button> <button class="d-btn" data-open="board:b550">🔁 B550 anzeigen</button></p>` },
      { h: 'Gegenüberstellung', html: table(['Merkmal', 'B760 DS3H GEN5', 'B550 GAMING X V2'], [
        ['Hersteller CPU', 'Intel', 'AMD'], ['Sockel', 'LGA1700 – Kontakte im Sockel', 'AM4 – Pins an der CPU (PGA)'],
        ['Prozessoren', 'Core 12./13./14. Generation', 'Ryzen 3000, 4000G, 5000, 5000G'],
        ['Arbeitsspeicher', '4 × DDR5, max. 256 GB', '4 × DDR4, max. 128 GB'],
        ['Grafik-Steckplatz', 'PCIe 5.0 x16 (ca. 64 GB/s)', 'PCIe 4.0 x16 (ca. 32 GB/s), mit G-CPU nur 3.0'],
        ['weitere Steckplätze', '4 × PCIe 3.0 x1', '1 × PCIe 3.0 x2 (lang), 3 × PCIe 3.0 x1'],
        ['M.2 an der CPU', 'PCIe 4.0 x4 mit Kühlkörper', 'PCIe 4.0 x4 (G-CPU: 3.0), ohne Kühlkörper'],
        ['M.2 am Chipsatz', 'PCIe 4.0 x4', 'PCIe 3.0 x4'],
        ['CPU ↔ Chipsatz', 'DMI 4.0 x4 (ca. 8 GB/s)', 'PCIe 3.0 x4 (ca. 4 GB/s)'],
        ['Bildausgänge', 'HDMI, DisplayPort', 'DVI-D, HDMI'],
        ['Spannungswandler', '8+2+1 Phasen', '10+3 Phasen'],
        ['Netzwerk', 'Realtek 1 Gbit/s', 'Realtek 1 Gbit/s'],
        ['Fehleranzeige', '4 Debug-LEDs (CPU, DRAM, VGA, BOOT)', 'keine Debug-LEDs – nur Pieptöne über den Lautsprecher'],
        ['Firmware-TPM', 'Intel PTT', 'AMD CPU fTPM'], ['Virtualisierung im BIOS', 'Intel Virtualization Technology (VT-x)', 'SVM Mode']]) +
        merke('Gleich bleiben: ATX-Format und Montagelöcher, 24-Pin- und 8-Pin-Stecker, SATA, Front-Panel-Header, die Aufgaben der Bauteile und der Ablauf beim Start.') },
      { h: 'Die zwei Sockel', html: `<p><b>LGA</b> (Land Grid Array, Intel): Die CPU hat flache Kontaktflächen, die Federkontakte sitzen im Sockel. Ein Stahlbügel drückt die CPU an. Gefahr: verbogene Kontakte im Sockel.</p>
        <p><b>PGA</b> (Pin Grid Array, AMD AM4): Die 1331 Pins sitzen an der CPU, der Sockel hat Löcher. Ein Hebel klemmt die Pins fest. Gefahr: verbogene Pins an der CPU – z. B. wenn der Kühler abgezogen wird und die CPU an der Wärmeleitpaste klebt.</p>
        ${box('warn', '<b>Tipp:</b> Kühler bei AM4 vor dem Abnehmen leicht hin und her drehen und die Wärmeleitpaste vorher warm laufen lassen.')}` },
      { h: 'Warum die CPU beim B550 die Geschwindigkeit bestimmt', html: `<p>Beim B550 hängen der x16-Steckplatz und M2A_CPU direkt an der CPU. Wie schnell sie sind, hängt deshalb von der <b>CPU</b> ab:</p>
        ${table(['CPU', 'integrierte Grafik', 'PCIEX16', 'M2A_CPU'], [['Ryzen 5 5600G', 'ja', 'PCIe 3.0 x16', 'PCIe 3.0 x4'], ['Ryzen 5 5600X', 'nein', 'PCIe 4.0 x16', 'PCIe 4.0 x4'], ['Ryzen 5 3600', 'nein', 'PCIe 4.0 x16', 'PCIe 4.0 x4']])}
        <p>Probier es aus: Wähle im Info-Fenster der CPU ein anderes Modell und schau dir die Datenraten auf den Bussen an.</p>
        ${merke('CPUs ohne integrierte Grafik (bei AMD alle ohne „G“, bei Intel die F-Modelle) brauchen immer eine Grafikkarte. Die Bildausgänge am Mainboard bleiben sonst dunkel.')}` },
      { h: 'Fehlersuche ohne Debug-LEDs', html: `<p>Das B550 GAMING X V2 hat keine Debug-LEDs. Startet der PC nicht, gibt es nur die <b>Pieptöne</b> – und auch die nur, wenn ein Lautsprecher am F_PANEL (SPEAK) steckt.</p>
        <ul><li>Lautsprecher anschließen oder ein Debug-Gerät verwenden.</li><li>Minimalkonfiguration testen: CPU, Kühler, ein RAM-Modul in DDR4_A2, Grafik.</li><li>Bei Ryzen 5000 auf einem alten BIOS: Q-Flash Plus nutzen (Taster an der Rückseite).</li></ul>` },
    ],
    quiz: [
      ['Wo sitzen beim AM4-Sockel die Pins?', 'An der CPU (PGA). Der Sockel hat nur Löcher.'],
      ['Ein Kunde steckt DDR5-Module in das B550. Was passiert?', 'Sie passen nicht: Das B550 nimmt nur DDR4 auf, die Kerbe sitzt an einer anderen Stelle.'],
      ['Warum läuft die SSD in M2A_CPU mit einem Ryzen 5 5600G langsamer als mit einem 5600X?', 'Die G-CPU stellt nur PCIe 3.0 bereit (ca. 4 GB/s statt ca. 8 GB/s).'],
      ['Ein Ryzen 5 5600X ohne Grafikkarte: Der Monitor hängt am HDMI des Mainboards. Ergebnis?', 'Kein Bild – die CPU hat keine integrierte Grafik.'],
      ['Woran erkennst du beim B550 einen RAM-Fehler, wenn kein Bild kommt?', 'Nur an den Pieptönen – dafür muss ein Lautsprecher an F_PANEL stecken. Debug-LEDs gibt es nicht.'],
    ],
  },
];

// Zuordnung Bauteil-ID → Seite
export const PAGE_OF = {};
PAGES.forEach(p => p.items.forEach(id => PAGE_OF[id] = p.id));
PAGE_OF.crystal = 'clock';

// Sprungmarken ins Handbuch (GIGABYTE B760 DS3H GEN5, User's Manual): Bauteil-ID → [Seite, Abschnitt]
export const MANUAL = {
  board: [4, '1-1 Board-Layout'], socket: [11, '2-3 CPU einbauen'], cpu: [11, '2-3 CPU einbauen'], cooler: [12, '2-3 CPU-Kühler einbauen'],
  vrm: [7, '2-2 Technische Daten'], eps8: [20, '2-8 12V_2X4 (8-Pin)'], atx24: [20, '2-8 ATX (24-Pin)'], psu: [20, '2-8 Stromanschlüsse'],
  ramslots: [13, '2-4 Arbeitsspeicher einbauen'], ram: [13, '2-4 Arbeitsspeicher einbauen'],
  pcie16: [14, '2-5 Erweiterungskarte einbauen'], pcie1: [14, '2-5 Erweiterungskarte einbauen'], gpu: [14, '2-5 Erweiterungskarte einbauen'], slotcover: [14, '2-5 Erweiterungskarte einbauen'],
  m2a: [24, '2-8 M.2-Anschlüsse'], m2p: [24, '2-8 M.2-Anschlüsse'], nvme: [24, '2-8 M.2-Anschlüsse'], m2hs: [24, '2-8 M.2-Anschlüsse'], sata: [23, '2-8 SATA-Anschlüsse'],
  chipset: [7, '2-2 Technische Daten'], bios: [31, '3 BIOS-Setup'], qflash: [17, '2-7 Q-Flash Plus'], tpm: [28, '2-8 SPI_TPM'],
  cmos: [30, '2-8 Batterie (BAT)'], clrcmos: [30, '2-8 CLR_CMOS'], crystal: [4, '1-1 Board-Layout'], superio: [4, '1-1 Board-Layout'],
  codec: [16, '2-6 Audioanschlüsse'], lan: [16, '2-6 LAN-Anschluss'], usbhub: [28, '2-8 USB-Header'], io: [15, '2-6 Anschlüsse auf der Rückseite'], ioshield: [15, '2-6 Anschlüsse auf der Rückseite'],
  fpanel: [25, '2-8 F_PANEL'], faudio: [26, '2-8 F_AUDIO'], fusb: [28, '2-8 FUSB_1/FUSB_2'], fu32: [27, '2-8 F_U32'], fu32c: [27, '2-8 F_U32C'], com: [29, '2-8 COM'],
  fans: [21, '2-8 Lüfteranschlüsse'], rgb: [22, '2-8 ARGB / LED_C'], spdif: [26, '2-8 SPDIF_O'], rstsw: [17, '2-7 Reset-Taster'], rst: [29, '2-8 RST-Jumper'],
  debugled: [18, '2-7 Status-LEDs'], case: [6, '2-1 Sicherheitshinweise'], badbolt: [4, '1-1 Board-Layout (Montagelöcher)'],
};

// Sprungmarken ins Handbuch des B550 GAMING X V2 (Rev. 1301)
export const MANUAL_B550 = {
  board: [4, 'Board-Layout'], socket: [9, '1-3 CPU einbauen'], cpu: [9, '1-3 CPU einbauen'], cooler: [9, '1-3 CPU einbauen'],
  vrm: [6, '1-2 Technische Daten'], eps8: [13, '1-7 ATX_12V (8-Pin)'], atx24: [13, '1-7 ATX (24-Pin)'], psu: [13, '1-7 Stromanschlüsse'],
  ramslots: [9, '1-4 Arbeitsspeicher einbauen'], ram: [10, '1-4 Empfohlene Bestückung'],
  pcie16: [10, '1-5 Erweiterungskarte einbauen'], pcie1: [6, '1-2 Erweiterungssteckplätze'], gpu: [10, '1-5 Erweiterungskarte einbauen'],
  m2a: [16, '1-7 M.2-Anschlüsse'], m2p: [16, '1-7 M.2-Anschlüsse'], nvme: [16, '1-7 M.2-Anschlüsse'], sata: [16, '1-7 SATA-Anschlüsse'],
  chipset: [6, '1-2 Technische Daten'], bios: [20, '2 BIOS-Setup'], qflash: [11, '1-6 Q-Flash Plus'], tpm: [18, '1-7 TPM'],
  cmos: [19, '1-7 Batterie (BAT)'], clrcmos: [19, '1-7 CLR_CMOS'], crystal: [4, 'Board-Layout'], superio: [8, '1-2 Hardware Monitor'],
  codec: [11, '1-6 Audioanschlüsse'], lan: [11, '1-6 LAN-Anschluss'], io: [10, '1-6 Anschlüsse auf der Rückseite'],
  fpanel: [17, '1-7 F_PANEL'], faudio: [17, '1-7 F_AUDIO'], fusb: [18, '1-7 F_USB1/F_USB2'], fu32: [18, '1-7 F_U32'], fu32c: [19, '1-7 F_U32C'],
  fans: [14, '1-7 Lüfteranschlüsse'], rgb: [14, '1-7 LED-Header'],
};
export const PAGE_MANUAL_B550 = {
  board: [[4, 'Board-Layout'], [6, '1-2 Technische Daten']], cpu: [[9, '1-3 CPU einbauen']], ram: [[9, '1-4 Arbeitsspeicher (Dual Channel)']],
  chipset: [[6, '1-2 Technische Daten']], power: [[13, '1-7 ATX und ATX_12V']], firmware: [[20, '2 BIOS-Setup'], [24, '2-4 SVM Mode (Virtualisierung)'], [30, '2-5 AMD CPU fTPM'], [34, '2-7 CSM / Secure Boot']],
  cmos: [[19, '1-7 CLR_CMOS und Batterie']], clock: [[23, '2-4 Tweaker (Takt)']], pcie: [[10, '1-5 Erweiterungskarte'], [6, '1-2 Steckplätze']],
  storage: [[16, '1-7 M.2 und SATA'], [37, '3-1 RAID']], io: [[10, '1-6 Rückseite'], [12, '1-7 Interne Anschlüsse'], [17, '1-7 F_PANEL']],
  cooling: [[14, '1-7 Lüfteranschlüsse'], [31, '2-5 Smart Fan 5']], diag: [[17, '1-7 F_PANEL (Lautsprecher)'], [19, '1-7 Clear CMOS']],
  case: [[5, '1-1 Sicherheitshinweise'], [13, '1-7 Stromanschlüsse'], [17, '1-7 F_PANEL']], bench: [[13, '1-7 Pinbelegung ATX/ATX_12V']], os: [[33, '2-7 Boot / Secure Boot'], [39, '3-2 Treiber (APP Center)']],
  compare: [[4, 'Board-Layout'], [6, '1-2 Technische Daten']],
};
