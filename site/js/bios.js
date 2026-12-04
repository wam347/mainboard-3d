// UEFI-BIOS-Setup (vereinfachte, generische Nachbildung) – Tastatur und Maus
// Begriffe auf Englisch wie im echten BIOS, Hilfetexte auf Deutsch.

export const CMOS_DEFAULTS = {
  xmp: false, memFreq: 'auto', fanMode: 'normal', fanWarn: true,
  vtx: false, ptt: true, csm: false, secureBoot: false,
  bootOrder: ['nvme1', 'nvme2', 'usb'], dateOk: true,
};
export const KIT_MT = 6000;          // RAM-Kit laut Rechnung: DDR5-6000 (XMP)
export const JEDEC_MT = 4800;        // Standard ohne XMP

/** Effektiver Speichertakt und ob das Speichertraining scheitert */
export function memInfo(c) {
  const mt = c.memFreq === 'auto' ? (c.xmp ? KIT_MT : JEDEC_MT) : +c.memFreq;
  const fail = mt > KIT_MT || (mt > 5600 && !c.xmp);
  return { mt, fail };
}
export const FAN_RPM = { silent: 780, normal: 1150, manual: 1400, full: 2450 };

const rpm = (p) => _ctx?.fanOk ? FAN_RPM[p.fanMode] + (_ctx.jit || 0) : 0;
let _ctx = null;
const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EN = [{ v: false, l: 'Disabled' }, { v: true, l: 'Enabled' }];

/** Menüstruktur – x = Kontext (Infos über das System), p = Einstellungen in Bearbeitung */
function tabs(x, p) {
  const mem = memInfo(p);
  return [
    { id: 'main', name: 'Main', items: [
      { h: 'Systeminformationen' },
      { label: 'Board', info: 'B760 DS3H GEN5', help: 'Modellbezeichnung des Mainboards. Wichtig, wenn man ein BIOS-Update oder Treiber herunterlädt – die Datei muss genau zu diesem Board passen.' },
      { label: 'BIOS Version', info: x.biosOld ? 'F2' : 'F9', help: 'Version der Firmware im SPI-Flash-Chip. Neue Versionen bringen Unterstützung für neue CPUs (Microcode), Fehlerbehebungen und Sicherheits-Updates.' },
      { label: 'BIOS Date', info: x.biosOld ? '11/08/2022' : '05/14/2025', help: 'Erstellungsdatum der BIOS-Version.' },
      { label: 'Processor', info: x.cpu || 'nicht erkannt', help: 'Der erkannte Prozessor. Steht hier ein falsches Modell, unterstützt das BIOS die CPU eventuell noch nicht.' },
      { label: 'Processor Speed', info: x.cpuMHz ? x.cpuMHz + ' MHz' : '–', help: 'Basistakt × Multiplikator, z. B. 100 MHz × 25 = 2500 MHz.' },
      { label: 'Memory', info: `${x.ramGB} GB (${mem.mt} MT/s)`, help: 'Erkannter Arbeitsspeicher und aktuelle Geschwindigkeit. MT/s = Millionen Übertragungen pro Sekunde. DDR5 ohne XMP läuft mit 4800 MT/s.' },
      { h: 'Datum und Uhrzeit' },
      { key: 'date', label: 'System Date', act: true, value: () => p.dateOk ? x.today : '01/01/2023', help: 'Datum der Echtzeituhr (RTC). Sie läuft auch bei ausgeschaltetem PC – Strom kommt von der CMOS-Batterie. Ist die Batterie leer, springt das Datum nach dem Ausstecken zurück.\n\nEnter: Datum auf heute setzen.', run: () => { p.dateOk = true; return 'Datum gesetzt.'; } },
      { label: 'System Time', info: p.dateOk ? x.time : '00:0' + Math.min(9, x.uptime) + ':' + String(x.secs).padStart(2, '0'), help: 'Uhrzeit der Echtzeituhr. Wird zusammen mit dem Datum gestellt.' },
      { label: 'System Language', info: 'English', help: 'Sprache der Menüs. Im echten BIOS umschaltbar – hier immer Englisch, weil die Begriffe in Handbüchern und Anleitungen so heißen.' },
    ] },
    { id: 'tweaker', name: 'Tweaker', items: [
      { h: 'Prozessor' },
      { label: 'CPU Base Clock (BCLK)', info: '100.00 MHz', help: 'Grundtakt, aus dem CPU-, Speicher- und PCIe-Takt abgeleitet werden. Nicht verändern!' },
      { label: 'CPU Clock Ratio', info: 'Auto', help: 'Multiplikator der CPU. Bei K-Modellen frei einstellbar (Übertakten). „Auto“ lässt den Turbo automatisch arbeiten.' },
      { h: 'Arbeitsspeicher' },
      { key: 'xmp', label: 'Extreme Memory Profile (X.M.P.)', opts: [{ v: false, l: 'Disabled' }, { v: true, l: `Profile1 (DDR5-${KIT_MT} 36-36-36-76 1.35V)`, s: `Profile1 (DDR5-${KIT_MT})` }],
        help: `XMP ist ein Profil im SPD-Chip des RAM-Moduls. Es enthält höheren Takt, Timings und Spannung, die der Hersteller getestet hat.\n\nOhne XMP läuft DDR5 nur mit dem Standardtakt ${JEDEC_MT} MT/s – auch wenn das Kit für ${KIT_MT} MT/s gekauft wurde.` },
      { key: 'memFreq', label: 'System Memory Multiplier', opts: [{ v: 'auto', l: 'Auto' }, ...['4800', '5200', '5600', '6000', '6400', '7200'].map(v => ({ v, l: 'DDR5-' + v }))],
        help: 'Speichertakt von Hand einstellen. „Auto“ nimmt den Standardtakt oder – mit XMP – den Wert aus dem Profil.\n\nZu hoher Takt = Speichertraining schlägt fehl → PC piept und startet nicht. Dann hilft nur noch Clear CMOS.' },
      { label: 'Memory Frequency', info: `${mem.mt} MT/s`, help: 'Ergebnis der Einstellungen oben.' },
    ] },
    { id: 'settings', name: 'Settings', items: [
      { h: 'Smart Fan / PC Health' },
      { label: 'CPU Temperature', info: x.temp + ' °C', help: 'Temperatur der CPU, gemessen vom Sensor im Prozessor. Im Leerlauf normal: 30–45 °C. Über 100 °C schaltet die CPU zum Schutz ab.' },
      { label: 'CPU_FAN Speed', info: rpm(p) ? rpm(p) + ' RPM' : 'N/A', help: 'Drehzahl des CPU-Lüfters in Umdrehungen pro Minute (RPM). „N/A“ heißt: Es wird keine Drehzahl gemessen – der Lüfter steht oder ist nicht angeschlossen.' },
      { key: 'fanMode', label: 'CPU_FAN Control Mode', opts: [{ v: 'silent', l: 'Silent' }, { v: 'normal', l: 'Normal' }, { v: 'manual', l: 'Manual' }, { v: 'full', l: 'Full Speed' }], curve: true,
        help: 'Lüfterkurve: Bei welcher Temperatur dreht der Lüfter wie schnell?\n\nSilent = leise, wärmer · Normal = ausgewogen · Full Speed = immer 100 % (sehr laut, nur für Tests).' },
      { key: 'fanWarn', label: 'CPU_FAN Fail Warning', opts: EN, help: 'Warnt beim Start, wenn am Anschluss CPU_FAN keine Drehzahl gemessen wird („CPU Fan Error“). Sollte immer eingeschaltet bleiben – sonst merkt man einen ausgefallenen Lüfter erst, wenn die CPU überhitzt.' },
      { h: 'Miscellaneous' },
      { key: 'vtx', label: 'Intel Virtualization Technology', opts: EN, help: 'VT-x: Hardware-Unterstützung für virtuelle Maschinen. Ohne VT-x starten Hyper-V, VirtualBox, VMware und WSL 2 keine 64-Bit-VMs.\n\nBei vielen Boards ab Werk ausgeschaltet.' },
      { label: 'VT-d', info: 'Enabled', help: 'Ermöglicht, Geräte (z. B. eine Netzwerkkarte) direkt an eine VM durchzureichen (Passthrough).' },
      { key: 'ptt', label: 'Intel Platform Trust Technology (PTT)', opts: EN, help: 'PTT ist ein TPM 2.0, das in die CPU/den Chipsatz eingebaut ist (Firmware-TPM). Es speichert Schlüssel sicher, z. B. für BitLocker.\n\nWindows 11 setzt TPM 2.0 voraus.' },
      { label: 'SATA Mode Selection', info: 'AHCI', help: 'Betriebsart des SATA-Controllers. AHCI ist der Standard für einzelne Laufwerke. Umstellen nach der Windows-Installation führt zu einem Bluescreen.' },
    ] },
    { id: 'boot', name: 'Boot', items: [
      { h: 'Bootreihenfolge' },
      ...x.devs.map((d, i) => ({ key: 'boot' + i, label: `Boot Option #${i + 1}`, bootIdx: i, opts: x.devs.map(dd => ({ v: dd.id, l: dd.name })),
        help: 'In dieser Reihenfolge sucht die Firmware nach einem Startlaufwerk. Das erste Laufwerk mit gültigem Bootloader wird gestartet.\n\nNach dem Einbau einer neuen SSD steht oft das falsche Laufwerk an erster Stelle.' })),
      ...(x.devs.length ? [] : [{ label: 'Boot Option #1', info: 'keine Laufwerke', help: 'Es wurde kein startfähiges Laufwerk gefunden.' }]),
      { h: 'Sicherheit und Kompatibilität' },
      { key: 'csm', label: 'CSM Support', opts: EN, lock: () => p.secureBoot ? 'CSM kann nur ohne Secure Boot eingeschaltet werden.' : null,
        help: 'Compatibility Support Module: Damit kann das UEFI auch alte Betriebssysteme im „Legacy“-Modus (MBR-Datenträger, BIOS-Boot) starten.\n\nModerne Systeme brauchen es nicht. Mit CSM ist kein Secure Boot möglich. Legacy-Laufwerke werden nur angezeigt, wenn CSM an ist.' },
      { key: 'secureBoot', label: 'Secure Boot', opts: EN, lock: () => p.csm ? 'Secure Boot geht nur im reinen UEFI-Modus. Erst CSM Support ausschalten.' : null,
        help: 'Secure Boot prüft beim Start die digitale Signatur des Bootloaders. Unsignierte Schadsoftware (Bootkits) kann so nicht starten.\n\nVoraussetzung: CSM Support = Disabled. Windows 11 verlangt einen Secure-Boot-fähigen PC.' },
      { label: 'Fast Boot', info: 'Disabled', help: 'Überspringt beim Start einige Tests. Spart Sekunden, macht aber den Zugang zum BIOS schwieriger.' },
    ] },
    { id: 'exit', name: 'Save & Exit', items: [
      { key: 'save', label: 'Save & Exit Setup', act: true, help: 'Änderungen im CMOS speichern und neu starten. (Taste F10)', run: () => 'save' },
      { key: 'discard', label: 'Exit Without Saving', act: true, help: 'Alle Änderungen verwerfen und neu starten. (Taste Esc)', run: () => 'discard' },
      { key: 'defaults', label: 'Load Optimized Defaults', act: true, help: 'Werkseinstellungen laden. Danach noch speichern (F10)!\n\nAchtung: Auch sinnvolle Einstellungen wie XMP oder VT-x gehen dabei wieder auf „Disabled“. (Taste F7)', run: () => 'defaults' },
      { h: 'Boot Override' },
      ...x.devs.map(d => ({ key: 'ovr-' + d.id, label: d.name, act: true, help: 'Startet einmalig von diesem Laufwerk – ohne die Bootreihenfolge zu ändern. Praktisch für USB-Sticks mit Installations- oder Diagnoseprogrammen.', run: () => 'override:' + d.id })),
    ] },
  ];
}

const NAMES = { xmp: 'X.M.P.', memFreq: 'System Memory Multiplier', fanMode: 'CPU_FAN Control Mode', fanWarn: 'CPU_FAN Fail Warning', vtx: 'Intel Virtualization Technology', ptt: 'Intel PTT', csm: 'CSM Support', secureBoot: 'Secure Boot', dateOk: 'System Date' };
const show = (k, v) => k === 'xmp' ? (v ? 'Profile1' : 'Disabled') : k === 'memFreq' ? (v === 'auto' ? 'Auto' : 'DDR5-' + v)
  : k === 'fanMode' ? { silent: 'Silent', normal: 'Normal', manual: 'Manual', full: 'Full Speed' }[v] : k === 'dateOk' ? (v ? 'gestellt' : '01/01/2023') : (v ? 'Enabled' : 'Disabled');

export function createBios({ onClose, onEvent }) {
  const root = document.createElement('div');
  root.id = 'biosui'; root.hidden = true;
  document.body.appendChild(root);
  let x = null, orig = null, p = null, tab = 0, row = 0, pop = null, dlg = null, clockT = null, t0 = 0;

  const order = () => { // aktuelle Bootreihenfolge der vorhandenen Geräte
    const ids = x.devs.map(d => d.id);
    return [...p.bootOrder.filter(i => ids.includes(i)), ...ids.filter(i => !p.bootOrder.includes(i))];
  };
  const items = () => tabs(x, p)[tab].items;
  const sel = (list = items()) => list.filter(it => !it.h);
  function value(it) {
    if (it.info !== undefined) return it.info;
    if (it.bootIdx !== undefined) { const id = order()[it.bootIdx]; return x.devs.find(d => d.id === id)?.name || '–'; }
    if (it.value) return it.value();
    if (it.opts) { const o = it.opts.find(o => o.v === p[it.key]); return o ? (o.s ?? o.l) : String(p[it.key]); }
    return '';
  }
  function setOpt(it, v) {
    if (it.lock && it.lock()) { flash(it.lock()); return; }
    if (it.bootIdx !== undefined) {
      const o = order(); const from = o.indexOf(v);
      [o[it.bootIdx], o[from]] = [o[from], o[it.bootIdx]];
      p.bootOrder = [...o, ...p.bootOrder.filter(i => !o.includes(i))];
    } else p[it.key] = v;
    render();
  }
  function cycle(it, dir) {
    if (!it.opts) return;
    const cur = it.bootIdx !== undefined ? order()[it.bootIdx] : p[it.key];
    const i = it.opts.findIndex(o => o.v === cur);
    setOpt(it, it.opts[(i + dir + it.opts.length) % it.opts.length].v);
  }
  function changes() {
    const out = [];
    for (const k of Object.keys(NAMES)) if (orig[k] !== p[k]) out.push([NAMES[k], show(k, orig[k]), show(k, p[k])]);
    const ids = x.devs.map(d => d.id);
    const a = orig.bootOrder.filter(i => ids.includes(i)), b = order();
    if (a.join() !== b.join()) out.push(['Boot Option #1', x.devs.find(d => d.id === (a[0] || ids[0]))?.name || '–', x.devs.find(d => d.id === b[0])?.name || '–']);
    return out;
  }
  let flashT;
  function flash(msg) { const f = root.querySelector('.b-flash'); if (!f) return; f.textContent = msg; f.classList.add('on'); clearTimeout(flashT); flashT = setTimeout(() => f.classList.remove('on'), 2600); }

  function curveSVG(mode) {
    const pts = { silent: [[30, 20], [50, 25], [70, 45], [85, 100]], normal: [[30, 30], [50, 40], [70, 70], [85, 100]], manual: [[30, 40], [50, 55], [70, 80], [85, 100]], full: [[30, 100], [50, 100], [70, 100], [85, 100]] }[mode];
    const X = t => 20 + (t - 20) / 80 * 220, Y = pc => 110 - pc;
    const d = 'M' + pts.map(([t, pc]) => `${X(t).toFixed(0)},${Y(pc)}`).join(' L');
    return `<svg viewBox="0 0 260 130" class="b-curve"><path d="M20,10 V110 H245" class="ax"/><text x="2" y="14">100%</text><text x="8" y="112">0</text><text x="20" y="126">20 °C</text><text x="214" y="126">100 °C</text>
      <line x1="${X(x.temp)}" y1="10" x2="${X(x.temp)}" y2="110" class="now"/><path d="${d}" class="cv"/>${pts.map(([t, pc]) => `<circle cx="${X(t)}" cy="${Y(pc)}" r="3.5"/>`).join('')}</svg>`;
  }

  function render() {
    const T = tabs(x, p), list = T[tab].items, s = sel(list);
    row = Math.max(0, Math.min(row, s.length - 1));
    const cur = s[row];
    const mem = memInfo(p);
    root.innerHTML = `
    <div class="b-frame">
      <header class="b-top">
        <div class="b-brand"><b>UEFI</b> Setup Utility <small>B760 DS3H GEN5</small></div>
        <div class="b-stats">
          <span><small>CPU</small><b>${esc(x.cpuMHz ? (x.cpuMHz / 1000).toFixed(2) + ' GHz' : '–')}</b></span>
          <span><small>Memory</small><b>${mem.mt} MT/s</b></span>
          <span><small>CPU Temp</small><b>${x.temp} °C</b></span>
          <span class="${rpm(p) ? '' : 'bad'}"><small>CPU_FAN</small><b>${rpm(p) ? rpm(p) + ' RPM' : 'N/A'}</b></span>
          <span class="b-clock"><small>${p.dateOk ? esc(x.today) : '01/01/2023'}</small><b id="b-time"></b></span>
        </div>
      </header>
      <nav class="b-tabs">${T.map((t, i) => `<button data-t="${i}" class="${i === tab ? 'on' : ''}">${esc(t.name)}</button>`).join('')}</nav>
      <div class="b-body">
        <div class="b-list">${list.map(it => {
          if (it.h) return `<div class="b-h">${esc(it.h)}</div>`;
          const i = s.indexOf(it), lk = it.lock && it.lock();
          const ch = it.key && orig[it.key] !== undefined && orig[it.key] !== p[it.key];
          return `<div class="b-row ${i === row ? 'on' : ''} ${it.info !== undefined ? 'ro' : ''} ${lk ? 'lk' : ''} ${it.act ? 'act' : ''}" data-r="${i}">
            <span class="b-l">${it.act && !it.value ? '▸ ' : ''}${esc(it.label)}</span><span class="b-v ${ch ? 'ch' : ''}" ${it.label === 'System Time' ? 'data-systime' : ''}>${esc(value(it))}</span></div>`;
        }).join('')}</div>
        <aside class="b-help">
          <h4>${esc(cur?.label || '')}</h4>
          ${(cur?.help || '').split('\n\n').map(t => `<p>${esc(t)}</p>`).join('')}
          ${cur?.lock && cur.lock() ? `<p class="b-lock">🔒 ${esc(cur.lock())}</p>` : ''}
          ${cur?.curve ? curveSVG(p.fanMode) : ''}
          ${cur?.opts && !(cur.lock && cur.lock()) ? '<p class="b-keyhint">Enter: Auswahl öffnen · + / − : Wert ändern</p>' : ''}
        </aside>
      </div>
      <footer class="b-keys">
        <button data-k="ArrowLeft">←→ Menü</button><button data-k="ArrowUp">↑↓ Eintrag</button><button data-k="Enter">Enter Auswählen</button>
        <button data-k="+">+/− Wert</button><button data-k="F7">F7 Werkseinstellungen</button><button data-k="F10">F10 Speichern &amp; Beenden</button><button data-k="Escape">Esc Beenden</button>
      </footer>
      <div class="b-flash"></div>
      ${pop ? `<div class="b-pop"><div class="b-box"><h5>${esc(pop.it.label)}</h5>${pop.it.opts.map((o, i) => `<div class="b-opt ${i === pop.i ? 'on' : ''}" data-o="${i}">${esc(o.l)}</div>`).join('')}</div></div>` : ''}
      ${dlg ? `<div class="b-pop"><div class="b-box b-dlg"><h5>${esc(dlg.title)}</h5>${dlg.body}<div class="b-yn"><button data-y="1" class="${dlg.yes ? 'on' : ''}">Yes</button><button data-y="0" class="${dlg.yes ? '' : 'on'}">No</button></div></div></div>` : ''}
    </div>`;
    tick();
    root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = +b.dataset.t; row = 0; pop = null; render(); });
    root.querySelectorAll('[data-r]').forEach(r => { r.onclick = () => { if (row === +r.dataset.r) enter(); else { row = +r.dataset.r; render(); } }; });
    root.querySelectorAll('[data-o]').forEach(o => o.onclick = () => { setOpt(pop.it, pop.it.opts[+o.dataset.o].v); pop = null; render(); });
    root.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { const d = dlg; dlg = null; render(); if (b.dataset.y === '1') d.ok(); });
    root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => key({ key: b.dataset.k, preventDefault() { } }));
    root.querySelector('.b-row.on')?.scrollIntoView({ block: 'nearest' });
  }
  function tick() {
    const el = root.querySelector('#b-time'); if (!el) return;
    const secs = Math.floor((Date.now() - t0) / 1000);
    x.secs = secs % 60; x.jit = Math.round(Math.random() * 30 - 15); x.uptime = Math.floor(secs / 60);
    el.textContent = p.dateOk ? new Date().toLocaleTimeString('de-DE') : `00:0${Math.min(9, x.uptime)}:${String(x.secs).padStart(2, '0')}`;
    x.time = new Date().toLocaleTimeString('en-GB');
    const tc = root.querySelector('[data-systime]'); if (tc) tc.textContent = p.dateOk ? x.time : `00:0${Math.min(9, x.uptime)}:${String(x.secs).padStart(2, '0')}`;
  }
  function enter() {
    const it = sel()[row]; if (!it) return;
    if (it.lock && it.lock()) return flash(it.lock());
    if (it.opts) { const cur = it.bootIdx !== undefined ? order()[it.bootIdx] : p[it.key]; pop = { it, i: Math.max(0, it.opts.findIndex(o => o.v === cur)) }; render(); return; }
    if (it.act) {
      const r = it.run();
      if (r === 'save') askSave();
      else if (r === 'discard') askDiscard();
      else if (r === 'defaults') askDefaults();
      else if (r?.startsWith('override:')) { const id = r.slice(9); dlg = { title: 'Boot Override', body: `<p>Jetzt einmalig von <b>${esc(x.devs.find(d => d.id === id)?.name)}</b> starten?</p>${changes().length ? '<p class="b-small">Nicht gespeicherte Änderungen werden dabei übernommen.</p>' : ''}`, yes: true, ok: () => finish('save', id) }; render(); }
      else { flash(r); render(); }
    }
  }
  function askSave() {
    const ch = changes();
    dlg = { title: 'Save & Exit Setup', yes: true, ok: () => finish('save'),
      body: ch.length ? `<p>Folgende Änderungen werden gespeichert:</p><table class="b-ch">${ch.map(([n, a, b]) => `<tr><td>${esc(n)}</td><td>${esc(a)}</td><td>→</td><td><b>${esc(b)}</b></td></tr>`).join('')}</table>` : '<p>Keine Änderungen. Trotzdem speichern und neu starten?</p>' };
    render();
  }
  function askDiscard() { dlg = { title: 'Exit Without Saving', yes: !changes().length, ok: () => finish('discard'), body: changes().length ? `<p>${changes().length} Änderung(en) gehen verloren. Ohne Speichern beenden?</p>` : '<p>Setup verlassen und neu starten?</p>' }; render(); }
  function askDefaults() { dlg = { title: 'Load Optimized Defaults', yes: true, ok: () => { const keep = p.dateOk; Object.assign(p, structuredClone(CMOS_DEFAULTS)); p.dateOk = keep; flash('Werkseinstellungen geladen – zum Übernehmen noch speichern (F10).'); onEvent?.('Werkseinstellungen geladen'); render(); }, body: '<p>Werkseinstellungen laden?</p>' }; render(); }
  function finish(mode, override = null) {
    const ch = changes();
    const res = mode === 'save' ? { ...p, bootOrder: [...order(), ...p.bootOrder.filter(i => !order().includes(i))] } : null;
    close();
    onClose?.({ saved: res, changes: mode === 'save' ? ch : [], override });
  }
  function key(e) {
    const k = e.key;
    if (dlg) {
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Tab') { dlg.yes = !dlg.yes; render(); }
      else if (k === 'Enter') { const d = dlg; dlg = null; render(); if (d.yes) d.ok(); }
      else if (k === 'Escape') { dlg = null; render(); }
      else if (k === 'y' || k === 'j') { const d = dlg; dlg = null; d.ok(); }
      else if (k === 'n') { dlg = null; render(); }
      e.preventDefault(); return;
    }
    if (pop) {
      if (k === 'ArrowUp') pop.i = (pop.i - 1 + pop.it.opts.length) % pop.it.opts.length;
      else if (k === 'ArrowDown') pop.i = (pop.i + 1) % pop.it.opts.length;
      else if (k === 'Enter') { const it = pop.it, v = it.opts[pop.i].v; pop = null; setOpt(it, v); e.preventDefault(); return; }
      else if (k === 'Escape') pop = null;
      render(); e.preventDefault(); return;
    }
    const n = tabs(x, p).length;
    if (k === 'ArrowLeft') { tab = (tab - 1 + n) % n; row = 0; }
    else if (k === 'ArrowRight') { tab = (tab + 1) % n; row = 0; }
    else if (k === 'ArrowUp') row = Math.max(0, row - 1);
    else if (k === 'ArrowDown') row = Math.min(sel().length - 1, row + 1);
    else if (k === 'Enter') { e.preventDefault(); return enter(); }
    else if (k === '+' || k === 'PageUp') { const it = sel()[row]; if (it?.opts) { e.preventDefault(); return cycle(it, 1); } }
    else if (k === '-' || k === 'PageDown') { const it = sel()[row]; if (it?.opts) { e.preventDefault(); return cycle(it, -1); } }
    else if (k === 'F10') { e.preventDefault(); return askSave(); }
    else if (k === 'F7') { e.preventDefault(); return askDefaults(); }
    else if (k === 'Escape') { e.preventDefault(); return askDiscard(); }
    else return;
    e.preventDefault(); render();
  }
  const onKey = (e) => { if (root.hidden) return; e.stopImmediatePropagation(); key(e); };
  addEventListener('keydown', onKey, true);

  function open(ctx, cmos) {
    x = ctx; _ctx = ctx; orig = structuredClone(cmos); p = structuredClone(cmos);
    tab = 0; row = 0; pop = null; dlg = null; t0 = Date.now(); x.secs = 0; x.uptime = 0;
    root.hidden = false; render();
    clearInterval(clockT); clockT = setInterval(tick, 1000);
  }
  function close() { root.hidden = true; clearInterval(clockT); }
  return { open, close, isOpen: () => !root.hidden };
}
