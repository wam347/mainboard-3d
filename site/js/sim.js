// Inhalte für Boot-Simulation, Datenwege und Lernszenarien

// ---------------------------------------------------------------- Boot-Ablauf
// s = aktueller Zustand des Boards (siehe main.js → state())
export function bootSteps(s) {
  const chAll = [...new Set(s.ram.map(n => 'ddr' + n[0]))];
  const ch = s.bent ? chAll.filter(c => c !== 'ddrB') : chAll;      // verbogene Kontakte: Kanal B fehlt
  const bootBus = s.bootSlot || null;
  const gfxBus = s.gpuSlot ? (s.gpuSlot === 'pcie16' ? 'pcie16' : 'pcie1') : null;
  const igpu = s.cpu && s.m.igpu;
  const steps = [];
  const add = (o) => steps.push({ dur: 4.5, ...o });

  add({ id: 'standby', title: 'Standby: 5 V liegen an',
    desc: 'Auch im ausgeschalteten Zustand liefert das Netzteil über die lila Leitung 5 V Standby. Die CMOS-Batterie hält die Echtzeituhr (RTC) am Laufen.',
    buses: s.atx ? ['5vsb', ...(s.bat ? ['rtc'] : [])] : [], focus: 'atx24',
    err: !s.atx ? 'Das Netzteil ist nicht angeschlossen (24-Pin fehlt). Auf dem Board passiert gar nichts – keine LED, kein Lüfter.' : null });
  add({ id: 'button', title: 'Einschalttaster wird gedrückt',
    desc: 'Der Taster am Gehäuse schließt über F_PANEL kurz einen Kontakt. Der Chipsatz zieht daraufhin die grüne Leitung PS_ON auf Masse – das Netzteil schaltet ein.',
    buses: ['pwrbtn', 'pson'], focus: 'fpanel', errBuses: ['pwrbtn'],
    err: s.fpanel && !s.bypass ? 'Beim Drücken des Einschalters passiert gar nichts. Kein Lüfter, kein Ton.' : null });
  add({ id: 'psu', title: 'Netzteil liefert alle Spannungen',
    desc: 'Über den 24-Pin-Stecker kommen 12 V, 5 V und 3,3 V. Sind alle Spannungen stabil, meldet das Netzteil „Power Good“ (graue Leitung). Der 8-Pin-Stecker bringt 12 V zum Spannungswandler der CPU.',
    buses: ['psu24', ...(s.eps ? ['eps'] : [])], focus: 'atx24', errBuses: ['psu24'],
    err: s.short ? 'Das Netzteil springt kurz an (Klick) und schaltet sofort wieder ab.'
      : s.psuBad ? 'Die Lüfter zucken kurz – dann ist alles wieder dunkel. Power Good kommt nicht.' : null });
  add({ id: 'vrm', title: 'Spannungswandler (VRM) versorgen die CPU',
    desc: 'Das VRM macht aus 12 V die niedrige Kernspannung Vcore (ca. 0,7–1,5 V) – mit über 100 A. Die 8+2+1 Phasen arbeiten abwechselnd, damit die Spannung glatt bleibt.',
    buses: s.eps ? ['eps', 'vcore'] : ['eps'], led: 'CPU', focus: 'vrm', errBuses: ['eps'],
    err: !s.eps ? 'CPU-LED bleibt an: Der 8-Pin-Stecker fehlt. Das VRM bekommt keine 12 V – die CPU hat keinen Strom. Die Lüfter drehen kurz, dann passiert nichts.' : null });
  add({ id: 'clock', title: 'Der Takt startet',
    desc: 'Der Quarz schwingt sehr gleichmäßig. Der Chipsatz erzeugt daraus den Basistakt BCLK = 100 MHz. Der CPU-Takt ist BCLK × Multiplikator, z. B. 100 MHz × 46 = 4,6 GHz.',
    buses: ['xtal', 'bclk'], focus: 'crystal' });
  add({ id: 'firmware', title: 'CPU holt die Firmware aus dem BIOS-Chip',
    desc: 'Nach dem Reset springt die CPU an eine feste Adresse (Reset-Vektor). Die Befehle dafür kommen aus dem SPI-Flash (BIOS-Chip) über den Chipsatz und den DMI-Link. Dabei wird auch der Microcode für die CPU geladen.',
    buses: ['spi', 'dmi'], dir: { dmi: 1 }, led: 'CPU', focus: 'bios', errBuses: ['dmi'],
    err: !s.cpu ? 'CPU-LED bleibt an: Kein Prozessor im Sockel.'
      : s.biosOld ? 'CPU-LED bleibt an: Die CPU wird nicht gestartet – obwohl sie richtig sitzt und Strom bekommt. Die Firmware kann mit diesem Prozessor nichts anfangen.' : null });
  add({ id: 'thermal', title: 'CPU läuft – Temperatur wird überwacht',
    desc: 'Die CPU arbeitet jetzt. Der Kühler führt die Wärme ab. Der Super-I/O-Chip liest die Temperatursensoren und regelt die Lüfter über PWM.',
    buses: ['espi'], led: 'CPU', focus: 'cooler',
    err: !s.cooler ? 'Ohne Kühler steigt die Temperatur in wenigen Sekunden über 100 °C → Notabschaltung (THERMTRIP). Der PC geht sofort wieder aus.' : null,
    warn: s.cooler && s.fan && s.b.fanWarn ? 'Meldung auf dem Bildschirm: „CPU Fan Error! Press F1 to Run SETUP“ – der Start hält an, bis F1 gedrückt wird.' : null });
  add({ id: 'ram', title: 'Speichertraining (UEFI-Phase PEI)',
    desc: 'Die Firmware liest über den SPD-Chip die Daten der RAM-Module und stellt Takt und Timings ein. Danach werden die Module getestet. Erst jetzt kann der Arbeitsspeicher benutzt werden.',
    buses: ch, led: 'DRAM', focus: 'ram', errBuses: ch,
    err: !s.ram.length || !ch.length ? 'DRAM-LED bleibt an: Kein Arbeitsspeicher gefunden – das Board piept.'
      : s.ramDefect || s.memFail ? 'DRAM-LED bleibt an: Der Speichertest schlägt fehl.' : null,
    beep: !s.ram.length || !ch.length || s.ramDefect || s.memFail ? 'LLLL' : null,
    warn: s.bent && chAll.length === 2 ? `Es werden nur ${s.ram.filter(n => n[0] === 'A').length * 16} GB erkannt – eingebaut sind ${s.ram.length * 16} GB.`
      : s.ram.length && ch.length === 1 ? 'Nur ein Speicherkanal belegt (Single-Channel) – halbe Bandbreite.' : null });
  const dev = [gfxBus, ...s.boot, 'sata', 'usb', 'lan', 'audio', 'dmi'].filter(Boolean);
  add({ id: 'devices', title: 'Geräte erkennen (UEFI-Phase DXE)',
    desc: 'Treiber der Firmware suchen alle Geräte: Grafik, SSDs, SATA, USB, Netzwerk und Audio. Jedes PCIe-Gerät bekommt Adressen und Ressourcen zugeteilt (Enumeration).',
    buses: dev, led: 'VGA', focus: s.gpuSlot ? 'gpu' : 'io', errBuses: ['display'],
    err: !s.gpuSlot && !igpu ? 'VGA-LED bleibt an: Es wurde keine Grafikausgabe gefunden.'
      : s.caseMode && s.gpuSlot && !s.case.gpuPower ? 'VGA-LED bleibt an: Die Grafikkarte bekommt keinen Zusatzstrom – das 8-Pin-PCIe-Kabel vom Netzteil steckt nicht. Die Lüfter der Karte stehen.' : null,
    beep: (!s.gpuSlot && !igpu) || (s.caseMode && s.gpuSlot && !s.case.gpuPower) ? 'LKK' : null,
    warn: [s.gpuSlot && s.gpuSlot !== 'pcie16' ? 'Die Grafikkarte steckt in einem x1-Steckplatz am Chipsatz – sie läuft nur mit ca. 1 GB/s statt 64 GB/s.' : '',
      s.looseM2 ? `${s.looseM2 === 1 ? 'Eine M.2-SSD wird' : 'Zwei M.2-SSDs werden'} nicht erkannt: Sie sitzt schräg im Steckplatz (nicht festgeschraubt).` : '',
      s.caseMode && s.case.inCase && s.case.boardScrews < s.case.boardScrewsMax ? 'Das Mainboard ist nicht vollständig festgeschraubt – es kann sich beim Einstecken durchbiegen.' : '',
      s.caseMode && s.gpuSlot && s.case.inCase && !s.case.gpuScrewed ? 'Die Grafikkarte ist nicht am Slotblech festgeschraubt – sie kann aus dem Slot kippen.' : ''].filter(Boolean).join(' ') || null });
  const cmosBad = !s.bat || s.cmosEmpty;
  add({ id: 'cmos', title: 'Einstellungen aus dem CMOS laden',
    desc: 'Datum, Uhrzeit und die BIOS-Einstellungen (z. B. die Bootreihenfolge) liegen im CMOS-Speicher des Chipsatzes. Die Batterie hält sie, wenn der PC vom Strom getrennt ist.',
    buses: ['rtc'], errBuses: cmosBad ? ['rtc'] : [], softErr: cmosBad, focus: 'cmos', beep: cmosBad ? 'KK' : null,
    warn: cmosBad ? `CMOS-Prüfsumme falsch – BIOS lädt Standardwerte. Uhrzeit: 01.01.2023 00:00. Meldung: „CMOS Checksum Error – Press F1 to continue“.` : null });
  add({ id: 'boot', title: 'Startlaufwerk suchen (UEFI-Phase BDS)',
    desc: 'Die Firmware geht die Bootreihenfolge durch und sucht ein Laufwerk mit EFI-Systempartition. Dort startet sie den Bootloader (z. B. Windows Boot Manager oder GRUB).',
    buses: bootBus ? [bootBus, ...(['m2p', 'usb'].includes(bootBus) ? ['dmi'] : [])] : [], dir: { m2a: -1, m2p: -1, usb: -1, dmi: 1 }, led: 'BOOT', focus: 'nvme', beep: cmosBad ? null : 'K',
    err: !bootBus || s.bootNoOS ? 'BOOT-LED bleibt an: „Reboot and Select proper Boot device“ – es wurde kein Startlaufwerk gefunden.' : null,
    warn: s.boot.includes('m2a') && !s.hs ? 'Die SSD in M2A_CPU hat keinen Kühlkörper – bei großen Datenmengen wird sie heiß und bremst (Thermal Throttling).' : null });
  add({ id: 'os', title: 'Betriebssystem wird in den RAM geladen',
    desc: 'Der Bootloader lädt den Kernel des Betriebssystems von der SSD in den Arbeitsspeicher. Die CPU führt ihn aus – ab jetzt hat das Betriebssystem die Kontrolle.',
    buses: [bootBus, ...(['m2p', 'usb'].includes(bootBus) ? ['dmi'] : []), ...ch].filter(Boolean), dir: { m2a: -1, m2p: -1, usb: -1, dmi: 1, ddrA: 1, ddrB: 1 }, focus: 'ram',
    err: s.use === 'win11' && bootBus === 'usb' && !(s.b.ptt && s.b.secureBoot && !s.b.csm) ? 'Windows-Setup: „Auf diesem PC kann Windows 11 nicht ausgeführt werden. Dieser PC erfüllt nicht die Mindestanforderungen an das System.“ Die Installation bricht ab.' : null,
    note: s.use === 'win11' && bootBus === 'usb' ? 'Windows-11-Setup startet: „Wo möchten Sie Windows installieren?“'
      : s.use === 'legacy' && bootBus === 'usb' ? 'Das DOS-Prüfprogramm startet vom USB-Stick: „WAAGE-TEST v2.1 – Kalibrierung prüfen …“' : null });
  add({ id: 'run', title: 'Betrieb – der PC läuft',
    desc: 'Die CPU tauscht ständig Daten mit dem RAM aus. Das Bild geht über die Grafik zum Monitor, Eingaben kommen über USB, Daten aus dem Netzwerk über den LAN-Chip.',
    buses: [...ch, ...(s.gpuSlot ? [gfxBus, 'gpuout'] : ['display']), 'dmi', 'usb', 'lan', bootBus].filter(Boolean), focus: 'board', dur: 999,
    warn: osWarn(s), note: osNote(s) });
  return steps;
}

// Meldungen im laufenden Betriebssystem (je nach Einstellungen und Auftrag)
function osWarn(s) {
  const w = [];
  if (s.caseMode && s.case.inCase && s.case.air?.throttle) w.push(`Unter Last (Spiel, Rendern): CPU ${s.case.air.cpu} °C${s.case.air.gpu != null ? `, GPU ${s.case.air.gpu} °C` : ''} – die Bauteile drosseln ihren Takt (Thermal Throttling), der PC wird langsam und laut. ${s.case.air.text}`);
  if (s.b.fanMode === 'full') w.push(`Die Lüfter drehen dauerhaft mit voller Drehzahl (ca. 2450 U/min) – sehr laut, obwohl die CPU nur ${s.temp} °C warm ist.`);
  if (s.use === 'vm' && !s.b.vtx) w.push('VirtualBox: „VT-x is disabled in the BIOS for all CPU modes (VERR_VMX_MSR_ALL_VMX_DISABLED)“ – die virtuelle Maschine startet nicht.');
  if (s.use === 'perf' && s.memMT < 6000) w.push(`Task-Manager → Arbeitsspeicher: „Geschwindigkeit: ${s.memMT} MT/s“. Auf der Rechnung steht: 2 × 16 GB DDR5-6000.`);
  if (s.use === 'legacy' && s.bootSlot !== 'usb') w.push('Windows startet – das Prüfprogramm auf dem USB-Stick wird nicht gestartet.');
  return w.join(' ') || null;
}
function osNote(s) {
  if (s.use === 'vm' && s.b.vtx) return 'VirtualBox: Die virtuelle Maschine „Server 2022“ startet.';
  if (s.use === 'perf' && s.memMT >= 6000) return `Task-Manager → Arbeitsspeicher: „Geschwindigkeit: ${s.memMT} MT/s“ – so wie bezahlt.`;
  return null;
}

// ---------------------------------------------------------------- Datenwege
export const ROUTES = [
  { id: 'prog', title: 'Programm starten', icon: '▶',
    segs: [
      { buses: ['m2a'], dir: { m2a: -1 }, title: 'SSD → CPU', desc: 'Die Programmdatei wird von der NVMe-SSD gelesen. Sie fließt über 4 PCIe-4.0-Lanes direkt zur CPU (ca. 8 GB/s).' },
      { buses: ['ddrA', 'ddrB'], dir: { ddrA: 1, ddrB: 1 }, title: 'CPU → RAM', desc: 'Die CPU schreibt das Programm in den Arbeitsspeicher. Im Dual-Channel-Betrieb über beide Kanäle gleichzeitig (ca. 90 GB/s).' },
      { buses: ['ddrA', 'ddrB'], dir: { ddrA: -1, ddrB: -1 }, title: 'RAM → CPU (Cache)', desc: 'Beim Ausführen holt die CPU die Befehle aus dem RAM in ihren Cache (L3 → L2 → L1) und arbeitet sie ab.' },
    ],
    note: 'Der RAM ist mehr als 10-mal schneller als die SSD. Deshalb werden Programme vor dem Ausführen in den RAM geladen.' },
  { id: 'game', title: 'Spiel: Textur zur Grafikkarte', icon: '🎮',
    segs: [
      { buses: ['m2a'], dir: { m2a: -1 }, title: 'SSD → CPU', desc: 'Die Texturdatei wird von der SSD gelesen.' },
      { buses: ['ddrA', 'ddrB'], dir: { ddrA: 1, ddrB: 1 }, title: 'CPU → RAM', desc: 'Die Daten werden im RAM zwischengespeichert und, falls nötig, entpackt.' },
      { buses: ['ddrA', 'ddrB', 'pcie16'], dir: { ddrA: -1, ddrB: -1, pcie16: 1 }, title: 'RAM → Grafikkarte', desc: 'Über PCIe 5.0 x16 (ca. 64 GB/s) landen die Texturen im Grafikspeicher (VRAM).' },
      { buses: ['gpuout'], title: 'Grafikkarte → Monitor', desc: 'Die GPU berechnet das Bild und gibt es über HDMI oder DisplayPort aus.' },
    ],
    note: 'Die Grafikkarte gehört in PCIEX16: Im x1-Steckplatz hätte sie nur ca. 1 GB/s – Texturen würden viel langsamer geladen.' },
  { id: 'usb', title: 'Datei vom USB-Stick', icon: '🔌',
    segs: [
      { buses: ['usb'], dir: { usb: -1 }, title: 'USB-Stick → Chipsatz', desc: 'Der USB-Controller sitzt im Chipsatz (B760). Die Daten kommen dort an.' },
      { buses: ['dmi'], dir: { dmi: 1 }, title: 'Chipsatz → CPU (DMI)', desc: 'Alles, was am Chipsatz hängt, muss durch den DMI-Link zur CPU (DMI 4.0 x4, ca. 8 GB/s).' },
      { buses: ['ddrA', 'ddrB'], dir: { ddrA: 1, ddrB: 1 }, title: 'CPU → RAM', desc: 'Die Daten werden im Arbeitsspeicher abgelegt.' },
    ],
    note: 'Der DMI-Link ist ein Nadelöhr: USB, SATA, Netzwerk, Audio und der zweite M.2-Platz teilen sich seine Bandbreite.' },
  { id: 'copy', title: 'Kopieren: SATA → NVMe', icon: '📁',
    segs: [
      { buses: ['sata'], dir: { sata: -1 }, title: 'SATA-SSD → Chipsatz', desc: 'Die SATA-SSD liefert höchstens ca. 550 MB/s.' },
      { buses: ['dmi'], dir: { dmi: 1 }, title: 'Chipsatz → CPU', desc: 'Durch den DMI-Link zur CPU.' },
      { buses: ['ddrA', 'ddrB'], dir: { ddrA: 1, ddrB: 1 }, title: 'CPU ↔ RAM', desc: 'Das Betriebssystem puffert die Daten im RAM.' },
      { buses: ['m2a'], dir: { m2a: 1 }, title: 'CPU → NVMe-SSD', desc: 'Die NVMe-SSD könnte ca. 7 GB/s schreiben.' },
    ],
    note: 'Das langsamste Glied bestimmt die Geschwindigkeit: Hier ist es die SATA-SSD mit ca. 0,55 GB/s.' },
  { id: 'net', title: 'Netzwerkpaket kommt an', icon: '🌐',
    segs: [
      { buses: ['lan'], dir: { lan: -1 }, title: 'RJ-45 → LAN-Chip → Chipsatz', desc: 'Das Paket kommt über das Netzwerkkabel. Der Realtek-Chip hängt mit einer PCIe-Lane am Chipsatz.' },
      { buses: ['dmi'], dir: { dmi: 1 }, title: 'Chipsatz → CPU', desc: 'Weiter über den DMI-Link.' },
      { buses: ['ddrA', 'ddrB'], dir: { ddrA: 1, ddrB: 1 }, title: 'in den RAM (DMA)', desc: 'Per DMA (Direct Memory Access) schreibt der Netzwerkchip die Daten in den RAM, ohne dass die CPU jedes Byte kopieren muss.' },
    ],
    note: '1 Gbit/s Netzwerk = ca. 125 MB/s – im Vergleich zu RAM und PCIe sehr wenig.' },
  { id: 'key', title: 'Tastendruck bis zum Bild', icon: '⌨',
    segs: [
      { buses: ['usb'], dir: { usb: -1 }, title: 'Tastatur → Chipsatz', desc: 'Die USB-Tastatur meldet den Tastendruck an den USB-Controller im Chipsatz.' },
      { buses: ['dmi'], dir: { dmi: 1 }, title: 'Chipsatz → CPU', desc: 'Ein Interrupt sagt der CPU: „Es gibt neue Eingaben“.' },
      { buses: ['ddrA', 'ddrB'], title: 'CPU ↔ RAM', desc: 'Das Programm verarbeitet die Eingabe und ändert das Bild im Speicher.' },
      { buses: ['pcie16', 'gpuout'], dir: { pcie16: 1 }, title: 'CPU → Grafik → Monitor', desc: 'Das neue Bild geht über die Grafikkarte zum Monitor.' },
    ],
    note: 'Für einen einzigen Buchstaben arbeiten fast alle Teile des Mainboards zusammen.' },
  { id: 'm2cmp', title: 'Vergleich: M2A_CPU vs. M2P_SB', icon: '⚖',
    segs: [
      { buses: ['m2a'], dir: { m2a: -1 }, title: 'M2A_CPU: direkter Weg', desc: 'Die SSD in M2A_CPU ist direkt mit der CPU verbunden – kein Umweg.' },
      { buses: ['m2p', 'dmi'], dir: { m2p: -1, dmi: 1 }, title: 'M2P_SB: Umweg über den Chipsatz', desc: 'Die SSD in M2P_SB schickt ihre Daten erst zum Chipsatz und dann über den DMI-Link zur CPU. Den teilt sie sich mit allen anderen Geräten am Chipsatz.' },
    ],
    note: 'Das Systemlaufwerk gehört deshalb in M2A_CPU.' },
];

// ---------------------------------------------------------------- Lernszenarien
export const DEFAULT_LAYOUT = { atx24: 'atx24', eps8: 'eps8', bat: 'bat', cpu: 'socket', cooler: 'cooler', ram1: 'dimmA2', ram2: 'dimmB2', ram3: null, ram4: null, gpu: null, nvme1: 'm2a', nvme2: null, m2hs: 'm2hs' };
const ALL_OUT = Object.fromEntries(Object.keys(DEFAULT_LAYOUT).map(k => [k, null]));
const okBoot = 'Der PC startet ohne Fehler.';

export const SCENARIOS = [
  {
    id: 'build', level: 1, title: 'Grundaufbau: einen PC zusammenbauen',
    story: 'Ein Kunde hat alle Teile für einen Büro-PC gekauft. Bau das Mainboard fertig auf und teste es.',
    layout: { ...ALL_OUT }, cpu: 'i5-13400', faults: {},
    tasks: [
      ['CPU in den Sockel einsetzen', s => s.cpu],
      ['CPU-Kühler montieren', s => s.cooler],
      ['2 RAM-Module in DDR5_A2 und DDR5_B2', s => s.ram.length === 2 && s.ram.includes('A2') && s.ram.includes('B2')],
      ['NVMe-SSD in M2A_CPU', s => s.boot.includes('m2a')],
      ['M.2-Kühlkörper montieren (hält die SSD fest)', s => s.hs],
      ['CMOS-Batterie einsetzen', s => s.bat],
      ['8-Pin CPU-Strom anschließen', s => s.eps],
      ['24-Pin Hauptstrom anschließen (zuletzt!)', s => s.atx],
      ['PC einschalten – Start erfolgreich', (s, ok) => ok],
    ],
    hints: ['Fang mit der CPU an: Hebel öffnen, CPU senkrecht einlegen (Dreieck beachten).', 'Bei zwei RAM-Modulen sagt das Handbuch: DDR5_A2 und DDR5_B2 – dann läuft Dual-Channel.', 'Die Stromstecker kommen erst ganz zum Schluss.'],
    solution: 'Reihenfolge: CPU → Kühler → RAM (A2 + B2) → NVMe-SSD → M.2-Kühlkörper → CMOS-Batterie → 8-Pin → 24-Pin → einschalten. Eine Grafikkarte ist nicht nötig, weil der i5-13400 eine integrierte Grafik hat.',
    goal: (s, ok) => ok && s.ram.length === 2 && s.ram.includes('A2') && s.ram.includes('B2') && s.hs && s.boot.includes('m2a') && s.bat,
  },
  {
    id: 'ram', level: 2, title: 'Der PC piept und bleibt schwarz',
    story: 'Ein Kunde meldet: „Mein PC piept beim Einschalten und zeigt kein Bild.“ Auf dem Mainboard leuchtet eine rote LED. Finde den Fehler und repariere den PC. Ersatzteile liegen auf der Ablage – der Kunde möchte am Ende wieder 32 GB Arbeitsspeicher haben.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: { ramDefect: 'random' },
    tasks: [
      ['PC einschalten und Debug-LED ablesen', (s, ok, st) => st.boots > 0],
      ['Fehlerquelle eingrenzen', (s, ok, st) => !s.ramDefect && st.boots > 0],
      ['Fehler beheben (wieder 32 GB, volle Leistung)', s => !s.ramDefect && s.ram.length === 2 && s.ram.includes('A2') && s.ram.includes('B2')],
      ['PC startet ohne Fehler', (s, ok) => ok],
    ],
    hints: ['Welche Debug-LED bleibt an? DRAM bedeutet: Problem mit dem Arbeitsspeicher.', 'Teste die Module einzeln: Nimm eines heraus und starte neu. Startet der PC jetzt, war das andere Modul in Ordnung.', 'Ersetze das defekte Modul durch das Ersatzmodul von der Ablage.'],
    solution: 'Eines der beiden eingebauten Module ist defekt. Mit nur einem Modul testen → so findet man das defekte. Dieses durch das Ersatzmodul ersetzen und wieder A2 + B2 belegen.',
    goal: (s, ok) => ok && !s.ramDefect && s.ram.length === 2 && s.ram.includes('A2') && s.ram.includes('B2'),
  },
  {
    id: 'cmos', level: 1, title: 'Uhrzeit und Einstellungen sind weg',
    story: 'Eine Kundin ärgert sich: „Jedes Mal, wenn ich den Stecker ziehe, steht die Uhr auf 01.01.2023 und ich muss beim Start F1 drücken.“ Finde die Ursache.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: { cmosEmpty: true },
    tasks: [
      ['PC einschalten und Meldung lesen', (s, ok, st) => st.boots > 0],
      ['Ursache nachweisen', (s, ok, st) => st.measured],
      ['Fehler beheben', s => s.bat && !s.cmosEmpty],
      ['PC startet ohne Warnung', (s, ok, st) => ok && !st.lastWarnCmos],
    ],
    hints: ['Wo speichert das Mainboard Uhrzeit und Einstellungen, wenn kein Strom da ist?', 'Klicke die CMOS-Batterie an und miss die Spannung. Eine CR2032 hat neu ca. 3 V.', 'Batterie herausnehmen und wieder einsetzen = neue Batterie einsetzen.'],
    solution: 'Die CMOS-Batterie ist leer (ca. 2,1 V statt 3 V). Ohne Batterie gehen Uhrzeit und BIOS-Einstellungen verloren, sobald der PC vom Netz getrennt wird. Neue CR2032 einsetzen, danach Uhrzeit und Einstellungen im BIOS neu setzen.',
    goal: (s, ok, st) => ok && !s.cmosEmpty && s.bat && !st.lastWarnCmos,
  },
  {
    id: 'nogfx', level: 1, title: 'Kein Bild am Monitor',
    story: 'Ein Schüler hat sich einen PC gebaut. Der PC läuft (Lüfter drehen), aber der Monitor bleibt schwarz. Der Bildschirm hängt am HDMI-Anschluss des Mainboards.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400F', faults: {},
    tasks: [
      ['PC einschalten und Debug-LED ablesen', (s, ok, st) => st.boots > 0],
      ['Ursache finden', (s, ok, st) => st.cpuChecked],
      ['Bildausgabe herstellen', s => s.gpuSlot === 'pcie16' || !!s.m.igpu],
      ['PC startet mit Bild', (s, ok) => ok],
    ],
    hints: ['Welche LED leuchtet? VGA bedeutet: Problem mit der Grafikausgabe.', 'Schau dir das CPU-Modell genau an. Was bedeutet das „F“ am Ende?', 'F-Modelle haben keine integrierte Grafik. Es braucht eine Grafikkarte – im richtigen Steckplatz.'],
    solution: 'Der i5-13400F hat keine integrierte Grafik – HDMI und DisplayPort am Mainboard bleiben dunkel. Lösung: Grafikkarte in PCIEX16 einbauen und den Monitor dort anschließen (oder eine CPU ohne „F“ verwenden).',
    goal: (s, ok) => ok && (s.gpuSlot === 'pcie16' || !!s.m.igpu),
  },
  {
    id: 'bios', level: 3, title: 'Nach dem Aufrüsten geht nichts mehr',
    story: 'Ein Kunde hat seinen alten Prozessor gegen einen Core i9-14900K getauscht. Jetzt startet der PC nicht mehr, die CPU-LED leuchtet. Die alte CPU hat er schon verkauft. Auf dem Tisch liegt noch ein USB-Stick mit Dateien von der Hersteller-Webseite.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i9-14900K', faults: { biosOld: true },
    tasks: [
      ['PC einschalten und Debug-LED ablesen', (s, ok, st) => st.boots > 0],
      ['Board genauer untersuchen', (s, ok, st) => st.qflashSeen],
      ['Fehler beheben – ohne andere CPU', s => !s.biosOld],
      ['PC startet mit der neuen CPU', (s, ok) => ok],
    ],
    hints: ['Die CPU sitzt richtig und ist neu. Was muss das Mainboard über eine CPU „wissen“, um sie zu starten?', 'Neue CPUs brauchen oft eine neuere BIOS-Version (Microcode). Ohne alte CPU kann man aber nicht ins BIOS …', 'Q-Flash Plus: Taste auf dem Board. Funktioniert ohne CPU und RAM – nur der 24-Pin-Stecker muss stecken (Standby-Strom!).'],
    solution: 'Die alte BIOS-Version unterstützt die 14. Generation noch nicht. Mit Q-Flash Plus wird das BIOS direkt vom USB-Stick in den SPI-Chip geschrieben – ohne CPU. Voraussetzung: PC aus, aber Netzteil angeschlossen (5 V Standby). (Vereinfachtes Szenario.)',
    goal: (s, ok) => ok && !s.biosOld,
  },
  {
    id: 'boot', level: 1, title: '„Reboot and Select proper Boot device“',
    story: 'Nach dem Umbau zeigt ein PC nur noch eine schwarze Seite mit dem Text „Reboot and Select proper Boot device“. Finde heraus, was fehlt.',
    layout: { ...DEFAULT_LAYOUT, nvme1: null, m2hs: null }, cpu: 'i5-13400', faults: {},
    tasks: [
      ['PC einschalten und Debug-LED ablesen', (s, ok, st) => st.boots > 0],
      ['Fehler beheben', s => s.boot.includes('m2a')],
      ['Alles fachgerecht montiert', s => s.hs],
      ['PC startet das Betriebssystem', (s, ok) => ok],
    ],
    hints: ['Die BOOT-LED bedeutet: Es wurde kein Laufwerk mit Betriebssystem gefunden.', 'Auf welchem Platz ist die Systemplatte am schnellsten angebunden?', 'Nach der SSD den M.2-Kühlkörper wieder aufschrauben.'],
    solution: 'Die NVMe-SSD mit dem Betriebssystem fehlt. Sie gehört in M2A_CPU (direkt an der CPU), danach den Kühlkörper montieren.',
    goal: (s, ok) => ok && s.boot.includes('m2a') && s.hs,
  },
  {
    id: 'heat', level: 1, title: 'PC geht nach Sekunden aus',
    story: 'Ein Azubi hat einen PC zusammengebaut. Nach dem Einschalten laufen die Lüfter kurz an, dann ist er sofort wieder aus.',
    layout: { ...DEFAULT_LAYOUT, cooler: null }, cpu: 'i5-13400', faults: {},
    tasks: [['Fehler im Start-Ablauf finden', (s, ok, st) => st.boots > 0], ['Fehler beheben', s => s.cooler], ['PC läuft stabil', (s, ok) => ok]],
    hints: ['Beobachte, bei welchem Schritt der Start abbricht.', 'Was passiert mit einer CPU, die 65 W Wärme nicht loswird?'],
    solution: 'Der CPU-Kühler fehlt. Die CPU überhitzt in Sekunden und schaltet sich zum Schutz ab (THERMTRIP). Kühler mit Wärmeleitpaste montieren.',
    goal: (s, ok) => ok && s.cooler,
  },
  {
    id: 'eps', level: 2, title: 'Lüfter drehen, sonst passiert nichts',
    story: 'Nach einem Netzteiltausch drehen beim Einschalten nur kurz die Lüfter. Kein Bild, keine Töne. Die CPU-LED leuchtet.',
    layout: { ...DEFAULT_LAYOUT, eps8: null }, cpu: 'i5-13400', faults: {},
    tasks: [['Debug-LED ablesen', (s, ok, st) => st.boots > 0], ['Ursache finden und beheben', s => s.eps], ['PC startet', (s, ok) => ok]],
    hints: ['Die CPU-LED kann zwei Ursachen haben: keine CPU – oder keine Spannung für die CPU.', 'Woher bekommt das VRM seine 12 V?'],
    solution: 'Der 8-Pin-Stecker (ATX_12V_2X4) wurde beim Netzteiltausch vergessen. Ohne ihn hat das VRM keine 12 V und die CPU keinen Strom.',
    goal: (s, ok) => ok && s.eps,
  },
  {
    id: 'channel', level: 2, title: 'PC ist langsamer als erwartet',
    story: 'Ein Kunde sagt: „Ich habe 2 × 16 GB RAM eingebaut, aber der PC ist langsamer als der meines Kollegen mit den gleichen Teilen.“ Der PC startet ohne Fehler.',
    layout: { ...DEFAULT_LAYOUT, ram1: 'dimmA1', ram2: 'dimmA2' }, cpu: 'i5-13400', faults: {},
    tasks: [['Systemcheck ansehen', (s, ok, st) => st.boots > 0], ['Ursache beheben', s => s.ram.includes('A2') && s.ram.includes('B2') && s.ram.length === 2], ['PC startet mit voller Leistung', (s, ok) => ok]],
    hints: ['Achte im Start-Ablauf auf den Schritt „Speichertraining“ – wie viele Kanäle leuchten?', 'Kanal A = A1/A2, Kanal B = B1/B2. Beide Module stecken im selben Kanal.'],
    solution: 'Beide Module stecken in Kanal A → Single-Channel, nur halbe Speicherbandbreite. Richtig: DDR5_A2 + DDR5_B2 (Dual-Channel).',
    goal: (s, ok) => ok && s.ram.includes('A2') && s.ram.includes('B2') && s.ram.length === 2,
  },
  {
    id: 'gpuslot', level: 2, title: 'Spiele ruckeln trotz guter Grafikkarte',
    story: 'Ein Gamer beschwert sich: „Meine neue Grafikkarte ist kaum schneller als die alte integrierte Grafik.“',
    layout: { ...DEFAULT_LAYOUT, gpu: 'pcie1_3' }, cpu: 'i5-13400F', faults: {},
    tasks: [['PC starten und Meldungen lesen', (s, ok, st) => st.boots > 0], ['Ursache beheben', s => s.gpuSlot === 'pcie16'], ['PC startet', (s, ok) => ok]],
    hints: ['Schau dir den Datenweg „Spiel: Textur zur Grafikkarte“ an.', 'Die unteren Steckplätze sind lang, haben aber nur 1 Lane am Chipsatz.'],
    solution: 'Die Grafikkarte steckt in PCIEX1_3 (PCIe 3.0 x1, ca. 1 GB/s). Richtig ist PCIEX16 (PCIe 5.0 x16 direkt an der CPU, ca. 64 GB/s).',
    goal: (s, ok) => ok && s.gpuSlot === 'pcie16',
  },
  {
    id: 'psu', level: 2, title: 'Kurzes Zucken, dann ist alles aus',
    story: 'Ein älterer Büro-PC: Beim Einschalten zucken kurz die Lüfter, dann ist alles dunkel. Ersatzteile aus dem Lager stehen bereit.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: { psuBad: true },
    tasks: [['Fehler beobachten', (s, ok, st) => st.boots > 0], ['Ursache messtechnisch nachweisen', (s, ok, st) => st.measuredPsu], ['Fehler beheben', s => !s.psuBad], ['PC startet', (s, ok) => ok]],
    hints: ['Liefert das Netzteil die richtigen Spannungen? Miss am 24-Pin-Stecker (Info-Fenster des Steckers).', 'Die Spannungen dürfen höchstens 5 % abweichen: +12 V also zwischen 11,4 und 12,6 V.', 'Das Netzteil gegen das Ersatznetzteil tauschen.'],
    solution: 'Das Netzteil ist defekt: +12 V liegt nur bei ca. 10,3 V und +5 V bei 4,7 V (erlaubt: ±5 %). Deshalb meldet es kein „Power Good“ und das Board schaltet ab. Netzteil tauschen.',
    goal: (s, ok) => ok && !s.psuBad,
  },
  {
    id: 'fpanel', level: 2, title: 'Der Einschalter tut nichts',
    story: 'Nach einem Gehäusewechsel lässt sich ein PC nicht mehr einschalten. Das Netzteil ist neu und laut Kunde in Ordnung.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: { fpanelWrong: true },
    tasks: [['Fehler beobachten', (s, ok, st) => st.boots > 0], ['Netzteil als Ursache ausschließen', (s, ok, st) => st.measuredPsu], ['Ursache finden und beheben', s => !s.fpanel], ['PC startet über den Einschalter', (s, ok, st) => ok && !st.lastBypass]],
    hints: ['Liegt am 24-Pin-Stecker die Standby-Spannung (lila, 5 V) an? Dann bekommt das Board Strom.', 'Wie kommt der Druck auf den Einschalter zum Mainboard? Teste: Startet der PC, wenn man die Kontakte direkt überbrückt?', 'Prüfe die Belegung am Front-Panel-Anschluss F_PANEL.'],
    solution: 'Das Kabel des Einschalters („POWER SW“) steckt auf den RESET-Kontakten – und umgekehrt. Am F_PANEL auf PW+/PW− umstecken. Profi-Test: PW-Kontakte kurz mit einem Schraubendreher überbrücken – startet der PC, sind Board und Netzteil in Ordnung.',
    goal: (s, ok, st) => ok && !s.fpanel && !st.lastBypass,
  },
  {
    id: 'short', level: 3, title: 'Nach dem Umbau springt nichts an',
    story: 'Ein Kollege hat das Mainboard in ein neues Gehäuse eingebaut. Beim Einschalten klickt das Netzteil kurz – dann passiert nichts mehr. Ein anderes Netzteil zeigt das gleiche Verhalten.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: { shortBolt: true },
    tasks: [['Fehler beobachten', (s, ok, st) => st.boots > 0], ['Spannungen prüfen', (s, ok, st) => st.measuredPsu], ['Ursache finden und beheben', s => !s.short], ['PC startet', (s, ok) => ok]],
    hints: ['Die Spannungen brechen sofort zusammen. Wann schaltet ein Netzteil zum Schutz ab?', 'Was hat sich beim Umbau geändert? Sieh dir an, wie das Board im Gehäuse befestigt ist.', 'Im Info-Fenster des Mainboards: „Unterseite prüfen“.'],
    solution: 'Ein zusätzlicher Abstandsbolzen im Gehäuse sitzt dort, wo das Board kein Montageloch hat. Er berührt Leiterbahnen auf der Unterseite → Kurzschluss → das Netzteil schaltet zum Schutz ab. Bolzen nur unter den Montagelöchern setzen.',
    goal: (s, ok) => ok && !s.short,
  },
  {
    id: 'pins', level: 3, title: 'Nur die Hälfte vom Arbeitsspeicher',
    story: 'Ein Kunde: „Windows zeigt nur 16 GB an, obwohl 32 GB eingebaut sind. Das ist so, seit ich einen neuen CPU-Kühler montiert habe.“',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: { bentPins: true },
    tasks: [['Fehler im Start-Ablauf nachvollziehen', (s, ok, st) => st.boots > 0], ['Ursache finden', (s, ok, st) => st.pinsChecked], ['Fehler beheben', s => !s.bent], ['PC startet mit 32 GB im Dual-Channel', (s, ok) => ok]],
    hints: ['Tausch oder Umstecken der Module ändert nichts. Wo sitzt eigentlich der Speicher-Controller?', 'Der Speicher-Controller ist in der CPU. Kanal B ist über viele Kontakte im Sockel angebunden.', 'Kühler und CPU ausbauen, dann den Sockel mit der Lupe prüfen (Info-Fenster des Sockels).'],
    solution: 'Beim Kühlerwechsel wurde die CPU herausgenommen. Dabei wurden Kontakte im Sockel verbogen – Kanal B des Speichers ist nicht mehr angebunden. Die Kontakte vorsichtig mit Lupe und Pinzette ausrichten (in der Praxis oft ein Fall für die Werkstatt).',
    goal: (s, ok) => ok && !s.bent && s.ram.includes('A2') && s.ram.includes('B2'),
  },
  {
    id: 'fan', level: 1, title: 'Der PC will beim Start eine Taste',
    story: 'Bei jedem Start bleibt der PC mit einer englischen Meldung stehen und wartet, bis man F1 drückt.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: { fanUnplugged: true },
    tasks: [['Meldung lesen', (s, ok, st) => st.boots > 0], ['Ursache beheben', s => !s.fan], ['PC startet ohne Meldung', (s, ok, st) => ok && !st.lastWarnFan]],
    hints: ['Lies die Meldung beim Start genau. Was bedeutet „Fan“?', 'Dreht sich der CPU-Lüfter, wenn der PC läuft?', 'Im Info-Fenster des CPU-Kühlers siehst du, ob das Lüfterkabel steckt.'],
    solution: 'Das Lüfterkabel des CPU-Kühlers ist nicht angeschlossen. Das BIOS erkennt keine Drehzahl und meldet „CPU Fan Error“. Kabel an CPU_FAN anschließen (nicht an SYS_FAN).',
    goal: (s, ok, st) => ok && !s.fan && !st.lastWarnFan,
  },
  {
    id: 'bootorder', level: 2, title: 'Windows ist verschwunden',
    story: 'Ein Kunde hat eine zweite SSD eingebaut, um mehr Platz zu haben. Seitdem startet Windows nicht mehr. Die neue SSD soll auf jeden Fall im PC bleiben.',
    layout: { ...DEFAULT_LAYOUT, nvme2: 'm2p' }, cpu: 'i5-13400', faults: {}, bios: { bootOrder: ['nvme2', 'nvme1', 'usb'] },
    tasks: [['Fehlermeldung lesen', (s, ok, st) => st.boots > 0], ['Ursache finden', (s, ok, st) => st.biosSeen], ['Fehler beheben – beide SSDs bleiben drin', s => !s.bootNoOS && s.boot.length === 2], ['Windows startet', (s, ok) => ok]],
    hints: ['Die SSD mit Windows ist noch eingebaut. Woher weiß die Firmware, von welchem Laufwerk sie starten soll?', 'Im BIOS-Setup gibt es die Bootreihenfolge. Ins Setup kommst du, wenn du beim Start Entf drückst.', 'BIOS-Setup → Reiter Boot → Boot Option #1 = Windows Boot Manager. Dann mit F10 speichern.'],
    solution: 'Nach dem Einbau hat das BIOS die neue, leere SSD an die erste Stelle der Bootreihenfolge gesetzt. Im BIOS-Setup die SSD mit dem „Windows Boot Manager“ als erstes Startlaufwerk einstellen.',
    goal: (s, ok) => ok && !s.bootNoOS && s.boot.length === 2,
  },
  {
    id: 'clrcmos', level: 2, title: 'Gestern ging er noch',
    story: 'Ein Schüler hat gestern „ein bisschen im BIOS herumprobiert“, um seinen PC schneller zu machen. Heute startet der PC nicht mehr und piept.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: {}, bios: { xmp: true, memFreq: '7200' },
    tasks: [['Fehler beobachten', (s, ok, st) => st.boots > 0], ['Ursache eingrenzen', (s, ok, st) => st.boots >= 2], ['Fehler beheben', s => !s.memFail], ['PC startet', (s, ok) => ok]],
    hints: ['Die LED zeigt auf den Arbeitsspeicher. Sind die Module wirklich kaputt? Teste sie einzeln.', 'Wenn jedes Modul einzeln versagt, liegt es nicht an den Modulen. Was wurde zuletzt verändert?', 'BIOS-Einstellungen zurücksetzen: Jumper CLR_CMOS (vorher Netzstecker ziehen!) oder die Batterie kurz herausnehmen.'],
    solution: 'Im BIOS wurde ein zu hoher Speichertakt eingestellt (DDR5-7200 statt 6000 – Übertakten). Das Speichertraining schlägt fehl, ins BIOS-Setup kommt man nicht mehr. Mit Clear CMOS (Jumper CLR_CMOS oder Batterie kurz entfernen) werden die Werkseinstellungen geladen – danach startet der PC wieder. Im Tweaker sieht man danach wieder „Auto“.',
    goal: (s, ok) => ok && !s.memFail,
  },
  {
    id: 'win11', level: 2, title: 'Die Installation bricht ab',
    story: 'Ein neuer Büro-PC soll Windows 11 bekommen. Der Installations-Stick steckt und der PC startet davon – aber das Setup bricht mit einer Meldung ab. Die Hardware ist neu und passt eigentlich.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: {}, use: 'win11',
    usb: { name: 'UEFI: USB-Stick (Windows 11 Setup)' }, disks: { nvme1: { name: 'NVMe-SSD 1 TB (leer)', os: false } },
    bios: { csm: true, secureBoot: false, ptt: false, bootOrder: ['usb', 'nvme1', 'nvme2'] },
    tasks: [['Setup starten und Meldung lesen', (s, ok, st) => st.boots > 0], ['BIOS-Setup öffnen', (s, ok, st) => st.biosSeen], ['Voraussetzungen im BIOS herstellen', s => s.b.ptt && s.b.secureBoot && !s.b.csm], ['Windows-11-Setup läuft', (s, ok) => ok && s.bootSlot === 'usb']],
    hints: ['Welche Voraussetzungen hat Windows 11 außer CPU und RAM? Denk an Sicherheit.', 'Windows 11 braucht TPM 2.0 und Secure Boot. Beides stellt man im BIOS-Setup ein (beim Start Entf drücken). Das TPM heißt bei Intel „PTT“.', 'Secure Boot lässt sich erst einschalten, wenn „CSM Support“ aus ist (Reiter Boot). Danach mit F10 speichern.'],
    solution: 'Im BIOS war der Legacy-Modus (CSM) an, Secure Boot und das Firmware-TPM (Intel PTT) waren aus. Richtig: Settings → Intel PTT = Enabled; Boot → CSM Support = Disabled, dann Secure Boot = Enabled; mit F10 speichern. (Vereinfacht: Das echte Setup prüft TPM 2.0 und Secure-Boot-Fähigkeit.)',
    goal: (s, ok) => ok && s.bootSlot === 'usb' && s.b.ptt && s.b.secureBoot && !s.b.csm,
  },
  {
    id: 'vm', level: 1, title: 'Die virtuelle Maschine will nicht',
    story: 'Ein Azubi soll auf seinem Schulungs-PC mit VirtualBox einen Windows-Server als virtuelle Maschine betreiben. Der PC startet normal, aber die VM bricht sofort mit einer Fehlermeldung ab.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: {}, use: 'vm',
    tasks: [['PC starten und Meldung lesen', (s, ok, st) => st.boots > 0], ['BIOS-Setup öffnen', (s, ok, st) => st.biosSeen], ['Einstellung korrigieren', s => s.b.vtx], ['Die VM startet', (s, ok, st) => ok && s.b.vtx && !st.lastWarnOs]],
    hints: ['Lies die Fehlermeldung genau: Welche Technik wird genannt, und wo ist sie ausgeschaltet?', 'VT-x ist die Hardware-Virtualisierung der Intel-CPU. Sie wird im BIOS-Setup eingeschaltet (beim Start Entf drücken).', 'Reiter Settings → „Intel Virtualization Technology“ = Enabled, dann F10.'],
    solution: 'Die Hardware-Virtualisierung VT-x war im BIOS ausgeschaltet (bei vielen Boards ab Werk). Settings → Intel Virtualization Technology = Enabled, mit F10 speichern. Danach startet die VM.',
    goal: (s, ok, st) => ok && s.b.vtx && !st.lastWarnOs,
  },
  {
    id: 'xmp', level: 2, title: 'Langsamer als bezahlt',
    story: 'Ein Gamer hat sich teuren DDR5-6000-Speicher gekauft. Im Task-Manager steht aber eine kleinere Geschwindigkeit. Er fragt, ob der Händler ihn betrogen hat.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i7-14700K', faults: {}, use: 'perf',
    tasks: [['Geschwindigkeit nachprüfen', (s, ok, st) => st.boots > 0], ['BIOS-Setup öffnen', (s, ok, st) => st.biosSeen], ['Speicher mit der gekauften Geschwindigkeit betreiben', s => s.memMT === 6000 && !s.memFail], ['PC startet stabil', (s, ok) => ok && s.memMT === 6000]],
    hints: ['Was bedeutet „DDR5-6000“? Mit welcher Geschwindigkeit läuft DDR5 ohne besondere Einstellung?', 'Im SPD-Chip des Moduls ist ein Profil mit den schnelleren Werten gespeichert. Es muss im BIOS-Setup aktiviert werden (Reiter Tweaker).', 'X.M.P. = Profile1, dann F10. Den Takt nicht von Hand über 6000 stellen!'],
    solution: 'Der Händler hat nicht betrogen: DDR5 läuft ohne XMP nur mit dem Standardtakt 4800 MT/s. Im BIOS unter Tweaker das XMP-Profil (Profile1, DDR5-6000) aktivieren und speichern. Höhere Werte von Hand lassen das Speichertraining scheitern.',
    goal: (s, ok) => ok && s.memMT === 6000,
  },
  {
    id: 'noise', level: 1, title: 'Lärm im Büro',
    story: 'Eine Kollegin beschwert sich: Ihr neuer PC ist direkt nach dem Einschalten so laut, dass sie nicht mehr telefonieren kann – obwohl sie nur E-Mails schreibt.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: {}, bios: { fanMode: 'full' },
    tasks: [['Fehler beobachten', (s, ok, st) => st.boots > 0], ['BIOS-Setup öffnen', (s, ok, st) => st.biosSeen], ['Ursache beheben', s => s.b.fanMode !== 'full'], ['PC läuft leise', (s, ok, st) => ok && !st.lastWarnOs]],
    hints: ['Ist die CPU wirklich heiß? Vergleiche Temperatur und Lüfterdrehzahl.', 'Wie schnell der Lüfter dreht, bestimmt die Lüfterkurve im BIOS (Reiter Settings, Smart Fan).', '„Full Speed“ bedeutet immer 100 %. Normal oder Silent wählen und mit F10 speichern.'],
    solution: 'Im BIOS war die Lüftersteuerung auf „Full Speed“ gestellt – der Lüfter dreht immer mit 100 %, auch bei 35 °C. Settings → CPU_FAN Control Mode = Normal (oder Silent), F10. Die Lüfterkurve regelt dann nach Temperatur.',
    goal: (s, ok, st) => ok && s.b.fanMode !== 'full' && !st.lastWarnOs,
  },
  {
    id: 'legacy', level: 3, title: 'Das Prüfprogramm vom Hersteller',
    story: 'Der Hersteller einer alten Laborwaage hat einen USB-Stick mit einem DOS-Prüfprogramm geschickt. Es soll auf diesem PC gestartet werden. Der Stick steckt, aber der PC startet immer nur Windows. Windows selbst darf nicht verändert werden.',
    layout: { ...DEFAULT_LAYOUT }, cpu: 'i5-13400', faults: {}, use: 'legacy',
    usb: { name: 'USB-Stick: Prüfprogramm (Legacy)', legacy: true }, bios: { secureBoot: true },
    tasks: [['Fehler beobachten', (s, ok, st) => st.boots > 0], ['BIOS-Setup öffnen', (s, ok, st) => st.biosSeen], ['USB-Stick im BIOS sichtbar machen', s => s.b.csm], ['Prüfprogramm startet vom USB-Stick', (s, ok) => ok && s.bootSlot === 'usb']],
    hints: ['Taucht der USB-Stick in der Bootreihenfolge überhaupt auf? Was ist an einem alten DOS-Programm anders als an Windows 11?', 'Alte Programme starten im Legacy-Modus (BIOS/MBR). Dafür braucht das UEFI das Kompatibilitätsmodul CSM.', 'CSM geht nur ohne Secure Boot. Danach den Stick über „Boot Override“ (Save & Exit) einmalig starten.'],
    solution: 'Das Prüfprogramm startet nur im Legacy-Modus. Boot → Secure Boot = Disabled, dann CSM Support = Enabled, speichern. Jetzt erscheint der Stick; über Save & Exit → Boot Override einmalig davon starten. Danach CSM wieder aus und Secure Boot wieder an – sonst ist Windows weniger geschützt.',
    goal: (s, ok) => ok && s.bootSlot === 'usb',
  },
  {
    id: 'case', level: 2, title: 'Umzug ins neue Gehäuse',
    story: 'Ein Kunde hat sein Mainboard schon mit CPU, Kühler, RAM und SSD bestückt. Jetzt soll alles in ein neues Gehäuse – mit Netzteil und Grafikkarte. Im Gehäuse stecken schon ein paar Abstandsbolzen vom Vorbesitzer.',
    layout: { ...DEFAULT_LAYOUT, atx24: null, eps8: null, gpu: null }, cpu: 'i5-13400F', faults: {}, caseMode: true,
    caseCfg: { standoff: [true, false, false, true, false, false, true, false, false] },
    tasks: [
      ['Abstandsbolzen nur unter die 6 Montagelöcher', s => s.case.standoffsOk && !s.case.wrongStandoff],
      ['I/O-Blende einsetzen', s => s.case.io],
      ['Netzteil einbauen und festschrauben', s => s.case.psuReady],
      ['Mainboard einsetzen und mit 6 Schrauben befestigen', s => s.case.inCase && s.case.boardScrews === s.case.boardScrewsMax],
      ['Grafikkarte in PCIEX16 und am Slotblech festschrauben', s => s.gpuSlot === 'pcie16' && s.case.gpuScrewed],
      ['24-Pin, 8-Pin, PCIe-Strom (Grafikkarte) und Front-Panel anschließen', s => s.atx && s.eps && s.case.gpuPower && s.case.fp],
      ['Seitenteil montieren', s => s.case.side],
      ['PC startet ohne Fehler', (s, ok) => ok],
    ],
    hints: ['Vergleiche die Bolzen im Gehäuse mit den Löchern im Mainboard (Info-Fenster des Gehäuses). Gelbe Ringe = freie Gewinde, anklicken setzt/entfernt einen Bolzen.', 'Reihenfolge: Bolzen → I/O-Blende → Netzteil → Mainboard → Schrauben → Slotblenden raus → Grafikkarte → Kabel → Seitenteil.', 'Der i5-13400F hat keine Grafik – ohne Grafikkarte bleibt der Bildschirm schwarz. Die Karte belegt zwei Slots: zwei Slotblenden entfernen.'],
    solution: 'Ein Bolzen des Vorbesitzers sitzt an einer Stelle ohne Montageloch → entfernen (sonst Kurzschluss). Die fehlenden Bolzen unter allen 6 Löchern setzen. I/O-Blende eindrücken, Netzteil einsetzen und mit 4 Schrauben befestigen, Mainboard einsetzen und mit 6 Schrauben festziehen. Zwei Slotblenden entfernen, Grafikkarte in PCIEX16 stecken und festschrauben. 24-Pin, 8-Pin, das 8-Pin-PCIe-Kabel an die Grafikkarte und das Front-Panel anschließen, Seitenteil montieren, testen.',
    goal: (s, ok) => ok && s.case.standoffsOk && !s.case.wrongStandoff && s.case.io && s.case.psuReady && s.case.boardScrews === s.case.boardScrewsMax && s.gpuSlot === 'pcie16' && s.case.gpuScrewed && s.case.gpuPower && s.case.fp && s.case.side,
  },
  {
    id: 'airflow', level: 2, title: 'Der Gaming-PC wird zu heiß',
    story: 'Ein Kunde hat seinen PC selbst ins Gehäuse gebaut und noch zwei Frontlüfter nachgerüstet. Beim Spielen wird er laut, langsam und richtig heiß. Prüfe Luftstrom und Kabel – ohne neue Teile zu kaufen.',
    layout: { ...DEFAULT_LAYOUT, gpu: 'pcie16' }, cpu: 'i5-13400F', faults: {}, caseMode: true,
    caseCfg: { inCase: true, io: true, psu: true, psuScrews: 4, standoff: [true, true, true, true, true, true, false, false, false], bscrew: [true, true, true, true, true, true, false, false, false],
      cover: [true, false, false, true, true, true, true], gscrew: { 1: true, 2: true }, fp: true, side: true, gpuPower: true,
      fans: { front1: 'out', front2: 'in', rear: 'in', top: null }, route: { atx24: 'front', eps8: 'front', pcie: 'front', fp: 'front', fan: 'front' } },
    tasks: [
      ['Luftstrom sichtbar machen (Info-Fenster des Gehäuses)', (s, ok, st) => !!st.airView],
      ['Lüfter richtig ausrichten: vorne rein, hinten/oben raus', s => s.case.air.level === 'gut'],
      ['Alle Kabel hinter den Mainboard-Träger verlegen', s => s.case.air.tidy],
      ['Seitenteil wieder montieren', s => s.case.side],
      ['PC startet, Temperaturen in Ordnung', (s, ok) => ok && !s.case.air.throttle],
    ],
    hints: ['Starte den PC und lies die Meldung unter Last. Dann im Info-Fenster des Gehäuses „💨 Luftstrom anzeigen“ – die Pfeile an den Lüftern zeigen die Richtung.', 'Kühle Luft gehört vorne hinein, warme Luft hinten und oben hinaus. Ein Lüfter, der gegen die anderen arbeitet, erzeugt einen Luft-Kurzschluss.', 'Kabel quer durchs Gehäuse bremsen den Luftstrom. Klick jedes Kabel an, dann läuft es hinter dem Mainboard-Träger (Gummitüllen).'],
    solution: 'Seitenteil abnehmen. Frontlüfter oben umdrehen (vorne beide Zuluft), Hecklüfter umdrehen (Abluft), optional einen Deckellüfter als Abluft einsetzen. Alle Kabel (24-Pin, 8-Pin, PCIe, Front-Panel, Lüfter) hinter den Mainboard-Träger verlegen. Seitenteil montieren, PC starten.',
    goal: (s, ok) => ok && s.case.air.level === 'gut' && s.case.air.tidy && s.case.side && !s.case.air.throttle,
  },
  {
    id: 'gpupower', level: 1, title: 'Neue Grafikkarte – Bildschirm bleibt schwarz',
    story: 'Ein Schüler hat seine neue Grafikkarte selbst eingebaut. Die Gehäuselüfter laufen, aber der Bildschirm bleibt schwarz und die Lüfter der Grafikkarte drehen sich nicht.',
    layout: { ...DEFAULT_LAYOUT, gpu: 'pcie16' }, cpu: 'i5-13400F', faults: {}, caseMode: true,
    caseCfg: { inCase: true, io: true, psu: true, psuScrews: 4, standoff: [true, true, true, true, true, true, false, false, false], bscrew: [true, true, true, true, true, true, false, false, false],
      cover: [true, false, false, true, true, true, true], gscrew: { 1: true, 2: true }, fp: true, side: true, gpuPower: false,
      fans: { front1: 'in', front2: 'in', rear: 'out', top: null }, route: { atx24: 'back', eps8: 'back', pcie: 'back', fp: 'back', fan: 'back' } },
    tasks: [
      ['PC starten und Debug-LEDs beobachten', (s, ok, st) => st.boots > 0],
      ['Ursache finden und beheben', s => s.case.gpuPower],
      ['PC startet mit Bild', (s, ok) => ok],
    ],
    hints: ['Welche Debug-LED leuchtet? Der i5-13400F hat keine eigene Grafik.', 'Grafikkarten mit mehr als 75 W brauchen zusätzlich Strom direkt vom Netzteil.', 'Seitenteil ab, dann am oberen Rand der Grafikkarte den grünen Ring anklicken: 8-Pin-PCIe-Kabel anschließen.'],
    solution: 'Die VGA-LED zeigt ein Grafikproblem. Der PCIe-Slot liefert höchstens 75 W – die Karte braucht zusätzlich das 8-Pin-PCIe-Kabel vom Netzteil. Seitenteil abnehmen, Kabel anstecken (am besten hinter dem Träger verlegt), Seitenteil montieren, starten.',
    goal: (s, ok) => ok && s.case.gpuPower,
  },
  {
    id: 'mystery', level: 3, title: 'Überraschungsfehler',
    story: 'Ein PC aus der Werkstatt startet nicht richtig. Niemand weiß, was kaputt ist. Nutze Debug-LEDs, Start-Ablauf und Systemcheck, um den Fehler zu finden.',
    mystery: ['ram', 'cmos', 'nogfx', 'boot', 'heat', 'eps', 'channel', 'gpuslot', 'psu', 'fpanel', 'short', 'pins', 'fan', 'bootorder', 'clrcmos'],
  },
];
