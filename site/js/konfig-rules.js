// PC-Konfigurator: Prüfregeln (werden im Browser UND auf dem Server benutzt)

export const SLOTS = ['cpu', 'board', 'ram', 'ssd', 'ssd2', 'gpu', 'cooler', 'psu', 'case'];
const REQUIRED = ['cpu', 'board', 'ram', 'ssd', 'cooler', 'psu', 'case'];
const NAMES = { cpu: 'Prozessor', board: 'Mainboard', ram: 'Arbeitsspeicher', ssd: 'SSD', cooler: 'CPU-Kühler', psu: 'Netzteil', case: 'Gehäuse' };
const fmtEUR = (n) => n.toLocaleString('de-DE') + ' €';

export function partMap(cat) { return Object.fromEntries((cat.parts || []).map(p => [p.id, p])); }

/** Kurzbeschreibung eines Teils (für Listen) */
export function specLine(p) {
  switch (p.cat) {
    case 'cpu': return `${p.socket} · ${p.cores} Kerne / ${p.threads} Threads · bis ${String(p.ghz).replace('.', ',')} GHz · ${p.tdp} W (max. ${p.maxW} W) · ${p.igpu ? 'mit iGPU' : 'ohne Grafik'}${p.boxed ? ' · Kühler dabei' : ''}`;
    case 'board': return `${p.socket} · ${p.chipset} · ${p.form} · ${p.mem} · ${p.ramSlots} RAM-Slots · ${p.m2}× M.2 · ${p.outputs} Bildausgänge${p.wifi ? ' · WLAN' : ''}`;
    case 'ram': return `${p.type} · ${p.modules} Modul${p.modules > 1 ? 'e' : ''} · ${p.mt} MT/s`;
    case 'ssd': return `${p.type} · ${p.gb >= 1000 ? p.gb / 1000 + ' TB' : p.gb + ' GB'} · lesen ${p.read.toLocaleString('de-DE')} MB/s`;
    case 'gpu': return `${p.vram} GB VRAM · ${p.tdp} W · ${p.len} mm lang · ${p.outputs} Ausgänge${p.pro ? ' · zertifizierte Profi-Treiber' : ''}`;
    case 'cooler': return `bis ${p.maxW} W · ${p.height} mm hoch · ${p.noise} dB(A) · ${p.sockets.join('/')}${p.aio ? ` · Radiator ${p.aio} mm` : ''}`;
    case 'psu': return `${p.watt} W · 80+ ${p.eff}`;
    case 'case': return `für ${p.forms.join(', ')} · Grafikkarte bis ${p.gpuLen} mm · Kühler bis ${p.coolerH} mm${p.quiet ? ' · gedämmt' : ''}`;
  }
  return '';
}

export function reqLabel(r) {
  return { minRam: `mind. ${r.v} GB Arbeitsspeicher`, minStorage: `mind. ${r.v >= 1000 ? r.v / 1000 + ' TB' : r.v + ' GB'} Speicherplatz`, minDrives: `mind. ${r.v} getrennte Laufwerke`,
    gpu: 'eigene Grafikkarte', minVram: `mind. ${r.v} GB Grafikspeicher`, minThreads: `mind. ${r.v} Threads`, outputs: `mind. ${r.v} Monitore anschließbar`,
    quiet: 'leise (Kühler ≤ 25 dB(A), gedämmtes Gehäuse)', wifi: 'WLAN', form: `Gehäuse ${r.v}` }[r.t] || r.t;
}

/**
 * Prüft eine Konfiguration.
 * sel = { cpu, board, ram, ssd, ssd2, gpu, cooler, psu, case } (IDs, leer = nicht gewählt)
 * Ergebnis: { total, load, rec, issues: [{ lvl: 'err'|'warn'|'info', text }], reqs: [{ label, ok, detail }], complete, ok, budgetOk }
 */
export function evaluate(cat, sel, order) {
  const P = partMap(cat);
  const g = (k) => (sel[k] && P[sel[k]]) || null;
  const cpu = g('cpu'), mb = g('board'), ram = g('ram'), ssd = g('ssd'), ssd2 = g('ssd2'), gpu = g('gpu'), cool = g('cooler'), psu = g('psu'), cs = g('case');
  const issues = [];
  const E = (text) => issues.push({ lvl: 'err', text }), W = (text) => issues.push({ lvl: 'warn', text }), I = (text) => issues.push({ lvl: 'info', text });
  const parts = SLOTS.map(g).filter(Boolean);
  const total = parts.reduce((a, p) => a + (+p.price || 0), 0);
  const missing = REQUIRED.filter(k => !g(k));
  if (missing.length) I('Noch nicht gewählt: ' + missing.map(k => NAMES[k]).join(', ') + '.');

  // Sockel & Speicher
  if (cpu && mb && cpu.socket !== mb.socket) E(`Sockel passt nicht: Die CPU braucht ${cpu.socket}, das Mainboard hat ${mb.socket}.`);
  if (ram && mb && ram.type !== mb.mem) E(`Speichertyp passt nicht: Das Mainboard nimmt nur ${mb.mem}, gewählt ist ${ram.type}. Die Kerben sind an anderer Stelle – das Modul passt mechanisch nicht.`);
  if (ram && cpu && !cpu.mem.includes(ram.type)) E(`Die CPU unterstützt kein ${ram.type}.`);
  if (ram && mb && ram.modules > mb.ramSlots) E(`Zu viele Module: ${ram.modules} Module, aber nur ${mb.ramSlots} Steckplätze.`);
  if (ram && mb && ram.gb > mb.maxRam) E(`Das Mainboard kann höchstens ${mb.maxRam} GB verwalten.`);
  if (ram && ram.modules === 1) W('Nur ein RAM-Modul: Der Speicher läuft im Single-Channel-Modus – nur halbe Bandbreite. Besser 2 Module.');
  if (ram && ram.modules === 4) I('4 Module belegen alle Steckplätze: Aufrüsten geht dann nur durch Austausch. Bei 4 DDR5-Modulen sinkt oft der mögliche Takt.');
  if (ram && ram.mt > 4800 && ram.type === 'DDR5') I(`Hinweis: Der RAM läuft erst mit ${ram.mt} MT/s, wenn im BIOS das XMP/EXPO-Profil aktiviert wird.`);

  // Laufwerke
  const drives = [ssd, ssd2].filter(Boolean);
  const nvme = drives.filter(d => d.type === 'NVMe').length;
  if (mb && nvme > mb.m2) E(`Zu viele NVMe-SSDs: Das Mainboard hat nur ${mb.m2} M.2-Steckplatz${mb.m2 > 1 ? 'e' : ''}.`);
  if (ssd && ssd.type === 'SATA') W('Das Systemlaufwerk ist eine SATA-SSD (ca. 0,55 GB/s). Eine NVMe-SSD ist rund 10-mal schneller und kaum teurer.');

  // Grafik
  let outputs = 0;
  if (gpu) outputs = gpu.outputs;
  else if (cpu && cpu.igpu && mb) outputs = mb.outputs;
  if (cpu && !gpu && !cpu.igpu) E(`Kein Bild: Die ${cpu.name} hat keine integrierte Grafik („F“-Modell) – es wird eine Grafikkarte gebraucht.`);
  if (gpu && cs && gpu.len > cs.gpuLen) E(`Die Grafikkarte ist ${gpu.len} mm lang, ins Gehäuse passen nur ${cs.gpuLen} mm.`);
  if (gpu && cpu && gpu.perf >= 100 && cpu.perf < 55) W('Die CPU ist für diese starke Grafikkarte zu schwach – sie bremst die Grafikkarte aus (Flaschenhals).');

  // Kühler
  if (cool && cpu) {
    if (cool.boxedOnly && !cpu.boxed) E(`Die ${cpu.name} wird ohne Kühler verkauft („tray“/K-Modell). Ein eigener Kühler ist nötig.`);
    if (!cool.sockets.includes(cpu.socket)) E(`Der Kühler hat keine Halterung für ${cpu.socket}.`);
    if (cool.maxW < cpu.tdp) E(`Der Kühler schafft nur ${cool.maxW} W, die CPU erzeugt schon im Normalbetrieb ${cpu.tdp} W.`);
    else if (cool.maxW < cpu.maxW * 0.8) W(`Der Kühler schafft ${cool.maxW} W, die CPU kann bis zu ${cpu.maxW} W erzeugen – unter Volllast wird sie heiß und drosselt den Takt.`);
  }
  if (cool && cs && cool.height > cs.coolerH) E(`Der Kühler ist ${cool.height} mm hoch, ins Gehäuse passen nur ${cs.coolerH} mm.`);
  if (cool && cs && cool.aio && cool.aio > (cs.rad || 0)) E(`Der Radiator (${cool.aio} mm) passt nicht ins Gehäuse (max. ${cs.rad} mm).`);

  // Gehäuse
  if (mb && cs && !cs.forms.includes(mb.form)) E(`Das Mainboard (${mb.form}) passt nicht ins Gehäuse (nur ${cs.forms.join(', ')}).`);

  // Netzteil
  const load = Math.round((cpu ? cpu.maxW : 0) + (gpu ? gpu.tdp : 0) + 45 + drives.length * 7 + (ram ? ram.modules * 5 : 0));
  const rec = Math.ceil(load * 1.3 / 50) * 50;
  if (psu && cpu) {
    if (psu.watt < load) E(`Das Netzteil ist zu schwach: geschätzte Höchstlast ${load} W, das Netzteil liefert ${psu.watt} W. Der PC würde unter Last abschalten.`);
    else if (psu.watt < rec) W(`Wenig Reserve: Höchstlast ca. ${load} W, empfohlen sind ca. ${rec} W (30 % Reserve).`);
    else if (psu.watt > rec * 2 && psu.watt >= 750) I(`Das Netzteil ist stark überdimensioniert (${psu.watt} W bei ca. ${load} W Höchstlast). Im Leerlauf arbeitet es dann mit schlechtem Wirkungsgrad.`);
  }

  // Auftrag
  const reqs = [];
  const storage = drives.reduce((a, d) => a + d.gb, 0);
  if (order) {
    for (const r of order.reqs || []) {
      let ok = false, detail = '';
      switch (r.t) {
        case 'minRam': ok = !!ram && ram.gb >= r.v; detail = ram ? ram.gb + ' GB' : '–'; break;
        case 'minStorage': ok = storage >= r.v; detail = storage ? (storage >= 1000 ? (storage / 1000).toLocaleString('de-DE') + ' TB' : storage + ' GB') : '–'; break;
        case 'minDrives': ok = drives.length >= r.v; detail = drives.length + ' Laufwerk(e)'; break;
        case 'gpu': ok = !!gpu; detail = gpu ? 'vorhanden' : 'keine'; break;
        case 'minVram': ok = !!gpu && gpu.vram >= r.v; detail = gpu ? gpu.vram + ' GB' : '–'; break;
        case 'minThreads': ok = !!cpu && cpu.threads >= r.v; detail = cpu ? cpu.threads + ' Threads' : '–'; break;
        case 'outputs': ok = outputs >= r.v; detail = outputs + ' Ausgänge'; break;
        case 'quiet': ok = !!cool && cool.noise <= 25 && !!cs?.quiet; detail = cool ? `Kühler ${cool.noise} dB(A)${cs ? cs.quiet ? ', gedämmt' : ', nicht gedämmt' : ''}` : '–'; break;
        case 'wifi': ok = !!mb?.wifi; detail = mb ? (mb.wifi ? 'Board mit WLAN' : 'Board ohne WLAN') : '–'; break;
        case 'form': ok = !!cs && cs.forms.length === 1 && cs.forms[0] === r.v; detail = cs ? cs.forms.join('/') : '–'; break;
      }
      reqs.push({ label: reqLabel(r), ok, detail });
    }
  }
  const budgetOk = !order || total <= order.budget;
  if (order && !budgetOk) E(`Budget überschritten: ${fmtEUR(total)} statt höchstens ${fmtEUR(order.budget)}.`);
  const complete = !missing.length;
  const ok = complete && !issues.some(i => i.lvl === 'err');
  return { total, load, rec, outputs, storage, issues, reqs, complete, ok, budgetOk, reqsOk: reqs.every(r => r.ok) };
}

/** Kennzahlen für die Entscheidungsmatrix */
export function keyFigures(cat, sel) {
  const P = partMap(cat); const g = (k) => (sel[k] && P[sel[k]]) || null;
  const cpu = g('cpu'), gpu = g('gpu'), ram = g('ram'), cool = g('cooler'), mb = g('board');
  const ev = evaluate(cat, sel, null);
  return { price: ev.total, cpuPerf: cpu?.perf || 0, gpuPerf: gpu?.perf || 0, ram: ram?.gb || 0, storage: ev.storage, load: ev.load, noise: cool?.noise || 0,
    upgrade: mb ? (mb.ramSlots - (ram?.modules || 0)) + (mb.m2 - [g('ssd'), g('ssd2')].filter(d => d?.type === 'NVMe').length) : 0 };
}

/** Automatische Vorbewertung einer Abgabe (Lehrkraft kann überschreiben) */
export function autoScore(ev) {
  let pts = 0; const max = 10;
  if (ev.complete) pts += 2;
  if (!ev.issues.some(i => i.lvl === 'err')) pts += 3;
  if (ev.budgetOk) pts += 2;
  if (ev.reqs.length) pts += Math.round(3 * ev.reqs.filter(r => r.ok).length / ev.reqs.length);
  else pts += 3;
  return { pts, max };
}
