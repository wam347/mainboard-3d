// PC-Konfigurator: Kundenauftrag → Teile wählen → Varianten vergleichen → abgeben
import { evaluate, keyFigures, specLine, reqLabel, partMap, SLOTS } from './konfig-rules.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (n) => (+n || 0).toLocaleString('de-DE') + ' €';
const VARS = ['A', 'B', 'C'];
const DEF_CRIT = [{ name: 'Preis', w: 30, key: 'price' }, { name: 'Leistung', w: 30, key: 'perf' }, { name: 'Lautstärke', w: 15, key: 'noise' }, { name: 'Erweiterbarkeit', w: 10, key: 'upgrade' }, { name: 'Energiebedarf', w: 15, key: 'load' }];

export function initKonfig({ api, getUser, toast, onBuild3D }) {
  const root = document.createElement('section');
  root.id = 'konfig'; root.className = 'modal'; root.hidden = true;
  document.body.appendChild(root);
  let cat = null, P = {}, orderId = null, st = null, view = 'parts', curCat = 'cpu', showCompat = false, mine = [];

  async function loadCatalog() {
    try { cat = await api('catalog'); } catch { cat = null; }
    if (!cat?.parts) cat = await (await fetch('data/catalog.json')).json();
    P = partMap(cat);
  }
  const order = () => cat.orders.find(o => o.id === orderId);
  const key = () => 'mb3d-konfig-' + orderId;
  function load() {
    try { st = JSON.parse(localStorage.getItem(key()) || 'null'); } catch { st = null; }
    if (!st) st = { active: 'A', variants: { A: {}, B: {}, C: {} }, crit: structuredClone(DEF_CRIT), scores: { A: [], B: [], C: [] }, reason: '', chosen: 'A' };
  }
  function save() { try { localStorage.setItem(key(), JSON.stringify(st)); } catch { } }
  const sel = () => st.variants[st.active];
  const errCount = (s) => evaluate(cat, s, null).issues.filter(i => i.lvl === 'err').length;

  async function open() {
    if (!cat) await loadCatalog();
    if (!orderId) orderId = cat.orders[0]?.id;
    load(); root.hidden = false; render();
    if (getUser()) api('konfig/mine').then(r => { mine = r || []; if (view === 'submit') render(); }).catch(() => { });
  }
  function close() { root.hidden = true; }

  function render() {
    const o = order(), ev = evaluate(cat, sel(), o);
    root.innerHTML = `<div class="kf glass">
      <header class="kf-head">
        <h2>🛒 PC-Konfigurator</h2>
        <label class="kf-ord">Kundenauftrag: <select id="kf-order">${cat.orders.map(x => `<option value="${x.id}" ${x.id === orderId ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>
        <button class="close-btn" id="kf-close" title="Schließen">✕</button>
      </header>
      <div class="kf-order">
        <div><b>${esc(o.customer)}</b> · Budget: <b>${eur(o.budget)}</b></div>
        <p>${esc(o.story)}</p>
        <div class="kf-reqs">${ev.reqs.map(r => `<span class="${r.ok ? 'ok' : ''}">${r.ok ? '✓' : '○'} ${esc(r.label)}</span>`).join('')}</div>
      </div>
      <nav class="kf-nav">
        <div class="kf-steps">
          <button data-v="parts" class="${view === 'parts' ? 'on' : ''}">1 · Teile wählen</button>
          <button data-v="matrix" class="${view === 'matrix' ? 'on' : ''}">2 · Varianten vergleichen</button>
          <button data-v="submit" class="${view === 'submit' ? 'on' : ''}">3 · Abgeben</button>
        </div>
        ${view === 'parts' ? `<div class="kf-vars">Variante: ${VARS.map(v => `<button data-var="${v}" class="${st.active === v ? 'on' : ''}">${v}<small>${eur(evaluate(cat, st.variants[v], null).total)}</small></button>`).join('')}
          <button id="kf-copy" title="Aktuelle Variante in eine andere kopieren">⧉ kopieren</button></div>` : ''}
      </nav>
      <div class="kf-body">${view === 'parts' ? partsView(ev) : view === 'matrix' ? matrixView() : submitView()}</div>
      <footer class="kf-foot">${esc(cat.note || '')}</footer>
    </div>`;
    bind();
  }

  function partsView(ev) {
    const c = cat.cats.find(x => x.id === curCat);
    const src = c.from || c.id;
    const list = cat.parts.filter(p => p.cat === src && p.active !== false);
    const s = sel();
    const base = { ...s, [curCat]: '' }, baseErr = errCount(base);
    const rows = list.map(p => {
      const bad = showCompat && errCount({ ...base, [curCat]: p.id }) > baseErr;
      return `<label class="kf-part ${s[curCat] === p.id ? 'on' : ''} ${bad ? 'bad' : ''}">
        <input type="radio" name="kfp" value="${p.id}" ${s[curCat] === p.id ? 'checked' : ''}>
        <div><b>${esc(p.name)}</b>${p.model3d === true ? ' <em class="kf-3d">3D-Modell</em>' : ''}<small>${esc(specLine(p))}</small>${bad ? '<i>passt nicht zur Auswahl</i>' : ''}</div>
        <span class="kf-price">${eur(p.price)}</span></label>`;
    }).join('');
    const none = c.optional ? `<label class="kf-part ${!s[curCat] ? 'on' : ''}"><input type="radio" name="kfp" value="" ${!s[curCat] ? 'checked' : ''}><div><b>${curCat === 'gpu' ? 'Keine Grafikkarte (integrierte Grafik der CPU nutzen)' : 'Kein zweites Laufwerk'}</b></div><span class="kf-price">0 €</span></label>` : '';
    const pct = Math.min(100, ev.total / order().budget * 100);
    const loadPct = (w) => Math.min(100, w / 1000 * 100);
    const psu = P[s.psu];
    return `<div class="kf-parts">
      <aside class="kf-cats">${cat.cats.map(x => { const p = P[s[x.id]]; return `<button data-cat="${x.id}" class="${x.id === curCat ? 'on' : ''} ${p ? 'set' : x.optional ? 'opt' : ''}"><span>${x.icon}</span><div><b>${esc(x.name)}</b><small>${p ? esc(p.name) : x.optional ? 'optional' : '– noch offen –'}</small></div></button>`; }).join('')}
        <label class="kf-compat"><input type="checkbox" id="kf-compat" ${showCompat ? 'checked' : ''}> Unpassende Teile markieren</label></aside>
      <div class="kf-list"><h3>${c.icon} ${esc(c.name)}</h3>${none}${rows}</div>
      <aside class="kf-sum">
        <h3>Variante ${st.active}</h3>
        <div class="kf-total ${ev.budgetOk ? '' : 'over'}"><span>Gesamtpreis</span><b>${eur(ev.total)}</b><small>Budget ${eur(order().budget)}</small><div class="kf-bar"><i style="width:${pct}%"></i></div></div>
        <div class="kf-power"><span>Geschätzte Höchstlast</span><b>${ev.load} W</b>${psu ? `<small>Netzteil ${psu.watt} W · empfohlen ab ${ev.rec} W</small>` : `<small>empfohlen ab ${ev.rec} W</small>`}
          <div class="kf-bar pw"><i style="width:${loadPct(ev.load)}%"></i>${psu ? `<em style="left:${loadPct(psu.watt)}%"></em>` : ''}</div></div>
        <h4>Prüfung</h4>
        <ul class="kf-issues">${ev.issues.length ? ev.issues.map(i => `<li class="${i.lvl}">${esc(i.text)}</li>`).join('') : '<li class="good">Alle Teile passen zusammen.</li>'}</ul>
        <h4>Anforderungen des Kunden</h4>
        <ul class="kf-rq">${ev.reqs.map(r => `<li class="${r.ok ? 'ok' : 'no'}"><span>${r.ok ? '✓' : '✕'}</span>${esc(r.label)}<small>${esc(r.detail)}</small></li>`).join('')}</ul>
        ${can3D() ? '<button id="kf-3d" class="primary">🧩 Im 3D-Modell aufbauen</button>' : '<p class="kf-hint3d">Mit dem GIGABYTE B760 DS3H GEN5 und einer Intel-CPU kannst du die Variante im 3D-Modell aufbauen.</p>'}
      </aside></div>`;
  }
  function can3D() {
    const s = sel(), mb = P[s.board], cpu = P[s.cpu], ram = P[s.ram];
    return mb?.model3d === true && cpu?.model3d && ram?.type === 'DDR5' && ram.modules <= 4;
  }

  function matrixView() {
    const figs = Object.fromEntries(VARS.map(v => [v, keyFigures(cat, st.variants[v])]));
    const evs = Object.fromEntries(VARS.map(v => [v, evaluate(cat, st.variants[v], order())]));
    const used = VARS.filter(v => Object.values(st.variants[v]).some(Boolean));
    const wsum = st.crit.reduce((a, c) => a + (+c.w || 0), 0);
    const res = (v) => st.crit.reduce((a, c, i) => a + (+c.w || 0) * (+st.scores[v]?.[i] || 0), 0) / 100;
    const best = used.length ? used.reduce((a, v) => res(v) > res(a) ? v : a, used[0]) : null;
    const row = (label, f, cls = '') => `<tr class="${cls}"><th>${label}</th>${VARS.map(v => `<td>${used.includes(v) ? f(v) : '–'}</td>`).join('')}</tr>`;
    return `<div class="kf-matrix">
      <p class="kf-intro">Stelle bis zu drei Varianten zusammen (Schritt 1) und vergleiche sie hier. <b>Kennzahlen</b> helfen bei der Bewertung – die Punkte (0–10) vergibst du selbst. Die Gewichtung muss zusammen 100 % ergeben.</p>
      <h3>Kennzahlen</h3>
      <table class="kf-tab"><thead><tr><th></th>${VARS.map(v => `<th>Variante ${v}</th>`).join('')}</tr></thead><tbody>
        ${row('Gesamtpreis', v => eur(figs[v].price) + (evs[v].budgetOk ? '' : ' <span class="bad">über Budget</span>'))}
        ${row('CPU-Leistung (Index)', v => figs[v].cpuPerf)}
        ${row('Grafik-Leistung (Index)', v => figs[v].gpuPerf || 'nur iGPU')}
        ${row('Arbeitsspeicher', v => figs[v].ram + ' GB')}
        ${row('Speicherplatz', v => (figs[v].storage / 1000).toLocaleString('de-DE') + ' TB')}
        ${row('Höchstlast (geschätzt)', v => figs[v].load + ' W')}
        ${row('Kühler-Lautstärke', v => figs[v].noise ? figs[v].noise + ' dB(A)' : '–')}
        ${row('Freie Steckplätze (RAM + M.2)', v => figs[v].upgrade)}
        ${row('Fehler / Warnungen', v => { const e = evs[v].issues.filter(i => i.lvl === 'err').length, w = evs[v].issues.filter(i => i.lvl === 'warn').length; return `<span class="${e ? 'bad' : ''}">${e} Fehler</span> · ${w} Warn.`; })}
        ${row('Kundenanforderungen', v => `${evs[v].reqs.filter(r => r.ok).length} / ${evs[v].reqs.length}`)}
      </tbody></table>
      <h3>Gewichtete Entscheidungsmatrix</h3>
      <table class="kf-tab kf-mx"><thead><tr><th>Kriterium</th><th>Gewichtung</th>${VARS.map(v => `<th>${v}<small>Punkte · gewichtet</small></th>`).join('')}</tr></thead><tbody>
        ${st.crit.map((c, i) => `<tr><td><input class="kf-cn" data-i="${i}" value="${esc(c.name)}" maxlength="40"></td><td><input type="number" class="kf-w" data-i="${i}" min="0" max="100" value="${c.w}"> %</td>
          ${VARS.map(v => `<td>${used.includes(v) ? `<input type="number" class="kf-s" data-v="${v}" data-i="${i}" min="0" max="10" value="${st.scores[v]?.[i] ?? ''}"> <span data-ws="${v}-${i}">${(((+c.w || 0) * (+st.scores[v]?.[i] || 0)) / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 })}</span>` : '–'}</td>`).join('')}</tr>`).join('')}
        <tr class="sum"><th>Summe</th><td id="kf-wsum" class="${wsum === 100 ? '' : 'bad'}">${wsum} %</td>${VARS.map(v => `<td>${used.includes(v) ? `<b data-res="${v}" class="${v === best ? 'best' : ''}">${res(v).toLocaleString('de-DE', { maximumFractionDigits: 2 })}</b> / 10` : '–'}</td>`).join('')}</tr>
      </tbody></table>
      <div class="kf-mx-btns"><button id="kf-addcrit">+ Kriterium</button>${st.crit.length > 2 ? '<button id="kf-delcrit">− letztes Kriterium</button>' : ''}<button id="kf-defcrit">Standard-Kriterien</button></div>
      <div id="kf-mxmsg">${mxMsg(wsum, best)}</div>
    </div>`;
  }

  function mxMsg(wsum, best) { return wsum !== 100 ? '<p class="bad">Die Gewichtung ergibt nicht 100 %.</p>' : best ? `<p class="kf-best">Nach deiner Bewertung liegt <b>Variante ${best}</b> vorne.</p>` : ''; }
  function updateMatrix() {
    const used = VARS.filter(v => Object.values(st.variants[v]).some(Boolean));
    const f = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
    const wsum = st.crit.reduce((a, c) => a + (+c.w || 0), 0);
    const res = (v) => st.crit.reduce((a, c, i) => a + (+c.w || 0) * (+st.scores[v]?.[i] || 0), 0) / 100;
    const best = used.length ? used.reduce((a, v) => res(v) > res(a) ? v : a, used[0]) : null;
    used.forEach(v => { st.crit.forEach((c, i) => { const e = root.querySelector(`[data-ws="${v}-${i}"]`); if (e) e.textContent = f((+c.w || 0) * (+st.scores[v]?.[i] || 0) / 100); });
      const r = root.querySelector(`[data-res="${v}"]`); if (r) { r.textContent = f(res(v)); r.className = v === best ? 'best' : ''; } });
    const w = $('#kf-wsum', root); if (w) { w.textContent = wsum + ' %'; w.className = wsum === 100 ? '' : 'bad'; }
    $('#kf-mxmsg', root).innerHTML = mxMsg(wsum, best);
  }

  function submitView() {
    const o = order();
    const used = VARS.filter(v => Object.values(st.variants[v]).some(Boolean));
    const ev = evaluate(cat, st.variants[st.chosen] || {}, o);
    const s = st.variants[st.chosen] || {};
    const prev = mine.filter(m => m.order === orderId);
    return `<div class="kf-submit">
      <div class="kf-sub-left">
        <h3>Angebot an ${esc(o.customer)}</h3>
        <label>Empfohlene Variante: ${used.length ? used.map(v => `<label class="kf-rb"><input type="radio" name="kfch" value="${v}" ${st.chosen === v ? 'checked' : ''}> ${v}</label>`).join('') : '<em>Noch keine Variante zusammengestellt.</em>'}</label>
        <table class="kf-tab kf-offer"><tbody>${SLOTS.filter(k => s[k]).map(k => `<tr><td>${esc(cat.cats.find(c => c.id === k)?.name)}</td><td>${esc(P[s[k]]?.name)}</td><td class="r">${eur(P[s[k]]?.price)}</td></tr>`).join('')}
          <tr class="sum"><td colspan="2">Gesamt</td><td class="r">${eur(ev.total)}</td></tr></tbody></table>
        <ul class="kf-issues small">${ev.issues.filter(i => i.lvl !== 'info').map(i => `<li class="${i.lvl}">${esc(i.text)}</li>`).join('')}${ev.reqs.filter(r => !r.ok).map(r => `<li class="warn">Anforderung nicht erfüllt: ${esc(r.label)}</li>`).join('')}</ul>
        <label class="kf-reason"><b>Begründung für den Kunden</b> – Warum empfiehlst du diese Variante? Gehe auf die Anforderungen, die Entscheidungsmatrix und den Preis ein.
          <textarea id="kf-reason" rows="7" maxlength="3000" placeholder="z. B. Variante B erfüllt alle Anforderungen …">${esc(st.reason)}</textarea></label>
        <div class="kf-sub-btns"><button id="kf-send" class="primary" ${getUser() ? '' : 'disabled'}>📨 Abgeben</button><span id="kf-msg">${getUser() ? '' : 'Zum Abgeben bitte anmelden.'}</span></div>
      </div>
      <div class="kf-sub-right"><h3>Deine Abgaben</h3>${prev.length ? prev.map(m => `<div class="kf-prev"><b>${new Date(m.created).toLocaleString('de-DE')}</b> · Variante ${esc(m.chosen)} · ${eur(m.total)}<br>Vorbewertung: ${m.auto} / 10 ${m.points != null ? `· <b>Lehrkraft: ${m.points} Punkte</b>` : '· noch nicht bewertet'}${m.comment ? `<p>${esc(m.comment)}</p>` : ''}</div>`).join('') : '<p class="muted">Noch keine Abgabe zu diesem Auftrag.</p>'}</div>
    </div>`;
  }

  function bind() {
    $('#kf-close', root).onclick = close;
    $('#kf-order', root).onchange = (e) => { orderId = e.target.value; load(); render(); };
    root.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; render(); });
    root.querySelectorAll('[data-var]').forEach(b => b.onclick = () => { st.active = b.dataset.var; save(); render(); });
    root.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { curCat = b.dataset.cat; render(); });
    root.querySelectorAll('input[name=kfp]').forEach(r => r.onchange = () => {
      sel()[curCat] = r.value;
      if (curCat === 'ssd2' && !r.value) delete sel().ssd2;
      save();
      const i = cat.cats.findIndex(c => c.id === curCat), next = cat.cats[i + 1];
      if (r.value && next && !sel()[next.id] && !next.optional) curCat = next.id;
      render();
    });
    $('#kf-compat', root) && ($('#kf-compat', root).onchange = (e) => { showCompat = e.target.checked; render(); });
    $('#kf-copy', root) && ($('#kf-copy', root).onclick = () => {
      const to = prompt(`Variante ${st.active} kopieren nach (A, B oder C)?`, st.active === 'A' ? 'B' : 'A');
      const t = (to || '').trim().toUpperCase(); if (!VARS.includes(t) || t === st.active) return;
      st.variants[t] = { ...sel() }; st.active = t; save(); render(); toast(`Kopiert – du bearbeitest jetzt Variante ${t}.`, 'info');
    });
    $('#kf-3d', root) && ($('#kf-3d', root).onclick = () => {
      const s = sel(), ram = P[s.ram];
      close();
      onBuild3D({ cpu: P[s.cpu].model3d, ram: ram.modules, gpu: !!s.gpu, gpuName: P[s.gpu]?.name, nvme: [s.ssd, s.ssd2].filter(id => P[id]?.type === 'NVMe').length, title: `${order().title} – Variante ${st.active}` });
    });
    root.querySelectorAll('.kf-w').forEach(i => i.oninput = () => { st.crit[+i.dataset.i].w = Math.max(0, Math.min(100, +i.value || 0)); save(); updateMatrix(); });
    root.querySelectorAll('.kf-cn').forEach(i => i.onchange = () => { st.crit[+i.dataset.i].name = i.value.slice(0, 40); save(); });
    root.querySelectorAll('.kf-s').forEach(i => i.oninput = () => { (st.scores[i.dataset.v] ||= [])[+i.dataset.i] = Math.max(0, Math.min(10, Math.round(+i.value || 0))); save(); updateMatrix(); });
    $('#kf-addcrit', root) && ($('#kf-addcrit', root).onclick = () => { st.crit.push({ name: 'Neues Kriterium', w: 0 }); save(); render(); });
    $('#kf-delcrit', root) && ($('#kf-delcrit', root).onclick = () => { st.crit.pop(); VARS.forEach(v => st.scores[v]?.splice(st.crit.length)); save(); render(); });
    $('#kf-defcrit', root) && ($('#kf-defcrit', root).onclick = () => { st.crit = structuredClone(DEF_CRIT); st.scores = { A: [], B: [], C: [] }; save(); render(); });
    root.querySelectorAll('input[name=kfch]').forEach(r => r.onchange = () => { st.chosen = r.value; save(); render(); });
    $('#kf-reason', root) && ($('#kf-reason', root).oninput = (e) => { st.reason = e.target.value; save(); });
    $('#kf-send', root) && ($('#kf-send', root).onclick = async () => {
      const msg = $('#kf-msg', root);
      if (st.reason.trim().length < 80) { msg.textContent = 'Die Begründung ist zu kurz (mind. 80 Zeichen).'; return; }
      if (!Object.values(st.variants[st.chosen] || {}).some(Boolean)) { msg.textContent = 'Die gewählte Variante ist leer.'; return; }
      try {
        const r = await api('konfig/submit', { order: orderId, chosen: st.chosen, variants: st.variants, crit: st.crit, scores: st.scores, reason: st.reason });
        toast(`Abgegeben! Vorbewertung: ${r.auto} von 10 Punkten.`, 'info');
        document.dispatchEvent(new CustomEvent('mb3d-task', { detail: { type: 'konfig' } }));
        mine = await api('konfig/mine'); render(); document.dispatchEvent(new Event('mb3d-check-badges'));
      } catch (e) { msg.textContent = e.message; }
    });
  }
  addEventListener('keydown', (e) => { if (!root.hidden && e.key === 'Escape') { e.stopImmediatePropagation(); close(); } }, true);
  return { open, close, reload: async () => { cat = null; await loadCatalog(); } };
}
