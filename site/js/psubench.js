// Netzteil-Werkbank (2.4.6): Multimeter an jedem Pin, Büroklammer-Trick, Netzteiltester,
// Fehlersuche an Prüflingen und Effizienz-Rechner (80 PLUS).
import { taskEvent } from './tasks.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const de = (v, d = 2) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

// Leitungsfarben nach ATX-Norm
const WIRE = { '3v3': '#f97316', '5v': '#ef4444', '12v': '#facc15', '-12v': '#3b82f6', '5vsb': '#a855f7', gnd: '#111827', pson: '#22c55e', pg: '#9ca3af', nc: '#e5e7eb' };
const RAIL = { '3v3': '+3,3 V', '5v': '+5 V', '12v': '+12 V', '-12v': '−12 V', '5vsb': '+5 V Standby (5VSB)', gnd: 'Masse (COM/GND)', pson: 'PS_ON# (Einschaltsignal)', pg: 'PWR_OK (Power Good)', nc: 'nicht belegt (früher −5 V)' };
const NOM = { '3v3': 3.3, '5v': 5, '12v': 12, '-12v': -12, '5vsb': 5 };
const TOL = { '3v3': 0.05, '5v': 0.05, '12v': 0.05, '-12v': 0.10, '5vsb': 0.05 };
// 24-Pin: obere Reihe 13–24 (Rastnase), untere Reihe 1–12
const ATX24 = { 1: '3v3', 2: '3v3', 3: 'gnd', 4: '5v', 5: 'gnd', 6: '5v', 7: 'gnd', 8: 'pg', 9: '5vsb', 10: '12v', 11: '12v', 12: '3v3', 13: '3v3', 14: '-12v', 15: 'gnd', 16: 'pson', 17: 'gnd', 18: 'gnd', 19: 'gnd', 20: 'nc', 21: '5v', 22: '5v', 23: '5v', 24: 'gnd' };
const CONNS = [
  { id: 'atx', name: '24-Pin ATX (Mainboard)', rows: [[13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]], rail: n => ATX24[n] },
  { id: 'eps', name: '8-Pin EPS (CPU)', rows: [[5, 6, 7, 8], [1, 2, 3, 4]], rail: n => n <= 4 ? 'gnd' : '12v' },
  { id: 'pcie', name: '8-Pin PCIe (Grafikkarte)', rows: [[1, 2, 3, 4], [5, 6, 7, 8]], rail: n => n <= 3 ? '12v' : 'gnd' },
  { id: 'sata', name: 'SATA-Strom (Laufwerke)', rows: [[1, 2, 3, 4, 5]], rail: n => ['3v3', 'gnd', '5v', 'gnd', '12v'][n - 1] },
];
// Prüflinge mit verstecktem Fehler
const FAULTS = {
  ok: { label: 'in Ordnung' },
  '12low': { label: '+12 V zu niedrig' },
  '5vsb': { label: '+5 V Standby fehlt' },
  pg: { label: 'Power Good (PWR_OK) fehlt' },
  '33high': { label: '+3,3 V zu hoch' },
};
// 80 PLUS (230 V EU intern): Wirkungsgrad bei 10 / 20 / 50 / 100 % Last
const PLUS = [
  { id: 'none', name: 'ohne Zertifikat', c: [0.70, 0.75, 0.78, 0.74], col: '#64748b' },
  { id: 'white', name: '80 PLUS (Standard)', c: [0.78, 0.82, 0.85, 0.82], col: '#e5e7eb' },
  { id: 'bronze', name: 'Bronze', c: [0.81, 0.85, 0.88, 0.85], col: '#d97706' },
  { id: 'silver', name: 'Silver', c: [0.84, 0.87, 0.90, 0.87], col: '#cbd5e1' },
  { id: 'gold', name: 'Gold', c: [0.86, 0.90, 0.92, 0.89], col: '#facc15' },
  { id: 'platinum', name: 'Platinum', c: [0.88, 0.92, 0.94, 0.90], col: '#a5f3fc' },
  { id: 'titanium', name: 'Titanium', c: [0.90, 0.94, 0.96, 0.94], col: '#c4b5fd' },
];
const effAt = (cls, load) => { const xs = [0.1, 0.2, 0.5, 1], ys = cls.c; if (load <= xs[0]) return ys[0] * Math.max(0.6, load / xs[0]) ** 0.15; for (let i = 0; i < 3; i++) if (load <= xs[i + 1]) return ys[i] + (ys[i + 1] - ys[i]) * (load - xs[i]) / (xs[i + 1] - xs[i]); return ys[3] - (load - 1) * 0.1; };

export function createPsuBench({ toast, getLoad }) {
  const st = { tab: 'meter', sw: false, clip: false, mode: 'dc', black: null, red: null, next: 'black', dut: 'ok', dutLabel: 'Netzteil der Werkstatt (in Ordnung)', tester: { atx: false, eps: false, pcie: false }, eff: { watt: 650, load: 210, cls: 'gold', hours: 6, days: 200, price: 0.35 }, diag: '' };
  const jitter = {}; const jit = (k) => (jitter[k] ??= (Math.random() - 0.5) * 0.01);

  function volt(conn, pin) {
    const rail = CONNS.find(c => c.id === conn).rail(pin);
    const f = st.dut;
    if (!st.sw) return 0;
    const sb = f === '5vsb' ? 0 : 5.03 + jit('sb');
    if (rail === '5vsb') return sb;
    const on = st.clip && f !== '5vsb';
    if (rail === 'pson') return on ? 0 : (f === '5vsb' ? 0 : 3.3 + jit('ps'));
    if (rail === 'pg') return on && f !== 'pg' ? 4.98 + jit('pg') : 0;
    if (rail === 'gnd' || rail === 'nc' || !on) return 0;
    let v = NOM[rail] * (1 + jit(rail + conn));
    if (rail === '12v' && f === '12low') v = 10.92 + jit('12l');
    if (rail === '3v3' && f === '33high') v = 3.58 + jit('33h');
    return v;
  }
  function reading() {
    if (st.mode === 'off') return { t: '', s: '' };
    if (!st.black || !st.red) return { t: st.mode === 'ohm' ? 'O.L' : '0.00', s: 'Messspitzen anlegen' };
    const vr = volt(...st.red), vb = volt(...st.black);
    const rr = CONNS.find(c => c.id === st.red[0]).rail(st.red[1]), rb = CONNS.find(c => c.id === st.black[0]).rail(st.black[1]);
    if (st.mode === 'ohm') {
      if (st.sw) return { t: '-!-', s: 'Achtung: Widerstand nie an einem eingeschalteten Netzteil messen!', bad: true };
      return rr === 'gnd' && rb === 'gnd' ? { t: '0.2', s: 'Ω – beide Pins sind Masse (verbunden)' } : { t: 'O.L', s: 'Ω – kein Durchgang (offen)' };
    }
    if (st.mode === 'ac') return { t: '0.00', s: 'V~ – Wechselspannung: Am Netzteil-Ausgang liegt Gleichspannung an, daher 0.' };
    const v = vr - vb;
    let note = '';
    if (rb !== 'gnd') note = 'Hinweis: Die schwarze Messspitze gehört auf Masse (schwarzes Kabel).';
    else if (NOM[rr] && Math.abs(v) > 0.3) { const dev = (v - NOM[rr]) / NOM[rr]; note = Math.abs(dev) <= TOL[rr] ? `in Toleranz (±${TOL[rr] * 100} %)` : `außerhalb der Toleranz (Soll ${de(NOM[rr], NOM[rr] % 1 ? 1 : 0)} V ±${TOL[rr] * 100} %)`; }
    if (rb === 'gnd' && rr === '12v' && st.red[0] === 'atx' && Math.abs(v) > 6) taskEvent('bench', { act: '12v' });
    return { t: de(v), s: 'V⎓ ' + note, bad: note.startsWith('außerhalb') };
  }

  // ---------- Darstellung
  const m = document.createElement('section'); m.id = 'psubench'; m.className = 'modal'; m.hidden = true;
  m.innerHTML = `<div class="modal-box wide glass pb-box"><div class="modal-head"><h2>🔌 Netzteil-Werkbank</h2><button class="close-btn" id="pb-close" title="Schließen">✕</button></div>
    <nav class="pb-tabs"><button data-t="meter">🔍 Multimeter</button><button data-t="tester">📟 Netzteiltester</button><button data-t="diag">🛠 Fehlersuche</button><button data-t="eff">⚡ Effizienz (80 PLUS)</button></nav>
    <div id="pb-body"></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) close(); });
  $('#pb-close', m).onclick = close;
  m.querySelectorAll('.pb-tabs button').forEach(b => b.onclick = () => { st.tab = b.dataset.t; render(); });

  function pinsSVG(conn, opts = {}) {
    const c = CONNS.find(x => x.id === conn), P = 34, cols = Math.max(...c.rows.map(r => r.length));
    const w = cols * P + 16, h = c.rows.length * P + 16;
    let s = `<svg class="pb-conn" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="#e5e7eb" stroke="#9ca3af"/>`;
    if (conn === 'atx' || conn === 'eps' || conn === 'pcie') s += `<rect x="${w / 2 - 18}" y="-2" width="36" height="8" rx="3" fill="#cbd5e1"/>`;
    c.rows.forEach((row, ri) => row.forEach((n, ci) => {
      const x = 8 + ci * P + P / 2, y = 8 + ri * P + P / 2, rail = c.rail(n);
      const isB = st.black?.[0] === conn && st.black[1] === n, isR = st.red?.[0] === conn && st.red[1] === n;
      s += `<g class="pb-pin" data-c="${conn}" data-n="${n}"><title>Pin ${n}: ${RAIL[rail]}</title>
        <rect x="${x - 14}" y="${y - 14}" width="28" height="28" rx="${conn === 'sata' ? 4 : 7}" fill="#1f2937"/>
        <circle cx="${x}" cy="${y}" r="10" fill="${WIRE[rail]}" stroke="${rail === 'gnd' ? '#6b7280' : '#00000055'}" stroke-width="2"/>
        ${opts.num !== false ? `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" font-weight="700" fill="${['gnd', '-12v', '5vsb'].includes(rail) ? '#fff' : '#111'}">${n}</text>` : ''}
        ${isB ? `<circle cx="${x}" cy="${y}" r="15" fill="none" stroke="#111" stroke-width="4"/><circle cx="${x}" cy="${y}" r="15" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 3"/>` : ''}
        ${isR ? `<circle cx="${x}" cy="${y}" r="15" fill="none" stroke="#ef4444" stroke-width="4"/>` : ''}</g>`;
    }));
    return s + '</svg>';
  }
  const legend = () => `<div class="pb-legend">${Object.entries(RAIL).map(([k, t]) => `<span><i style="background:${WIRE[k]}"></i>${t}</span>`).join('')}</div>`;

  // Schritt-für-Schritt-Anzeige über dem Multimeter
  function guideHTML() {
    const railOf = (p) => p && CONNS.find(c => c.id === p[0]).rail(p[1]);
    const steps = [
      ['Netzschalter am Netzteil einschalten (I)', st.sw],
      ['Büroklammer: PS_ON (grün, Pin 16) mit Masse brücken', st.sw && st.clip],
      ['Drehschalter auf V⎓ 20 V', st.mode === 'dc'],
      ['Schwarze Spitze auf einen Masse-Pin (schwarz, z. B. 15)', railOf(st.black) === 'gnd'],
      ['Rote Spitze auf den Pin, den du messen willst (z. B. 10 = +12 V)', !!st.red && railOf(st.black) === 'gnd'],
    ];
    const next = steps.findIndex(x => !x[1]);
    return `<ol class="pb-steps">${steps.map(([t, ok], i) => `<li class="${ok ? 'ok' : i === next ? 'now' : ''}">${ok ? '✓' : (i + 1) + '.'} ${t}</li>`).join('')}</ol>`;
  }
  function meterHTML() {
    const r = reading();
    return `<div class="pb-grid">
      <div>
        ${guideHTML()}
        <div class="pb-psu"><label class="pb-sw"><input type="checkbox" id="pb-sw" ${st.sw ? 'checked' : ''}> Netzschalter (I/O) am Netzteil</label>
          <label class="pb-sw"><input type="checkbox" id="pb-clip" ${st.clip ? 'checked' : ''}> 📎 Büroklammer: PS_ON (grün, Pin 16) mit Masse brücken</label>
          <span class="pb-fan ${st.sw && st.clip && st.dut !== '5vsb' ? 'spin' : ''}" title="Netzteil-Lüfter">✇</span>
          <small>Prüfling: <b>${esc(st.dutLabel)}</b></small></div>
        ${CONNS.map(c => `<div class="pb-cw"><b>${c.name}</b>${pinsSVG(c.id)}</div>`).join('')}
        ${legend()}
      </div>
      <div class="pb-meter">
        <div class="pb-lcd ${r.bad ? 'bad' : ''}">${r.t}<small>${st.mode === 'dc' ? 'V⎓' : st.mode === 'ac' ? 'V~' : st.mode === 'ohm' ? 'Ω' : ''}</small></div>
        <div class="pb-msg">${esc(r.s)}</div>
        <div class="pb-dial">${[['off', 'OFF'], ['dc', 'V⎓ 20 V'], ['ac', 'V~ 200 V'], ['ohm', 'Ω 2 kΩ']].map(([k, t]) => `<button data-mode="${k}" class="${st.mode === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        <div class="pb-probes"><button data-p="black" class="${st.next === 'black' ? 'on' : ''}">⚫ schwarz (COM)</button><button data-p="red" class="${st.next === 'red' ? 'on' : ''}">🔴 rot (V/Ω)</button><button data-p="clear">Spitzen weg</button></div>
        <table class="pb-tol"><tr><th>Spannung</th><th>Soll</th><th>Toleranz (ATX)</th></tr>
          ${['12v', '5v', '3v3', '5vsb', '-12v'].map(k => `<tr><td><i style="background:${WIRE[k]}"></i>${RAIL[k]}</td><td>${de(NOM[k], NOM[k] % 1 ? 1 : 0)} V</td><td>±${TOL[k] * 100} % (${NOM[k] < 0 ? `−${de(Math.abs(NOM[k]) * (1 - TOL[k]))} bis −${de(Math.abs(NOM[k]) * (1 + TOL[k]))}` : `${de(NOM[k] * (1 - TOL[k]))}–${de(NOM[k] * (1 + TOL[k]))}`} V)</td></tr>`).join('')}
          <tr><td><i style="background:${WIRE.pg}"></i>PWR_OK</td><td>ca. 5 V</td><td>100–500 ms nach dem Einschalten</td></tr></table>
      </div></div>`;
  }
  function testerHTML() {
    const t = st.tester, plugged = t.atx;
    const run = plugged && st.sw;
    const rows = [['+12V1', 'atx', 10, '12v'], ['+12V2', 'eps', 5, '12v'], ['+12V3', 'pcie', 1, '12v'], ['+5V', 'atx', 4, '5v'], ['+3.3V', 'atx', 1, '3v3'], ['-12V', 'atx', 14, '-12v'], ['+5VSB', 'atx', 9, '5vsb']];
    const prev = { sw: st.sw, clip: st.clip }; st.clip = true;   // der Tester zieht PS_ON selbst auf Masse
    const vals = rows.map(([n, c, p, rail]) => { const conn = c === 'atx' || t[c]; const v = run && conn ? volt(c, p) : null; const ok = v != null && Math.abs(v - NOM[rail]) <= Math.abs(NOM[rail]) * TOL[rail]; return { n, v, ok, conn }; });
    const pg = run ? (st.dut === 'pg' || st.dut === '5vsb' ? null : 220 + Math.round(Math.random() * 120)) : null;
    st.clip = prev.clip;
    const fail = run && (vals.some(x => x.conn && !x.ok) || pg == null);
    if (run && !fail) taskEvent('bench', { act: 'tester' });
    return `<div class="pb-grid"><div>
      <p class="pb-hint">Der Netzteiltester zeigt alle Spannungen gleichzeitig und misst die Power-Good-Zeit. Er schaltet das Netzteil selbst ein (PS_ON), eine Büroklammer braucht man nicht.</p>
      <div class="pb-psu"><label class="pb-sw"><input type="checkbox" id="pb-sw" ${st.sw ? 'checked' : ''}> Netzschalter (I/O) am Netzteil</label><small>Prüfling: <b>${esc(st.dutLabel)}</b></small></div>
      <div class="pb-plugs">${[['atx', '24-Pin ATX'], ['eps', '8-Pin EPS'], ['pcie', '8-Pin PCIe']].map(([k, n]) => `<button data-plug="${k}" class="${t[k] ? 'on' : ''}">${t[k] ? '🔌 ' : '○ '}${n}${t[k] ? ' eingesteckt' : ' einstecken'}</button>`).join('')}</div>
      <p class="pb-hint">${!plugged ? 'Zuerst mindestens den 24-Pin-Stecker einstecken.' : !st.sw ? 'Jetzt das Netzteil am Netzschalter einschalten.' : fail ? '🔊 Piep! Der Tester meldet einen Fehler.' : '✓ Alle Werte in Ordnung.'}</p>
    </div><div>
      <div class="pb-tester ${fail ? 'bad' : ''}">${run ? vals.map(x => `<div><span>${x.n}</span><b>${x.conn ? (x.v == null ? '--.--' : de(x.v)) : '  ---'}</b><em class="${x.conn ? (x.ok ? 'ok' : 'no') : ''}">${x.conn ? (x.ok ? 'OK' : (x.v ?? 0) < Math.abs(NOM[rows.find(r => r[0] === x.n)[3]]) ? 'LL' : 'HH') : ''}</em></div>`).join('') + `<div><span>PG</span><b>${pg == null ? '---' : pg + ' ms'}</b><em class="${pg == null ? 'no' : 'ok'}">${pg == null ? 'LL' : 'OK'}</em></div>` : '<div class="pb-off">— aus —</div>'}</div>
      <p class="pb-hint">LL = zu niedrig / fehlt, HH = zu hoch. --- = Stecker nicht angeschlossen.</p></div></div>`;
  }
  function diagHTML() {
    return `<div class="pb-diag">
      <p class="pb-hint">Die Werkstatt hat Netzteile zur Prüfung bekommen. Hol dir einen Prüfling, miss ihn mit Multimeter oder Netzteiltester und stelle die Diagnose.</p>
      <button id="pb-new" class="act-btn">📦 Neuen Prüfling holen</button>
      <p>Aktueller Prüfling: <b>${esc(st.dutLabel)}</b></p>
      ${st.dutLabel.startsWith('Prüfling') ? `<div class="pb-opts">${Object.entries(FAULTS).map(([k, f]) => `<label><input type="radio" name="pbd" value="${k}" ${st.diag === k ? 'checked' : ''}> ${f.label}</label>`).join('')}</div>
      <button id="pb-check" class="act-btn">✔ Diagnose prüfen</button><div id="pb-res"></div>` : ''}
      <p class="pb-hint" style="margin-top:14px">Tipp: Ein Netzteil ohne 5VSB lässt sich gar nicht einschalten. Fehlt nur Power Good, laufen die Lüfter, aber das Mainboard startet nicht.</p></div>`;
  }
  function effHTML() {
    const e = st.eff, cls = PLUS.find(c => c.id === e.cls), load = e.load / e.watt, eff = effAt(cls, load);
    const wall = e.load / eff, heat = wall - e.load, kwh = wall * e.hours * e.days / 1000, cost = kwh * e.price;
    const bronze = PLUS.find(c => c.id === 'bronze'), wallB = e.load / effAt(bronze, load), costB = wallB * e.hours * e.days / 1000 * e.price;
    // Diagramm: Wirkungsgrad über Last
    const W = 420, H = 220, x = l => 40 + l * (W - 60), y = v => H - 30 - (v - 0.65) / 0.33 * (H - 50);
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="pb-chart"><g stroke="#334155" stroke-width="1">${[0.7, 0.8, 0.9].map(v => `<line x1="40" x2="${W - 20}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
      ${[0.7, 0.8, 0.9].map(v => `<text x="34" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#94a3b8">${v * 100} %</text>`).join('')}
      ${[0, 0.25, 0.5, 0.75, 1].map(l => `<text x="${x(l)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="#94a3b8">${l * 100} %</text>`).join('')}
      <text x="${W - 20}" y="${H - 1}" text-anchor="end" font-size="11" fill="#94a3b8">Auslastung</text>`;
    for (const c of PLUS) { let d = ''; for (let i = 0; i <= 40; i++) { const l = 0.05 + i / 40 * 0.95; d += (i ? 'L' : 'M') + x(l).toFixed(1) + ' ' + y(effAt(c, l)).toFixed(1); } svg += `<path d="${d}" fill="none" stroke="${c.col}" stroke-width="${c.id === e.cls ? 3.5 : 1.5}" opacity="${c.id === e.cls ? 1 : 0.55}"/>`; }
    svg += `<line x1="${x(Math.min(1, load))}" x2="${x(Math.min(1, load))}" y1="20" y2="${H - 30}" stroke="#38bdf8" stroke-dasharray="4 3"/><circle cx="${x(Math.min(1, load))}" cy="${y(eff)}" r="5" fill="#38bdf8"/></svg>`;
    return `<div class="pb-grid"><div>
      <div class="pb-form">
        <label>Nennleistung Netzteil <select id="pe-watt">${[450, 550, 650, 750, 850, 1000].map(w => `<option ${w === e.watt ? 'selected' : ''}>${w}</option>`).join('')}</select> W</label>
        <label>Leistung des PCs <input id="pe-load" type="number" min="20" max="1200" value="${e.load}"> W ${getLoad ? `<button id="pe-take" class="t-mini">aus Konfigurator/Modell</button>` : ''}</label>
        <label>Effizienzklasse <select id="pe-cls">${PLUS.map(c => `<option value="${c.id}" ${c.id === e.cls ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
        <label>Betrieb <input id="pe-h" type="number" min="1" max="24" value="${e.hours}"> h/Tag an <input id="pe-d" type="number" min="1" max="365" value="${e.days}"> Tagen</label>
        <label>Strompreis <input id="pe-p" type="number" step="0.01" min="0.05" max="1" value="${e.price}"> €/kWh</label>
      </div>
      <div class="pb-res">
        <div><span>Auslastung</span><b>${Math.round(load * 100)} %</b></div>
        <div><span>Wirkungsgrad</span><b>${Math.round(eff * 100)} %</b></div>
        <div><span>aus der Steckdose</span><b>${Math.round(wall)} W</b></div>
        <div><span>Abwärme im Netzteil</span><b>${Math.round(heat)} W</b></div>
        <div><span>Energie pro Jahr</span><b>${de(kwh, 0)} kWh</b></div>
        <div><span>Kosten pro Jahr</span><b>${de(cost)} €</b></div>
      </div>
      <p class="pb-hint">Formel: Aufnahme = Abgabe ÷ Wirkungsgrad. ${e.cls !== 'bronze' ? `Gegenüber Bronze ${costB - cost >= 0 ? 'sparst' : 'zahlst'} du ${de(Math.abs(costB - cost))} € pro Jahr${costB - cost >= 0 ? '' : ' mehr'}.` : ''} ${load < 0.2 ? 'Bei sehr geringer Auslastung sinkt der Wirkungsgrad – das Netzteil ist überdimensioniert.' : load > 0.85 ? 'Das Netzteil läuft nahe an der Grenze – mehr Reserve einplanen.' : 'Am besten arbeitet ein Netzteil bei ca. 40–60 % Auslastung.'}</p>
    </div><div>${svg}
      <table class="pb-tol"><tr><th>Klasse</th><th>10 %</th><th>20 %</th><th>50 %</th><th>100 %</th></tr>${PLUS.slice(1).map(c => `<tr class="${c.id === e.cls ? 'sel' : ''}"><td><i style="background:${c.col}"></i>${c.name}</td>${c.c.map(v => `<td>${Math.round(v * 100)} %</td>`).join('')}</tr>`).join('')}</table>
      <p class="pb-hint">Werte für 230 V (EU, intern). Die 10-%-Werte sind nur bei Titanium vorgeschrieben, sonst typische Werte.</p></div></div>`;
  }

  function render() {
    m.querySelectorAll('.pb-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === st.tab));
    const body = $('#pb-body', m);
    body.innerHTML = { meter: meterHTML, tester: testerHTML, diag: diagHTML, eff: effHTML }[st.tab]();
    // Ereignisse
    $('#pb-sw', body) && ($('#pb-sw', body).onchange = e => { st.sw = e.target.checked; render(); });
    $('#pb-clip', body) && ($('#pb-clip', body).onchange = e => { st.clip = e.target.checked; if (st.clip && st.sw) taskEvent('bench', { act: 'clip' }); if (st.clip && st.sw && st.dut === '5vsb') toast('Nichts passiert – das Netzteil springt nicht an.', 'warn'); render(); });
    body.querySelectorAll('.pb-pin').forEach(g => g.onclick = () => {
      const p = [g.dataset.c, +g.dataset.n], rail = CONNS.find(c => c.id === p[0]).rail(p[1]);
      // Masse-Pin → schwarze Spitze, sonst → rote Spitze (außer man hat ausdrücklich „schwarz“ gewählt)
      if (st.next === 'black' && (rail === 'gnd' || st.forceBlack)) { st.black = p; st.next = 'red'; st.forceBlack = false; }
      else if (rail === 'gnd' && !st.black) { st.black = p; st.next = 'red'; }
      else { st.red = p; if (!st.black) toast('Rote Spitze liegt. Jetzt die schwarze Spitze auf einen Masse-Pin (schwarz) setzen.', 'info'); }
      if (!st.sw || !st.clip) toast(!st.sw ? 'Das Netzteil ist noch aus – erst den Netzschalter einschalten.' : 'Das Netzteil steht im Standby – erst PS_ON mit der Büroklammer brücken. Dann liegen die Spannungen an.', 'info');
      render();
    });
    body.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { st.mode = b.dataset.mode; render(); });
    body.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { if (b.dataset.p === 'clear') { st.black = st.red = null; st.next = 'black'; } else { st.next = b.dataset.p; st.forceBlack = b.dataset.p === 'black'; } render(); });
    body.querySelectorAll('[data-plug]').forEach(b => b.onclick = () => { st.tester[b.dataset.plug] = !st.tester[b.dataset.plug]; render(); });
    $('#pb-new', body) && ($('#pb-new', body).onclick = () => {
      const keys = Object.keys(FAULTS); let k; do { k = keys[Math.floor(Math.random() * keys.length)]; } while (k === st.dut && Math.random() < 0.7);
      st.dut = k; st.diag = ''; for (const j in jitter) delete jitter[j];
      st.dutLabel = 'Prüfling ' + String.fromCharCode(65 + Math.floor(Math.random() * 26)) + '-' + (100 + Math.floor(Math.random() * 900));
      st.sw = false; st.clip = false; st.black = st.red = null; st.next = 'black'; st.tester = { atx: false, eps: false, pcie: false };
      toast('Neuer Prüfling liegt auf der Werkbank. Miss ihn im Reiter „Multimeter“ oder „Netzteiltester“.', 'info'); render();
    });
    body.querySelectorAll('input[name=pbd]').forEach(r => r.onchange = () => { st.diag = r.value; });
    $('#pb-check', body) && ($('#pb-check', body).onclick = () => {
      if (!st.diag) return;
      const ok = st.diag === st.dut;
      $('#pb-res', body).innerHTML = ok ? `<p class="pb-ok">✓ Richtig! Diagnose: ${FAULTS[st.dut].label}.</p>` : `<p class="pb-no">✕ Leider nicht. Miss noch einmal genau – vergleiche mit den Toleranzen.</p>`;
      if (ok) taskEvent('bench', { act: 'diag', fault: st.dut });
    });
    const effIn = (id, k, num = true) => { const el = $('#' + id, body); if (el) { el.onchange = () => { st.eff[k] = num ? +el.value : el.value; taskEvent('bench', { act: 'eff' }); render(); }; el.oninput = () => taskEvent('bench', { act: 'eff' }); } };
    effIn('pe-watt', 'watt'); effIn('pe-load', 'load'); effIn('pe-cls', 'cls', false); effIn('pe-h', 'hours'); effIn('pe-d', 'days'); effIn('pe-p', 'price');
    $('#pe-take', body) && ($('#pe-take', body).onclick = () => { const l = getLoad(); if (l) { st.eff.load = l; taskEvent('bench', { act: 'eff' }); render(); } });
  }
  function open(tab) { if (tab) st.tab = tab; m.hidden = false; render(); }
  function close() { m.hidden = true; }
  return { open, close };
}
