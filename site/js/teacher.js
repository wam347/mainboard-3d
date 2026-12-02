// Lehrer-Ansicht: Klassen, Schüler, Export, Beamer-Rangliste
import { SCENARIOS } from './sim.js';
import { boardTable, recordsHTML, fmtTime } from './online.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const scenTitle = (id) => SCENARIOS.find(s => s.id === id)?.title || id;
const dt = (t) => t ? new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–';
let toastT;
function toast(m, k = 'info') { const t = $('#toast'); t.textContent = m; t.className = 'toast show ' + k; clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3500); }
async function api(path, body, method) {
  const r = await fetch('api/' + path, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  let d = null; try { d = await r.json(); } catch { }
  if (!r.ok) throw new Error(d?.error || 'Fehler ' + r.status);
  return d;
}
function schoolYear() { const d = new Date(), y = d.getFullYear(); return d.getMonth() >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`; }

let classes = [];
async function boot() {
  let me;
  try { me = await api('admin/me'); } catch { document.body.innerHTML = '<div class="t-wrap"><h1>Die Lehrer-Ansicht braucht den Server (Docker-Version).</h1></div>'; return; }
  $('#t-login').hidden = me.admin; $('#t-main').hidden = !me.admin; $('#t-logout').hidden = !me.admin;
  if (!me.admin) return;
  $('#pw-warn').hidden = !me.defaultPw;
  $('#f-class').year.value = schoolYear();
  await loadClasses();
  await loadStudents();
}
$('#f-login').onsubmit = async (e) => { e.preventDefault(); try { await api('admin/login', { password: e.target.pw.value }); boot(); } catch (er) { $('#login-msg').textContent = er.message; } };
$('#t-logout').onclick = async () => { await api('admin/logout', {}); location.reload(); };
$('#f-pw').onsubmit = async (e) => { e.preventDefault(); try { await api('admin/password', { password: e.target.pw.value }); $('#pw-warn').hidden = true; toast('Passwort geändert.'); } catch (er) { toast(er.message, 'warn'); } };
$('#pw-change').onclick = async () => { const p = prompt('Neues Lehrer-Passwort (mind. 6 Zeichen):'); if (!p) return; try { await api('admin/password', { password: p }); toast('Passwort geändert.'); } catch (er) { toast(er.message, 'warn'); } };

// ---------------------------------------------------------------- Klassen
$('#f-class').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  try { const r = await api('admin/classes', { name: f.name.value, year: f.year.value }); toast(`Klasse angelegt – Code: ${r.code}`); f.name.value = ''; await loadClasses(); await loadStudents(); } catch (er) { toast(er.message, 'warn'); }
};
async function loadClasses() {
  classes = await api('admin/classes');
  $('#classes').innerHTML = classes.length ? `<table class="t"><thead><tr><th>Klasse</th><th>Schuljahr</th><th>Klassencode</th><th>Schüler</th><th>Registrierung</th><th></th></tr></thead><tbody>
    ${classes.map(c => `<tr class="${c.active ? '' : 'off'}"><td><b>${esc(c.name)}</b></td><td>${esc(c.year)}</td><td class="code">${esc(c.code)}</td><td>${c.students}</td>
      <td><button class="t-btn sm" data-act="toggle" data-id="${c.id}">${c.active ? '✓ offen' : '✕ geschlossen'}</button></td>
      <td><button class="t-btn sm" data-act="code" data-id="${c.id}">Neuer Code</button> <button class="t-btn sm" data-act="rename" data-id="${c.id}">Umbenennen</button> <button class="t-btn sm warn" data-act="del" data-id="${c.id}">Löschen</button></td></tr>`).join('')}
    </tbody></table><p class="muted" style="margin-top:8px">„Geschlossen“: Die Klasse erscheint nicht mehr bei Anmeldung und Registrierung (z. B. nach Schuljahresende). Die Ergebnisse bleiben erhalten.</p>` : '<p class="muted">Noch keine Klasse angelegt.</p>';
  $('#classes').querySelectorAll('button').forEach(b => b.onclick = async () => {
    const c = classes.find(x => x.id === +b.dataset.id);
    try {
      if (b.dataset.act === 'toggle') await api('admin/classes/' + c.id, { active: !c.active }, 'PATCH');
      if (b.dataset.act === 'code') { if (!confirm('Neuen Code erzeugen? Der alte Code funktioniert dann nicht mehr.')) return; await api('admin/classes/' + c.id, { newCode: true }, 'PATCH'); }
      if (b.dataset.act === 'rename') { const n = prompt('Neuer Name:', c.name); if (!n) return; const y = prompt('Schuljahr:', c.year); await api('admin/classes/' + c.id, { name: n, year: y || c.year }, 'PATCH'); }
      if (b.dataset.act === 'del') { if (prompt(`Die Klasse „${c.name}“ mit ${c.students} Schüler(n) und allen Ergebnissen endgültig löschen? Zum Bestätigen den Klassennamen eingeben:`) !== c.name) return; await api('admin/classes/' + c.id, null, 'DELETE'); }
      await loadClasses(); await loadStudents();
    } catch (er) { toast(er.message, 'warn'); }
  });
  const cur = $('#st-class').value;
  $('#st-class').innerHTML = `<option value="">Alle Klassen</option>` + classes.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.year)})</option>`).join('');
  $('#st-class').value = cur;
  $('#b-scope').innerHTML = [...new Set(classes.map(c => c.year))].map(y => `<option value="all|${y}">Alle Klassen ${y}</option>`).join('') + classes.map(c => `<option value="${c.id}|${c.year}">${esc(c.name)} (${esc(c.year)})</option>`).join('');
}

// ---------------------------------------------------------------- Schüler
$('#st-class').onchange = loadStudents;
async function loadStudents() {
  const cid = $('#st-class').value;
  $('#csv').href = 'api/admin/export.csv' + (cid ? '?classId=' + cid : '');
  const list = (await api('admin/students' + (cid ? '?classId=' + cid : ''))).sort((a, b) => b.total - a.total);
  $('#students').innerHTML = list.length ? `<table class="t"><thead><tr><th>Name</th><th>Klasse</th><th>Sterne</th><th>gelöst</th><th>Quiz richtig</th><th>Punkte</th><th>letzte Anmeldung</th><th></th></tr></thead><tbody>
    ${list.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.cls)}</td><td>★ ${s.stars}</td><td>${s.solved} / ${SCENARIOS.length}</td><td>${s.quizCorrect}</td><td><b>${s.total}</b></td><td class="muted">${dt(s.lastLogin)}</td>
      <td><button class="t-btn sm" data-act="det" data-id="${s.id}">Ergebnisse</button> <button class="t-btn sm" data-act="pw" data-id="${s.id}">Passwort</button> <button class="t-btn sm warn" data-act="del" data-id="${s.id}">Löschen</button></td></tr>`).join('')}
    </tbody></table>` : '<p class="muted">Noch niemand registriert.</p>';
  $('#students').querySelectorAll('button').forEach(b => b.onclick = async () => {
    const s = list.find(x => x.id === +b.dataset.id);
    try {
      if (b.dataset.act === 'pw') { const p = prompt(`Neues Passwort für ${s.name} (mind. 4 Zeichen):`); if (!p) return; await api(`admin/students/${s.id}/password`, { password: p }); toast(`Passwort für ${s.name} gesetzt.`); }
      if (b.dataset.act === 'del') { if (!confirm(`${s.name} (${s.cls}) mit allen Ergebnissen löschen?`)) return; await api('admin/students/' + s.id, null, 'DELETE'); await loadStudents(); await loadClasses(); }
      if (b.dataset.act === 'det') showAttempts(s);
    } catch (er) { toast(er.message, 'warn'); }
  });
}
async function showAttempts(s) {
  const d = await api(`admin/students/${s.id}/attempts`);
  $('#dm-title').textContent = `${s.name} · ${s.cls}`;
  $('#dm-body').innerHTML = `<h3 style="margin:6px 0">Szenarien</h3>${d.scenarios.length ? `<table class="t"><thead><tr><th>Szenario</th><th>gestartet</th><th>Status</th><th>Sterne</th><th>Zeit</th><th>Starts</th><th>Hinweise</th><th></th></tr></thead><tbody>
    ${d.scenarios.map(a => `<tr><td>${esc(scenTitle(a.scenario))}${a.actual ? ` <span class="muted">(${esc(scenTitle(a.actual))})</span>` : ''}</td><td class="muted">${dt(a.started)}</td>
      <td>${a.solved ? (a.valid ? '✓ gelöst' : '⚠ zu schnell') : 'offen'}${a.solution ? ' · Lösung angesehen' : ''}</td><td>${a.solved ? '★'.repeat(a.stars) || '0' : ''}</td><td>${a.solved ? fmtTime(a.duration) : ''}</td><td>${a.boots}</td><td>${a.hints}</td>
      <td><button class="t-btn sm warn" data-a="${a.id}">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">keine</p>'}
    <h3 style="margin:16px 0 6px">Quiz</h3>${d.quiz.length ? `<table class="t"><thead><tr><th>Thema</th><th>Datum</th><th>Ergebnis</th><th>Zeit</th><th></th></tr></thead><tbody>
    ${d.quiz.map(q => `<tr><td>${esc(q.topic)}</td><td class="muted">${dt(q.started)}</td><td>${q.finished ? `${q.correct} / ${q.total}` : 'abgebrochen'}</td><td>${q.finished ? fmtTime(q.duration) : ''}</td><td><button class="t-btn sm warn" data-q="${q.id}">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">keine</p>'}
    <p class="muted" style="margin-top:10px">Mit ✕ lassen sich einzelne Versuche löschen (z. B. bei Schummelverdacht).</p>`;
  $('#detail-modal').hidden = false;
  $('#dm-body').querySelectorAll('[data-a],[data-q]').forEach(b => b.onclick = async () => {
    if (!confirm('Diesen Versuch löschen?')) return;
    await api(b.dataset.a ? 'admin/attempts/' + b.dataset.a : 'admin/quiz/' + b.dataset.q, null, 'DELETE'); showAttempts(s); loadStudents();
  });
}
$('#dm-close').onclick = () => $('#detail-modal').hidden = true;

// ---------------------------------------------------------------- Beamer
const TABS = ['total', 'scen', 'quiz', 'rec'];
let bTab = 0, bPaused = false, bTimer = null, bRefresh = null, bData = null;
$('#open-beamer').onclick = async () => {
  $('#beamer').hidden = false; try { await document.documentElement.requestFullscreen(); } catch { }
  await loadBeamer(); renderBeamer();
  clearInterval(bTimer); clearInterval(bRefresh);
  bTimer = setInterval(() => { if (!bPaused) { bTab = (bTab + 1) % TABS.length; renderBeamer(); } }, 15000);
  bRefresh = setInterval(async () => { await loadBeamer(); renderBeamer(); }, 10000);
};
$('#b-close').onclick = () => { $('#beamer').hidden = true; clearInterval(bTimer); clearInterval(bRefresh); if (document.fullscreenElement) document.exitFullscreen(); };
$('#b-pause').onclick = () => { bPaused = !bPaused; $('#b-pause').textContent = bPaused ? '▶' : '⏸'; };
$('#b-scope').onchange = async () => { await loadBeamer(); renderBeamer(); };
document.querySelectorAll('#b-tabs span').forEach((s, i) => s.onclick = () => { bTab = i; renderBeamer(); });
async function loadBeamer() {
  const [scope, year] = ($('#b-scope').value || '').split('|');
  const qs = new URLSearchParams(scope === 'all' ? { scope: 'all', year } : { scope: 'class', classId: scope, year });
  bData = await api('leaderboard?' + qs);
  $('#b-sub').textContent = $('#b-scope').selectedOptions[0]?.textContent || '';
}
function renderBeamer() {
  if (!bData) return;
  const t = TABS[bTab];
  document.querySelectorAll('#b-tabs span').forEach((s, i) => s.classList.toggle('on', i === bTab));
  const all = $('#b-scope').value.startsWith('all');
  $('#b-body').innerHTML = t === 'rec' ? recordsHTML(bData) : boardTable({ ...bData, me: null }, t, { limit: 12, showCls: all });
}

boot();
