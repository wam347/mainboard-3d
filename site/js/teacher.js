// Lehrer-Ansicht: Konten, Klassen, Schüler, Wettkampf, Export, Beamer
import { SCENARIOS } from './sim.js';
import { STAGES, ALL as STAGE_ALL } from './stages.js';
import { TASKS } from './tasks.js';
import { protoHTML, OS_ORDERS } from './osinstall.js';
import { boardTable, recordsHTML, fmtTime, loadBadgeDefs, badgeIcon } from './online.js';
import { evaluate, SLOTS, specLine } from './konfig-rules.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const scenTitle = (id) => SCENARIOS.find(s => s.id === id)?.title || id;
const dt = (t) => t ? new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–';
const STATUS = { lobby: 'Warteraum', running: 'läuft', finished: 'beendet', cancelled: 'abgebrochen' };
let toastT;
function toast(m, k = 'info') { const t = $('#toast'); t.textContent = m; t.className = 'toast show ' + k; clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3500); }
async function api(path, body, method) {
  const r = await fetch('api/' + path, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  let d = null; try { d = await r.json(); } catch { }
  if (!r.ok) throw new Error(d?.error || 'Fehler ' + r.status);
  return d;
}
function schoolYear() { const d = new Date(), y = d.getFullYear(); return d.getMonth() >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`; }

let me = null, classes = [], teachers = [];
async function boot() {
  let r;
  try { r = await api('admin/me'); } catch { document.body.innerHTML = '<div class="t-wrap"><h1>Die Lehrer-Ansicht braucht den Server (Docker-Version).</h1></div>'; return; }
  me = r.teacher;
  $('#t-login').hidden = !!me; $('#t-main').hidden = !me; $('#t-logout').hidden = !me; $('#pw-change').hidden = !me;
  if (!me) return;
  $('#t-who').textContent = `Angemeldet: ${me.name} (${me.username})${me.isAdmin ? ' · Administrator' : ''}`;
  $('#pw-warn').hidden = !me.mustChange;
  $('#teachers-card').hidden = !me.isAdmin; $('#backup-card').hidden = !me.isAdmin;
  $('#f-class').year.value = schoolYear();
  $('#comp-scen').innerHTML = SCENARIOS.map(s => `<option value="${s.id}" ${s.id === 'mystery' ? 'selected' : ''}>${esc(s.title)}</option>`).join('');
  renderTaskPicker();
  if (me.isAdmin) { await loadTeachers(); loadBackups(); }
  await loadClasses();
  loadPath(); loadAnalysis(); loadOs();
  await loadBadgeDefs();
  await loadStudents();
  await loadTeams();
  await initKonfigAdmin();
  await loadComps();
}
$('#f-login').onsubmit = async (e) => { e.preventDefault(); try { await api('admin/login', { username: e.target.user.value, password: e.target.pw.value }); boot(); } catch (er) { $('#login-msg').textContent = er.message; } };
$('#t-logout').onclick = async () => { await api('admin/logout', {}); location.reload(); };
$('#f-pw').onsubmit = async (e) => { e.preventDefault(); try { await api('admin/password', { password: e.target.pw.value }); $('#pw-warn').hidden = true; toast('Passwort geändert.'); } catch (er) { toast(er.message, 'warn'); } };
$('#pw-change').onclick = async () => { const p = prompt('Neues Passwort (mind. 6 Zeichen):'); if (!p) return; try { await api('admin/password', { password: p }); $('#pw-warn').hidden = true; toast('Passwort geändert.'); } catch (er) { toast(er.message, 'warn'); } };

// ---------------------------------------------------------------- Lehrkräfte (Admin)
$('#f-teacher').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  const send = (force) => api('admin/teachers', { name: f.name.value, username: f.username.value, password: f.pw.value, isAdmin: f.adm.checked, force });
  try {
    try { await send(false); } catch (er) { if (/Eine Lehrkraft/.test(er.message) && confirm(er.message + '\n\nTrotzdem ein weiteres Konto anlegen (z. B. Namensgleichheit)?')) await send(true); else throw er; }
    formMsg(f, 'ft-msg').textContent = ''; toast(`Konto „${f.username.value}“ angelegt. Bitte Benutzername und Start-Passwort weitergeben.`); f.reset(); await loadTeachers(); }
  catch (er) { toast(er.message, 'warn'); }
};
async function loadTeachers() {
  teachers = await api('admin/teachers');
  $('#teachers').innerHTML = `<table class="t"><thead><tr><th>Name</th><th>Benutzername</th><th>Rolle</th><th>Klassen (eigene / berechtigt)</th><th></th></tr></thead><tbody>
    ${teachers.map(t => `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.username)}</td><td>${t.is_admin ? 'Administrator' : 'Lehrkraft'}</td><td>${t.classes} / ${t.shared}</td>
      <td>${t.id === me.id ? '<span class="muted">(du)</span>' : `<button class="t-btn sm" data-act="pw" data-id="${t.id}">Passwort zurücksetzen</button> <button class="t-btn sm" data-act="adm" data-id="${t.id}">${t.is_admin ? 'Admin entziehen' : 'zum Admin machen'}</button> <button class="t-btn sm warn" data-act="del" data-id="${t.id}">Löschen</button>`}</td></tr>`).join('')}
    </tbody></table><p class="muted" style="margin-top:8px">Jede Lehrkraft sieht nur ihre eigenen Klassen. Administratoren sehen alles und können Klassen einer anderen Lehrkraft zuweisen. Beim Löschen einer Lehrkraft gehen ihre Klassen an dich über.</p>`;
  $('#teachers').querySelectorAll('button').forEach(b => b.onclick = async () => {
    const t = teachers.find(x => x.id === +b.dataset.id);
    try {
      if (b.dataset.act === 'pw') { const p = prompt(`Neues Start-Passwort für ${t.name} (mind. 6 Zeichen). Beim nächsten Anmelden wird zum Ändern aufgefordert:`); if (!p) return; await api(`admin/teachers/${t.id}/password`, { password: p }); toast('Passwort gesetzt.'); }
      if (b.dataset.act === 'adm') await api('admin/teachers/' + t.id, { isAdmin: !t.is_admin }, 'PATCH');
      if (b.dataset.act === 'del') { if (!confirm(`Konto von ${t.name} löschen? Die ${t.classes} Klasse(n) gehen an dich über.`)) return; await api('admin/teachers/' + t.id, null, 'DELETE'); await loadClasses(); }
      await loadTeachers();
    } catch (er) { toast(er.message, 'warn'); }
  });
}

// ---------------------------------------------------------------- Klassen
const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
function formMsg(form, id) { let m = form.querySelector('#' + id); if (!m) { m = document.createElement('div'); m.id = id; m.className = 'form-msg'; form.appendChild(m); } return m; }
const checkClass = debounce(async () => {
  const f = $('#f-class'), m = formMsg(f, 'fc-msg'), btn = f.querySelector('button');
  const name = f.name.value.trim(), year = f.year.value.trim();
  if (!name || !/^\d{4}\/\d{4}$/.test(year)) { m.textContent = ''; btn.disabled = false; return; }
  const r = await api(`admin/check/class?name=${encodeURIComponent(name)}&year=${encodeURIComponent(year)}`);
  btn.disabled = r.exists;
  m.className = 'form-msg' + (r.exists ? ' bad' : ' good');
  m.textContent = r.exists ? (r.mine ? `⚠ „${r.name}“ (${year}) gibt es schon in deiner Liste.` : `⚠ „${r.name}“ (${year}) gibt es schon – angelegt von ${r.owner || 'einer anderen Lehrkraft'}. Lass dich dort als Berechtigte(r) eintragen.`) : '✓ Name ist frei.';
});
$('#f-class').name.oninput = checkClass; $('#f-class').year.oninput = checkClass;
const checkTeacher = debounce(async () => {
  const f = $('#f-teacher'), m = formMsg(f, 'ft-msg');
  const u = f.username.value.trim(), n = f.name.value.trim(); if (!u && !n) { m.textContent = ''; return; }
  const r = await api(`admin/check/teacher?username=${encodeURIComponent(u)}&name=${encodeURIComponent(n)}`);
  const msgs = []; if (r.username) msgs.push(`⚠ Benutzername „${r.username.username}“ ist vergeben (${r.username.name}).`); if (r.name) msgs.push(`⚠ „${r.name.name}“ hat schon ein Konto (${r.name.username}).`);
  f.querySelector('button').disabled = !!r.username;
  m.className = 'form-msg' + (msgs.length ? ' bad' : ' good'); m.textContent = msgs.join(' ') || (u ? '✓ Benutzername ist frei.' : '');
});
$('#f-teacher').name.oninput = checkTeacher; $('#f-teacher').username.oninput = checkTeacher;
$('#f-class').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  try { const r = await api('admin/classes', { name: f.name.value, year: f.year.value }); toast(`Klasse angelegt – Code: ${r.code}`); f.name.value = ''; formMsg(f, 'fc-msg').textContent = ''; await loadClasses(); await loadStudents(); } catch (er) { toast(er.message, 'warn'); formMsg(f, 'fc-msg').className = 'form-msg bad'; formMsg(f, 'fc-msg').textContent = er.message; }
};
let teacherNames = [];
async function loadClasses() {
  [classes, teacherNames] = await Promise.all([api('admin/classes'), api('admin/teacher-names')]);
  const nk = (c) => c.year + '|' + c.name.toLocaleLowerCase('de').replace(/[\s._-]+/g, '');
  const seen = new Set(), dupKeys = new Set(); classes.forEach(c => { const k = nk(c); if (seen.has(k)) dupKeys.add(k); seen.add(k); });
  const sharedCell = (c) => `<td class="shared">${c.isOwner ? '' : `<div class="muted" style="font-size:12px">gehört: ${esc(c.owner || '–')}</div>`}
      ${c.shared.map(t => `<span class="chip">${esc(t.name)}${c.isOwner || t.id === me.id ? ` <button class="x" data-unshare="${c.id}" data-tid="${t.id}" title="${t.id === me.id ? 'Mich aus dieser Klasse austragen' : 'Berechtigung entfernen'}">✕</button>` : ''}</span>`).join('')}
      ${c.isOwner ? `<select class="t-sel sm" data-share="${c.id}"><option value="">+ Lehrkraft …</option>${teacherNames.filter(t => t.id !== c.teacher_id && !c.shared.some(x => x.id === t.id)).map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>` : ''}</td>`;
  const stageCell = (c) => `<td><select class="t-sel" data-stage="${c.id}" title="Bis zu dieser Stufe ist alles freigeschaltet, der Rest erscheint mit Schloss.">
      <option value="${STAGE_ALL}" ${+c.stage >= STAGE_ALL ? 'selected' : ''}>🔓 alles frei</option>
      ${STAGES.map(st => `<option value="${st.n}" ${+c.stage === st.n ? 'selected' : ''}>${st.n} · ${esc(st.title)} (${esc(st.ref)})</option>`).join('')}</select></td>`;
  const ownerCell = (c) => me.isAdmin ? `<td><select class="t-sel" data-owner="${c.id}">${teachers.map(t => `<option value="${t.id}" ${t.id === c.teacher_id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></td>` : '';
  $('#classes').innerHTML = classes.length ? `<table class="t"><thead><tr><th>Klasse</th><th>Schuljahr</th><th>Klassencode</th><th>Schüler</th><th>Unterrichtsstand</th>${me.isAdmin ? '<th>Lehrkraft</th>' : ''}<th>Berechtigte</th><th>Registrierung</th><th></th></tr></thead><tbody>
    ${classes.map(c => `<tr class="${c.active ? '' : 'off'}"><td><b>${esc(c.name)}</b>${dupKeys.has(nk(c)) ? ' <span class="bad" title="Diese Klasse gibt es im selben Schuljahr mehrfach – bitte zusammenführen oder eine löschen.">⚠ doppelt</span>' : ''}</td><td>${esc(c.year)}</td><td class="code">${esc(c.code)}</td><td>${c.students}</td>${stageCell(c)}${ownerCell(c)}${sharedCell(c)}
      <td><button class="t-btn sm" data-act="toggle" data-id="${c.id}">${c.active ? '✓ offen' : '✕ geschlossen'}</button></td>
      <td><button class="t-btn sm" data-act="code" data-id="${c.id}">Neuer Code</button> <button class="t-btn sm" data-act="rename" data-id="${c.id}">Umbenennen</button> ${c.isOwner ? `<button class="t-btn sm warn" data-act="del" data-id="${c.id}">Löschen</button>` : ''}</td></tr>`).join('')}
    </tbody></table><p class="muted" style="margin-top:8px">„Berechtigte“: weitere Lehrkräfte, die die Klasse ebenfalls sehen und betreuen (Schüler, Teams, Wettkämpfe, Auswertungen). Eintragen und löschen kann nur die Lehrkraft, der die Klasse gehört, oder ein Administrator. „Geschlossen“: Die Klasse erscheint nicht mehr bei Anmeldung und Registrierung (z. B. nach Schuljahresende). Die Ergebnisse bleiben erhalten.</p>` : '<p class="muted">Noch keine Klasse angelegt.</p>';
  $('#classes').querySelectorAll('[data-stage]').forEach(sel => sel.onchange = async () => {
    try { await api(`admin/classes/${sel.dataset.stage}/stage`, { stage: +sel.value }, 'PATCH'); toast(+sel.value >= STAGE_ALL ? 'Für die Klasse ist jetzt alles freigeschaltet.' : `Freigeschaltet bis Stufe ${sel.value}.`); const c = classes.find(x => x.id === +sel.dataset.stage); if (c) c.stage = +sel.value; } catch (er) { toast(er.message, 'warn'); }
  });
  $('#classes').querySelectorAll('[data-share]').forEach(sel => sel.onchange = async () => {
    if (!sel.value) return;
    try { const r = await api(`admin/classes/${sel.dataset.share}/teachers`, { teacherId: +sel.value }); toast(`${r.name} ist jetzt berechtigt.`); await loadClasses(); } catch (er) { toast(er.message, 'warn'); sel.value = ''; }
  });
  $('#classes').querySelectorAll('[data-unshare]').forEach(b => b.onclick = async (e) => {
    e.stopPropagation(); const self = +b.dataset.tid === me.id;
    if (!confirm(self ? 'Dich aus dieser Klasse austragen? Du siehst sie danach nicht mehr.' : 'Berechtigung entfernen?')) return;
    try { await api(`admin/classes/${b.dataset.unshare}/teachers/${b.dataset.tid}`, null, 'DELETE'); await loadClasses(); await loadStudents(); } catch (er) { toast(er.message, 'warn'); }
  });
  $('#classes').querySelectorAll('button[data-act]').forEach(b => b.onclick = async () => {
    const c = classes.find(x => x.id === +b.dataset.id);
    try {
      if (b.dataset.act === 'toggle') await api('admin/classes/' + c.id, { active: !c.active }, 'PATCH');
      if (b.dataset.act === 'code') { if (!confirm('Neuen Code erzeugen? Der alte Code funktioniert dann nicht mehr.')) return; await api('admin/classes/' + c.id, { newCode: true }, 'PATCH'); }
      if (b.dataset.act === 'rename') { const n = prompt('Neuer Name:', c.name); if (!n) return; const y = prompt('Schuljahr:', c.year); await api('admin/classes/' + c.id, { name: n, year: y || c.year }, 'PATCH'); }
      if (b.dataset.act === 'del') { if (prompt(`Die Klasse „${c.name}“ mit ${c.students} Schüler(n) und allen Ergebnissen endgültig löschen? Zum Bestätigen den Klassennamen eingeben:`) !== c.name) return; await api('admin/classes/' + c.id, null, 'DELETE'); }
      await loadClasses(); await loadStudents();
    } catch (er) { toast(er.message, 'warn'); }
  });
  $('#classes').querySelectorAll('[data-owner]').forEach(s => s.onchange = async () => { try { await api('admin/classes/' + s.dataset.owner, { teacherId: +s.value }, 'PATCH'); toast('Lehrkraft zugewiesen.'); if (me.isAdmin) loadTeachers(); } catch (er) { toast(er.message, 'warn'); } });
  const cur = $('#st-class').value;
  $('#st-class').innerHTML = `<option value="">Alle ${me.isAdmin ? '' : 'meine '}Klassen</option>` + classes.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.year)})</option>`).join('');
  $('#st-class').value = cur;
  $('#b-scope').innerHTML = [...new Set(classes.map(c => c.year))].map(y => `<option value="all|${y}">Alle Klassen ${y}</option>`).join('') + classes.map(c => `<option value="${c.id}|${c.year}">${esc(c.name)} (${esc(c.year)})</option>`).join('');
  $('#comp-classes').innerHTML = classes.filter(c => c.active).map(c => `<label><input type="checkbox" value="${c.id}"> ${esc(c.name)}</label>`).join('') || '<span class="muted">keine offene Klasse</span>';
}

// ---------------------------------------------------------------- Schüler
$('#st-class').onchange = () => { loadStudents(); loadPath(); loadAnalysis(); loadOs(); };
async function loadStudents() {
  const cid = $('#st-class').value;
  $('#csv').href = 'api/admin/export.csv' + (cid ? '?classId=' + cid : '');
  const list = (await api('admin/students' + (cid ? '?classId=' + cid : ''))).sort((a, b) => b.total - a.total);
  const allTeams = await api('admin/teams');
  $('#students').innerHTML = list.length ? `<table class="t"><thead><tr><th>Name</th><th>Klasse</th><th>Sterne</th><th>gelöst</th><th>Quiz richtig</th><th>Punkte</th><th>Abzeichen</th><th>Team</th><th>letzte Anmeldung</th><th></th></tr></thead><tbody>
    ${list.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.cls)}</td><td>★ ${s.stars}</td><td>${s.solved} / ${SCENARIOS.length}</td><td>${s.quizCorrect}</td><td><b>${s.total}</b></td><td>${(s.badges || []).map(id => badgeIcon(id)).filter(Boolean).map(b => `<span title="${esc(b.name)}: ${esc(b.desc)}">${b.icon}</span>`).join('') || '<span class="muted">–</span>'}</td>
      <td><select class="t-sel sm" data-team="${s.id}"><option value="">–</option>${allTeams.filter(t => t.classId === s.classId).map(t => `<option value="${t.id}" ${t.id === s.teamId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></td><td class="muted">${dt(s.lastLogin)}</td>
      <td><button class="t-btn sm" data-act="det" data-id="${s.id}">Ergebnisse</button> <button class="t-btn sm" data-act="pw" data-id="${s.id}">Passwort</button> <button class="t-btn sm warn" data-act="del" data-id="${s.id}">Löschen</button></td></tr>`).join('')}
    </tbody></table>` : '<p class="muted">Noch niemand registriert.</p>';
  $('#students').querySelectorAll('[data-team]').forEach(sel => sel.onchange = async () => { try { await api(`admin/students/${sel.dataset.team}/team`, { teamId: sel.value ? +sel.value : null }); toast('Team gespeichert.'); loadTeams(); } catch (e) { toast(e.message, 'warn'); } });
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
    ${d.scenarios.map(a => `<tr><td>${a.comp_id ? '🏁 ' : ''}${esc(scenTitle(a.scenario))}${a.actual ? ` <span class="muted">(${esc(scenTitle(a.actual))})</span>` : ''}</td><td class="muted">${dt(a.started)}</td>
      <td>${a.solved ? (a.valid ? '✓ gelöst' : '⚠ zu schnell') : 'offen'}${a.solution ? ' · Lösung angesehen' : ''}</td><td>${a.solved ? '★'.repeat(a.stars) || '0' : ''}</td><td>${a.solved ? fmtTime(a.duration) : ''}</td><td>${a.boots}</td><td>${a.hints}</td>
      <td><button class="t-btn sm warn" data-a="${a.id}">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">keine</p>'}
    <h3 style="margin:16px 0 6px">Quiz</h3>${d.quiz.length ? `<table class="t"><thead><tr><th>Thema</th><th>Datum</th><th>Ergebnis</th><th>Zeit</th><th></th></tr></thead><tbody>
    ${d.quiz.map(q => `<tr><td>${esc(q.topic)}</td><td class="muted">${dt(q.started)}</td><td>${q.finished ? `${q.correct} / ${q.total}` : 'abgebrochen'}</td><td>${q.finished ? fmtTime(q.duration) : ''}</td><td><button class="t-btn sm warn" data-q="${q.id}">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">keine</p>'}
    <p class="muted" style="margin-top:10px">🏁 = im Wettkampf gespielt. Mit ✕ lassen sich einzelne Versuche löschen (z. B. bei Schummelverdacht).</p>`;
  $('#detail-modal').hidden = false;
  $('#dm-body').querySelectorAll('[data-a],[data-q]').forEach(b => b.onclick = async () => {
    if (!confirm('Diesen Versuch löschen?')) return;
    await api(b.dataset.a ? 'admin/attempts/' + b.dataset.a : 'admin/quiz/' + b.dataset.q, null, 'DELETE'); showAttempts(s); loadStudents();
  });
}
$('#dm-close').onclick = () => $('#detail-modal').hidden = true;

// ---------------------------------------------------------------- Wettkampf & Prüfung
let comps = [], liveId = null, live = null, offset = 0, liveTimer = null;
let examPick = [];
function renderTaskPicker() {
  $('#exam-tasks').innerHTML = SCENARIOS.map(sc => { const i = examPick.indexOf(sc.id); return `<label class="${i >= 0 ? 'on' : ''}" data-t="${sc.id}">${i >= 0 ? `<span class="ord">${i + 1}</span>` : ''}${esc(sc.title)}</label>`; }).join('');
  $('#exam-tasks').classList.add('exam-tasks-sel');
  $('#exam-tasks').querySelectorAll('label').forEach(l => l.onclick = (e) => { e.preventDefault(); const id = l.dataset.t; const i = examPick.indexOf(id); if (i >= 0) examPick.splice(i, 1); else examPick.push(id); renderTaskPicker(); });
}
$('#comp-kind').onchange = (e) => { const ex = e.target.value === 'exam'; $('#f-comp').classList.toggle('exam', ex); $('#comp-card').classList.toggle('exam', ex); if (ex) { $('#f-comp').limit.value = '30'; } };
$('#f-comp').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  const classIds = [...document.querySelectorAll('#comp-classes input:checked')].map(i => +i.value);
  const kind = f.kind.value;
  try {
    const r = await api('admin/comps', { kind, title: f.title.value, scenario: f.scenario.value, tasks: examPick, timeLimit: +f.limit.value, hints: f.hints.checked, teams: f.teams.checked, lexikon: f.lexikon.checked, solvePts: +f.solvePts.value, reportPts: +f.reportPts.value, classIds });
    toast(kind === 'exam' ? 'Warteraum der Prüfung ist offen.' : 'Warteraum ist offen. Die Schüler sehen den Wettkampf jetzt im 3D-Modell.');
    liveId = r.id; await loadComps(); openLive();
  } catch (er) { toast(er.message, 'warn'); }
};
async function loadComps() {
  comps = await api('admin/comps');
  const act = comps.find(c => c.status === 'lobby' || c.status === 'running');
  if (act && !liveId) liveId = act.id;
  $('#comp-list').innerHTML = comps.length ? `<h3 style="margin:16px 0 6px;font-size:15px">Letzte Wettkämpfe</h3><table class="t"><thead><tr><th>Titel</th><th>Szenario</th><th>Klassen</th><th>Teilnehmer</th><th>Status</th><th>Datum</th><th></th></tr></thead><tbody>
    ${comps.map(c => `<tr><td>${c.kind === 'exam' ? '📝' : '🏁'} <b>${esc(c.title)}</b></td><td>${c.kind === 'exam' ? `${c.tasks} Aufgaben` : esc(scenTitle(c.scenario)) + (c.actual ? ` <span class="muted">(${esc(scenTitle(c.actual))})</span>` : '')}</td><td>${esc(c.classes.join(', '))}</td><td>${c.count}</td>
      <td><span class="pill ${c.status}">${STATUS[c.status]}</span></td><td class="muted">${dt(c.started || c.ended)}</td>
      <td><button class="t-btn sm" data-open="${c.id}">Anzeigen</button> ${['finished', 'cancelled'].includes(c.status) ? `<button class="t-btn sm warn" data-del="${c.id}">✕</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '';
  $('#comp-list').querySelectorAll('[data-open]').forEach(b => b.onclick = () => { liveId = +b.dataset.open; refreshLive(); });
  $('#comp-list').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Wettkampf aus der Liste löschen? Die Versuche der Schüler bleiben erhalten.')) return; await api('admin/comps/' + b.dataset.del, null, 'DELETE'); if (liveId === +b.dataset.del) { liveId = null; live = null; renderLive(); } loadComps(); });
  if (liveId) refreshLive(); else renderLive();
}
async function refreshLive() {
  if (!liveId) return;
  try { live = await api('admin/comps/' + liveId); offset = live.now - Date.now(); } catch { live = null; }
  renderLive(); if (!$('#cbeam').hidden) renderBeam();
  clearTimeout(liveTimer);
  if (live && ['lobby', 'running'].includes(live.comp.status)) liveTimer = setTimeout(refreshLive, 2000);
  else if (live) loadCompsQuiet();
}
async function loadCompsQuiet() { comps = await api('admin/comps'); }
const sNow = () => Date.now() + offset;
function clock(c) {
  if (c.status === 'lobby') return '';
  if (c.status === 'running') {
    const el = sNow() - c.started;
    if (el < 0) return `Start in ${Math.ceil(-el / 1000)}`;
    if (c.timeLimit) { const rest = c.timeLimit * 60e3 - el; return rest > 0 ? fmtClock(rest) : '0:00'; }
    return fmtClock(el);
  }
  return 'Ende';
}
const fmtClock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function rowStatus(r, c) {
  if (r.solved) return `<span class="st">${'★'.repeat(r.stars)}</span> <span class="tm">${fmtClock(r.time)}</span>`;
  if (r.late) return '<span class="muted">zu spät gelöst</span>';
  if (c.status === 'lobby') return '<span class="muted">wartet</span>';
  if (c.status === 'finished' || c.status === 'cancelled') return '<span class="muted">nicht geschafft</span>';
  return r.playing ? `<span class="muted">sucht … (Starts: ${r.boots})</span>` : '<span class="muted">noch nicht gestartet</span>';
}
function renderLive() {
  const box = $('#comp-live');
  if (!live) { box.innerHTML = ''; return; }
  const c = live.comp, b = live.board;
  if (c.kind === 'exam') return renderExamLive(box, c, b);
  box.innerHTML = `<div class="live-box"><h3>🏁 ${esc(c.title)} <span class="pill ${c.status}">${STATUS[c.status]}</span> <span class="muted">${esc(scenTitle(c.scenario))}${c.actual ? ' → ' + esc(scenTitle(c.actual)) : ''} · ${esc(c.classes.join(', '))} · ${c.timeLimit ? c.timeLimit + ' min' : 'ohne Zeitlimit'} · Hinweise ${c.hints ? 'erlaubt' : 'aus'}</span>
    <span class="sp"></span><b id="live-clock" style="font-family:Consolas,monospace;font-size:20px">${clock(c)}</b></h3>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      ${c.status === 'lobby' ? '<button class="t-btn pri" id="lv-start">▶ Start! (alle gleichzeitig)</button>' : ''}
      ${['lobby', 'running'].includes(c.status) ? '<button class="t-btn" id="lv-end">■ Beenden</button><button class="t-btn warn" id="lv-cancel">Abbrechen</button>' : ''}
      <button class="t-btn" id="lv-beam">📽 Auf den Beamer</button>
    </div>
    ${live.teams?.length ? `<h4 style="margin:4px 0 6px">👥 Team-Wertung</h4><table class="t" style="margin-bottom:12px"><thead><tr><th>Platz</th><th>Team</th><th>geschafft</th><th>Ø Zeit</th></tr></thead><tbody>${live.teams.map(t => `<tr><td>${t.rank ? (['🥇', '🥈', '🥉'][t.rank - 1] || t.rank + '.') : ''}</td><td><b>${esc(t.name)}</b> <span class="muted">${esc(t.cls)}</span></td><td>${t.solved} / ${t.members}</td><td>${t.avgTime != null ? fmtClock(t.avgTime) : '–'}</td></tr>`).join('')}</tbody></table>` : ''}
    ${b.length ? `<table class="t"><thead><tr><th>Platz</th><th>Name</th><th>Klasse</th><th>Ergebnis</th><th>Hinweise</th></tr></thead><tbody>${b.map(r => `<tr><td>${r.rank ? (['🥇', '🥈', '🥉'][r.rank - 1] || r.rank + '.') : ''}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.cls)}</td><td>${rowStatus(r, c)}</td><td>${r.hints}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Noch niemand im Warteraum. Die Schüler müssen im 3D-Modell angemeldet sein.</p>'}</div>`;
  $('#lv-start') && ($('#lv-start').onclick = () => compAction('start'));
  $('#lv-end') && ($('#lv-end').onclick = () => { if (confirm('Wettkampf jetzt beenden?')) compAction('end'); });
  $('#lv-cancel') && ($('#lv-cancel').onclick = () => { if (confirm('Wettkampf abbrechen? Er wird nicht gewertet.')) compAction('cancel'); });
  $('#lv-beam').onclick = openBeam;
}
async function compAction(a) { try { await api(`admin/comps/${liveId}/${a}`, {}); await refreshLive(); loadComps(); } catch (er) { toast(er.message, 'warn'); } }
function openLive() { refreshLive(); }
setInterval(() => { if (live) { const el = $('#live-clock'); if (el) el.textContent = clock(live.comp); if (!$('#cbeam').hidden) { $('#cb-clock').textContent = clock(live.comp); beamCountdown(); } } }, 250);

// Wettkampf-Beamer
function openBeam() { $('#cbeam').hidden = false; try { document.documentElement.requestFullscreen(); } catch { } renderBeam(); }
$('#cb-close').onclick = () => { $('#cbeam').hidden = true; if (document.fullscreenElement) document.exitFullscreen(); };
$('#cb-start').onclick = () => compAction('start');
$('#cb-end').onclick = () => { if (confirm('Wettkampf jetzt beenden?')) compAction('end'); };
function beamCountdown() {
  const c = live?.comp; const el = $('#cb-count');
  if (el && c?.status === 'running') { const d = c.started - sNow(); if (d > 0) el.textContent = Math.ceil(d / 1000); else renderBeam(); }
}
function renderBeam() {
  if (!live) return;
  const c = live.comp, b = live.board;
  $('#cb-title').textContent = '🏁 ' + c.title;
  $('#cb-clock').textContent = clock(c);
  $('#cb-clock').classList.toggle('warn', c.status === 'running' && c.timeLimit && c.timeLimit * 60e3 - (sNow() - c.started) < 60e3);
  $('#cb-start').hidden = c.status !== 'lobby'; $('#cb-end').hidden = c.status !== 'running';
  const done = b.filter(r => r.solved).length;
  $('#cb-sub').textContent = c.status === 'lobby' ? `Szenario: ${c.mystery ? 'Überraschung' : scenTitle(c.scenario)} · ${c.timeLimit ? c.timeLimit + ' Minuten' : 'ohne Zeitlimit'} · Hinweise ${c.hints ? 'erlaubt' : 'nicht erlaubt'}`
    : `${c.mystery ? 'Überraschungsfehler' : scenTitle(c.scenario)} · ${done} von ${b.length} geschafft`;
  const body = $('#cb-body');
  if (c.status === 'lobby') { body.innerHTML = `<div class="cb-wait">Im Warteraum: ${b.length} – meldet euch im 3D-Modell an!</div><div class="cb-names">${b.map(r => `<span>${esc(r.name)}</span>`).join('')}</div>`; return; }
  if (c.status === 'running' && c.started > sNow()) { body.innerHTML = `<div class="cb-count" id="cb-count">${Math.ceil((c.started - sNow()) / 1000)}</div>`; return; }
  const ranked = b.filter(r => r.solved);
  const podium = ['finished'].includes(c.status) && ranked.length ? `<div class="podium">${[ranked[1], ranked[0], ranked[2]].map((r, i) => r ? `<div class="p${[2, 1, 3][i]}"><i>${['🥈', '🥇', '🥉'][i]}</i><b>${esc(r.name)}</b><span>${fmtClock(r.time)} · ${'★'.repeat(r.stars)}</span></div>` : '').join('')}</div>` : '';
  if (c.status === 'cancelled') { body.innerHTML = '<div class="cb-wait">Der Wettkampf wurde abgebrochen.</div>'; return; }
  const tb = live.teams?.length ? `<div class="cb-teams">${live.teams.slice(0, 8).map(t => `<div class="${t.rank === 1 ? 'lead' : ''}"><i>${t.rank ? (['🥇', '🥈', '🥉'][t.rank - 1] || t.rank + '.') : '·'}</i><b>${esc(t.name)}</b><span>${t.solved}/${t.members}${t.avgTime != null ? ' · Ø ' + fmtClock(t.avgTime) : ''}</span></div>`).join('')}</div>` : '';
  body.innerHTML = tb + podium + `<table class="cb"><tbody>${b.slice(0, 14).map(r => `<tr class="${r.solved ? 'done' : 'play'}"><td class="rk">${r.rank ? (['🥇', '🥈', '🥉'][r.rank - 1] || r.rank + '.') : ''}</td><td>${esc(r.name)}</td><td>${esc(r.cls)}</td><td>${rowStatus(r, c)}</td></tr>`).join('')}</tbody></table>`;
}

// ---------------------------------------------------------------- Ranglisten-Beamer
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


// ---------------------------------------------------------------- Prüfung: Live, Bewertung, Druck
const cellCls = { 'gelöst': 'ok', 'übersprungen': 'skip', aktiv: 'act', 'zu spät': 'late', offen: '' };
const cellSym = { 'gelöst': '✓', 'übersprungen': '⏭', aktiv: '…', 'zu spät': '⌛', offen: '·' };
function taskName(t) { return t.scenario === 'mystery' ? `Überraschung (${scenTitle(t.actual)})` : scenTitle(t.scenario); }
function renderExamLive(box, c, b) {
  const opt = c.options || {};
  box.innerHTML = `<div class="live-box" style="border-color:#38bdf866;background:#07141f"><h3>📝 ${esc(c.title)} <span class="pill ${c.status}">${STATUS[c.status]}</span>
    <span class="muted">${c.taskList.length} Aufgaben · ${esc(c.classes.join(', '))} · ${c.timeLimit ? c.timeLimit + ' min' : 'ohne Zeitlimit'} · Lexikon ${opt.lexikon ? 'erlaubt' : 'aus'} · Hinweise ${c.hints ? 'erlaubt' : 'aus'} · Lösung ${opt.solvePts} P., Bericht bis ${opt.reportPts} P.</span>
    <span class="sp"></span><b id="live-clock" style="font-family:Consolas,monospace;font-size:20px">${clock(c)}</b></h3>
    <div class="muted" style="margin-bottom:8px">Aufgaben: ${c.taskList.map((t, i) => `<b>A${i + 1}</b> ${esc(taskName(t))}`).join(' · ')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      ${c.status === 'lobby' ? '<button class="t-btn pri" id="lv-start">▶ Prüfung starten</button>' : ''}
      ${['lobby', 'running'].includes(c.status) ? '<button class="t-btn" id="lv-end">■ Beenden</button><button class="t-btn warn" id="lv-cancel">Abbrechen</button>' : ''}
      <a class="t-btn" href="api/admin/comps/${c.id}/export.csv">⬇ CSV</a>
      <button class="t-btn" id="lv-print">🖨 Protokolle drucken</button>
    </div>
    ${b.length ? `<table class="t"><thead><tr><th>Name</th><th>Klasse</th><th>Fortschritt</th><th>Aufgaben</th><th>Punkte</th><th></th></tr></thead><tbody>${b.map(r => `<tr>
      <td><b>${esc(r.name)}</b></td><td>${esc(r.cls)}</td><td>${r.finished ? '✓ fertig' : `${r.progress} / ${r.tasks.length}`}</td>
      <td>${r.tasks.map((t, i) => `<span class="tcell ${cellCls[t.state]}" title="A${i + 1}: ${esc(taskName(t))} – ${t.state}">${cellSym[t.state]}</span>`).join('')}</td>
      <td><b>${r.points}</b> / ${r.maxPoints}${r.graded ? '' : ' <span class="muted">(Berichte offen)</span>'}</td>
      <td><button class="t-btn sm" data-grade="${r.userId}">Bewerten</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Noch niemand im Warteraum. Die Schüler müssen im 3D-Modell angemeldet sein.</p>'}</div>`;
  $('#lv-start') && ($('#lv-start').onclick = () => compAction('start'));
  $('#lv-end') && ($('#lv-end').onclick = () => { if (confirm('Prüfung jetzt beenden? Schüler können danach nur noch offene Berichte (5 Minuten) abgeben.')) compAction('end'); });
  $('#lv-cancel') && ($('#lv-cancel').onclick = () => { if (confirm('Prüfung abbrechen?')) compAction('cancel'); });
  $('#lv-print').onclick = () => printExam(c, b);
  box.querySelectorAll('[data-grade]').forEach(btn => btn.onclick = () => gradeDialog(+btn.dataset.grade));
}
function gradeDialog(userId) {
  const c = live.comp, r = live.board.find(x => x.userId === userId); if (!r) return;
  const opt = c.options || {};
  $('#dm-title').textContent = `Bewerten: ${r.name} · ${r.cls} · ${r.points} / ${r.maxPoints} Punkte`;
  $('#dm-body').innerHTML = r.tasks.map((t, i) => `<div class="grade">
    <h4><span class="tcell ${cellCls[t.state]}">${cellSym[t.state]}</span> A${i + 1}: ${esc(taskName(t))} <span class="muted">${t.state}${t.time ? ' · ' + fmtTime(t.time) : ''}${t.boots != null ? ' · Starts: ' + t.boots : ''}${t.hints ? ' · Hinweise: ' + t.hints : ''}</span>
      <span class="sp"></span><b>${t.points ?? 0} P.</b></h4>
    ${t.report ? `<dl class="rep"><dt>Symptom</dt><dd>${esc(t.report.symptom) || '–'}</dd><dt>Diagnose</dt><dd>${esc(t.report.cause) || '–'}</dd><dt>Maßnahme</dt><dd>${esc(t.report.action) || '–'}</dd><dt>Test</dt><dd>${esc(t.report.result) || '–'}</dd></dl>` : '<p class="muted">Kein Bericht.</p>'}
    ${t.log?.length ? `<details><summary>Protokoll der Arbeitsschritte (${t.log.length})</summary><ol>${t.log.map(([sec, txt]) => `<li><span class="muted">${fmtTime(sec * 1000)}</span> ${esc(txt)}</li>`).join('')}</ol></details>` : ''}
    ${t.report ? `<div class="gform">Lösung: <b>${t.autoPts} P.</b> (automatisch) · Bericht: <input type="number" min="0" max="${opt.reportPts}" value="${t.report.points ?? ''}" data-pts="${t.report.id}" style="width:70px"> / ${opt.reportPts} P.
      <input data-cmt="${t.report.id}" value="${esc(t.report.comment || '')}" placeholder="Kommentar (optional)" style="flex:1;min-width:200px"><button class="t-btn sm pri" data-save="${t.report.id}">Speichern</button></div>` : ''}
  </div>`).join('');
  $('#detail-modal').hidden = false;
  $('#dm-body').querySelectorAll('[data-save]').forEach(b => b.onclick = async () => {
    const id = b.dataset.save;
    try { await api('admin/reports/' + id, { points: $(`[data-pts="${id}"]`).value, comment: $(`[data-cmt="${id}"]`).value }, 'PATCH'); toast('Bewertung gespeichert.'); await refreshLive(); gradeDialog(userId); } catch (er) { toast(er.message, 'warn'); }
  });
}
function printExam(c, b) {
  const opt = c.options || {};
  $('#print-area').innerHTML = b.map(r => `<div class="pp">
    <h1>Prüfungsprotokoll: ${esc(c.title)}</h1>
    <div class="muted">${esc(r.name)} · ${esc(r.cls)} · ${c.started ? new Date(c.started).toLocaleString('de-DE') : ''} · ${c.timeLimit ? c.timeLimit + ' min' : 'ohne Zeitlimit'}</div>
    <h2>Übersicht</h2>
    <table><tr><th>Aufgabe</th><th>Status</th><th>Zeit</th><th>Starts</th><th>Lösung</th><th>Bericht</th><th>Summe</th></tr>
    ${r.tasks.map((t, i) => `<tr><td>A${i + 1}: ${esc(taskName(t))}</td><td>${t.state}</td><td>${t.time ? fmtTime(t.time) : ''}</td><td>${t.boots ?? ''}</td><td>${t.autoPts ?? 0} / ${opt.solvePts}</td><td>${t.report?.points ?? '–'} / ${opt.reportPts}</td><td>${t.points ?? 0}</td></tr>`).join('')}
    <tr><th colspan="6">Gesamt</th><th>${r.points} / ${r.maxPoints}</th></tr></table>
    ${r.tasks.map((t, i) => t.report ? `<h2>A${i + 1}: Reparaturbericht</h2><table>
      <tr><th style="width:25%">Symptom</th><td>${esc(t.report.symptom)}</td></tr><tr><th>Diagnose</th><td>${esc(t.report.cause)}</td></tr>
      <tr><th>Maßnahme</th><td>${esc(t.report.action)}</td></tr><tr><th>Test</th><td>${esc(t.report.result)}</td></tr>${t.report.comment ? `<tr><th>Kommentar</th><td>${esc(t.report.comment)}</td></tr>` : ''}</table>` : '').join('')}
  </div>`).join('');
  try { window.print(); } catch { toast('Drucken wird von diesem Browser blockiert.', 'warn'); }
}


// ================================================================ PC-Konfigurator: Abgaben & Katalog
let kcat = null, ksubs = [];
const eur = (n) => (+n || 0).toLocaleString('de-DE') + ' €';
async function initKonfigAdmin() {
  kcat = await api('catalog');
  $('#kf-class').innerHTML = '<option value="">Alle meine Klassen</option>' + classes.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.year)})</option>`).join('');
  $('#kf-order').innerHTML = '<option value="">Alle Aufträge</option>' + kcat.orders.map(o => `<option value="${o.id}">${esc(o.title)}</option>`).join('');
  $('#kf-class').onchange = $('#kf-order').onchange = $('#kf-reload').onclick = loadSubs;
  $('#cat-reset').hidden = !me.isAdmin;
  renderCatalog(); await loadSubs();
}
async function loadSubs() {
  const q = new URLSearchParams(); if ($('#kf-class').value) q.set('classId', $('#kf-class').value); if ($('#kf-order').value) q.set('order', $('#kf-order').value);
  ksubs = await api('admin/konfig?' + q);
  const oT = (id) => kcat.orders.find(o => o.id === id)?.title || id;
  $('#kf-subs').innerHTML = ksubs.length ? `<table class="t"><thead><tr><th>Name</th><th>Klasse</th><th>Auftrag</th><th>Abgegeben</th><th>Preis</th><th>Prüfung</th><th>Vorbew.</th><th>Punkte</th><th></th></tr></thead><tbody>
    ${ksubs.map(k => { const e = k.eval.issues.filter(i => i.lvl === 'err').length, rq = k.eval.reqs.filter(r => r.ok).length; return `<tr><td><b>${esc(k.name)}</b></td><td>${esc(k.cls)}</td><td>${esc(oT(k.order))}</td><td class="muted">${dt(k.created)}</td><td>${eur(k.total)}</td>
      <td>${e ? `<span class="bad">${e} Fehler</span>` : '✓'} · Anf. ${rq}/${k.eval.reqs.length}</td><td>${k.auto} / 10</td><td>${k.points ?? '<span class="muted">offen</span>'}</td>
      <td><button class="t-btn sm" data-k="${k.id}">Ansehen &amp; bewerten</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="muted">Noch keine Abgaben.</p>';
  $('#kf-subs').querySelectorAll('[data-k]').forEach(b => b.onclick = () => showSub(+b.dataset.k));
}
function showSub(id) {
  const k = ksubs.find(x => x.id === id); if (!k) return;
  const P = Object.fromEntries(kcat.parts.map(p => [p.id, p]));
  const o = kcat.orders.find(x => x.id === k.order);
  const V = ['A', 'B', 'C'].filter(v => Object.values(k.variants[v] || {}).some(Boolean));
  const res = (v) => k.matrix.crit.reduce((a, c, i) => a + c.w * (k.matrix.scores[v]?.[i] || 0), 0) / 100;
  $('#dm-title').textContent = `${k.name} · ${k.cls} · ${o?.title || k.order}`;
  $('#dm-body').innerHTML = `
    <p class="muted">Budget ${eur(o?.budget)} · abgegeben ${dt(k.created)} · empfohlen: <b>Variante ${esc(k.chosen)}</b></p>
    <div class="kfa-vars">${V.map(v => { const s = k.variants[v], ev = evaluate(kcat, s, o); return `<div class="kfa-var ${v === k.chosen ? 'chosen' : ''}"><h4>Variante ${v} ${v === k.chosen ? '★' : ''}<span>${eur(ev.total)}</span></h4>
      <table class="t sm">${SLOTS.filter(x => s[x]).map(x => `<tr><td class="muted">${esc(kcat.cats.find(c => c.id === x)?.name)}</td><td>${esc(P[s[x]]?.name || s[x])}</td><td style="white-space:nowrap">${eur(P[s[x]]?.price)}</td></tr>`).join('')}</table>
      <ul class="kfa-iss">${ev.issues.filter(i => i.lvl !== 'info').map(i => `<li class="${i.lvl}">${esc(i.text)}</li>`).join('') || '<li class="ok">keine Fehler</li>'}${ev.reqs.map(r => `<li class="${r.ok ? 'ok' : 'err'}">${r.ok ? '✓' : '✕'} ${esc(r.label)} (${esc(r.detail)})</li>`).join('')}</ul></div>`; }).join('')}</div>
    <h4>Entscheidungsmatrix</h4>
    <table class="t sm"><tr><th>Kriterium</th><th>Gew.</th>${V.map(v => `<th>${v}</th>`).join('')}</tr>
      ${k.matrix.crit.map((c, i) => `<tr><td>${esc(c.name)}</td><td>${c.w} %</td>${V.map(v => `<td>${k.matrix.scores[v]?.[i] ?? '–'}</td>`).join('')}</tr>`).join('')}
      <tr><th>Ergebnis</th><th>${k.matrix.crit.reduce((a, c) => a + c.w, 0)} %</th>${V.map(v => `<th>${res(v).toLocaleString('de-DE', { maximumFractionDigits: 2 })}</th>`).join('')}</tr></table>
    <h4>Begründung</h4><p class="kfa-reason">${esc(k.reason)}</p>
    <div class="gform">Vorbewertung: <b>${k.auto} / 10</b> · Punkte: <input type="number" id="kfa-pts" min="0" max="100" value="${k.points ?? ''}" style="width:80px">
      <input id="kfa-cmt" value="${esc(k.comment || '')}" placeholder="Kommentar für den Schüler" style="flex:1;min-width:220px"><button class="t-btn sm pri" id="kfa-save">Speichern</button><button class="t-btn sm" id="kfa-del">Löschen</button></div>`;
  $('#detail-modal').hidden = false;
  $('#kfa-save').onclick = async () => { try { await api('admin/konfig/' + id, { points: $('#kfa-pts').value, comment: $('#kfa-cmt').value }, 'PATCH'); toast('Bewertung gespeichert.'); await loadSubs(); showSub(id); } catch (e) { toast(e.message, 'warn'); } };
  $('#kfa-del').onclick = async () => { if (!confirm('Abgabe löschen?')) return; await api('admin/konfig/' + id, null, 'DELETE'); $('#detail-modal').hidden = true; loadSubs(); };
}
function renderCatalog() {
  $('#cat-body').innerHTML = kcat.cats.filter(c => !c.from).map(c => `<details class="cat-grp"><summary>${c.icon} ${esc(c.name)} <span class="muted">(${kcat.parts.filter(p => p.cat === c.id).length})</span></summary>
    <table class="t sm"><thead><tr><th>Aktiv</th><th>Bezeichnung</th><th>Daten</th><th>Preis (€)</th></tr></thead><tbody>
    ${kcat.parts.filter(p => p.cat === c.id).map(p => `<tr><td><input type="checkbox" data-cact="${p.id}" ${p.active === false ? '' : 'checked'}></td><td>${esc(p.name)}</td><td class="muted">${esc(specLine(p))}</td><td><input type="number" min="0" step="1" data-price="${p.id}" value="${p.price}" style="width:90px"></td></tr>`).join('')}
    </tbody></table></details>`).join('') + `<details class="cat-grp"><summary>📋 Kundenaufträge (${kcat.orders.length})</summary><table class="t sm"><thead><tr><th>Auftrag</th><th>Budget (€)</th></tr></thead><tbody>
    ${kcat.orders.map(o => `<tr><td><b>${esc(o.title)}</b><br><span class="muted">${esc(o.story)}</span></td><td><input type="number" min="0" data-budget="${o.id}" value="${o.budget}" style="width:90px"></td></tr>`).join('')}</tbody></table></details>
    ${(kcat.deviceCats || []).map(c => `<details class="cat-grp"><summary>${c.icon} ${esc(c.name)} <span class="muted">(${(kcat.devices || []).filter(d => d.cat === c.id).length}) · Kundenprojekt</span></summary>
    <table class="t sm"><thead><tr><th>Aktiv</th><th>Gerät</th><th>Daten</th><th>Preis (€)</th></tr></thead><tbody>
    ${(kcat.devices || []).filter(d => d.cat === c.id).map(d => `<tr><td><input type="checkbox" data-dact="${d.id}" ${d.active === false ? '' : 'checked'}></td><td>${esc(d.name)}</td><td class="muted">${esc(d.desc || '')}</td><td><input type="number" min="0" step="1" data-dprice="${d.id}" value="${d.price}" style="width:90px"></td></tr>`).join('')}
    </tbody></table></details>`).join('')}
    ${kcat.finance ? `<details class="cat-grp"><summary>💶 Finanzierung (Kundenprojekt)</summary><table class="t sm"><tbody>
      ${[['leasingFaktor', 'Leasingfaktor (% des Kaufpreises pro Monat)', 0.1], ['leasingMonate', 'Leasinglaufzeit (Monate)', 1], ['mieteProzent', 'Miete (% des Kaufpreises pro Monat)', 0.1], ['daasArbeitsplatz', 'DaaS (€ je Gerät und Monat, inkl. Service)', 1], ['kreditZins', 'Kreditzins (% pro Jahr)', 0.1]].map(([k, l, st]) => `<tr><td>${l}</td><td><input type="number" min="0" step="${st}" data-fin="${k}" value="${kcat.finance[k] ?? ''}" style="width:90px"></td></tr>`).join('')}
    </tbody></table></details>` : ''}
    <p class="muted">Katalog-Stand: ${esc(kcat.version || '')} · Die Geräte, Preise und Finanzierungswerte nutzt auch das Lernspiel „Kundenprojekt – Marios Pizzakette“.</p>`;
}
function collectCatalog() {
  document.querySelectorAll('[data-price]').forEach(i => { const p = kcat.parts.find(x => x.id === i.dataset.price); p.price = Math.max(0, Math.round(+i.value || 0)); });
  document.querySelectorAll('[data-cact]').forEach(i => { const p = kcat.parts.find(x => x.id === i.dataset.cact); if (i.checked) delete p.active; else p.active = false; });
  document.querySelectorAll('[data-budget]').forEach(i => { const o = kcat.orders.find(x => x.id === i.dataset.budget); o.budget = Math.max(0, Math.round(+i.value || 0)); });
  document.querySelectorAll('[data-dprice]').forEach(i => { const d = kcat.devices.find(x => x.id === i.dataset.dprice); d.price = Math.max(0, Math.round(+i.value || 0)); });
  document.querySelectorAll('[data-dact]').forEach(i => { const d = kcat.devices.find(x => x.id === i.dataset.dact); if (i.checked) delete d.active; else d.active = false; });
  document.querySelectorAll('[data-fin]').forEach(i => { kcat.finance[i.dataset.fin] = Math.max(0, +String(i.value).replace(',', '.') || 0); });
}
$('#cat-save').onclick = async () => { collectCatalog(); try { await api('admin/catalog', kcat, 'PUT'); kcat = await api('catalog'); renderCatalog(); toast('Katalog gespeichert.'); } catch (e) { toast(e.message, 'warn'); } };
$('#cat-reset').onclick = async () => { if (!confirm('Katalog auf die mitgelieferten Teile und Preise zurücksetzen? Eigene Änderungen gehen verloren.')) return; await api('admin/catalog/reset', {}); kcat = await api('catalog'); renderCatalog(); toast('Katalog zurückgesetzt.'); };
$('#cat-json').onclick = () => {
  collectCatalog();
  $('#dm-title').textContent = 'Katalog als JSON bearbeiten';
  $('#dm-body').innerHTML = `<p class="muted">Teile: id, cat, name, price + Kategorie-Felder (siehe vorhandene Einträge). Aufträge: id, title, customer, story, budget, reqs (Typen: minRam, minStorage, minDrives, gpu, minVram, minThreads, outputs, quiet, wifi, form).</p>
    <textarea id="cat-ta" spellcheck="false" style="width:100%;height:60vh;font-family:Consolas,monospace;font-size:13px;background:#0b1220;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px">${esc(JSON.stringify(kcat, null, 1))}</textarea>
    <div class="gform"><button class="t-btn pri" id="cat-ta-save">Übernehmen &amp; speichern</button><span id="cat-ta-msg" class="bad"></span></div>`;
  $('#detail-modal').hidden = false;
  $('#cat-ta-save').onclick = async () => {
    let d; try { d = JSON.parse($('#cat-ta').value); } catch (e) { $('#cat-ta-msg').textContent = 'Ungültiges JSON: ' + e.message; return; }
    try { await api('admin/catalog', d, 'PUT'); kcat = await api('catalog'); renderCatalog(); $('#detail-modal').hidden = true; toast('Katalog gespeichert.'); } catch (e) { $('#cat-ta-msg').textContent = e.message; }
  };
};


// ================================================================ Teams
async function loadTeams() {
  const sel = $('#tm-class');
  if (!sel.options.length) { sel.innerHTML = classes.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.year)})</option>`).join(''); sel.onchange = loadTeams; }
  const cid = +sel.value; if (!cid) { $('#tm-body').innerHTML = '<p class="muted">Erst eine Klasse anlegen.</p>'; return; }
  const [teams, studs] = await Promise.all([api('admin/teams?classId=' + cid), api('admin/students?classId=' + cid)]);
  const free = studs.filter(s => !s.teamId);
  $('#tm-body').innerHTML = `<div class="tm-grid">${teams.map(t => `<div class="tm-card"><h4><span>${esc(t.name)}</span><button class="t-btn sm" data-ren="${t.id}" title="Umbenennen">✎</button><button class="t-btn sm warn" data-del="${t.id}" title="Team löschen">✕</button></h4>
      <ul>${studs.filter(s => s.teamId === t.id).map(s => `<li>${esc(s.name)} <span class="muted">${s.total} P.</span></li>`).join('') || '<li class="muted">noch leer</li>'}</ul></div>`).join('')}
    ${free.length ? `<div class="tm-card free"><h4>Ohne Team</h4><ul>${free.map(s => `<li>${esc(s.name)}</li>`).join('')}</ul></div>` : ''}</div>`;
  $('#tm-body').querySelectorAll('[data-ren]').forEach(b => b.onclick = async () => { const n = prompt('Neuer Teamname:'); if (!n) return; await api('admin/teams/' + b.dataset.ren, { name: n }, 'PATCH'); loadTeams(); loadStudents(); });
  $('#tm-body').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Team löschen? Die Mitglieder sind danach ohne Team.')) return; await api('admin/teams/' + b.dataset.del, null, 'DELETE'); loadTeams(); loadStudents(); });
}
$('#tm-new').onclick = async () => { const cid = +$('#tm-class').value; if (!cid) return; const n = prompt('Name des neuen Teams:', 'Team ' + ($('#tm-body').querySelectorAll('.tm-card:not(.free)').length + 1)); if (!n) return; try { await api('admin/teams', { classId: cid, name: n }); loadTeams(); loadStudents(); } catch (e) { toast(e.message, 'warn'); } };
$('#tm-random').onclick = async () => { const cid = +$('#tm-class').value; if (!cid) return; if (!confirm('Alle Schüler der Klasse zufällig neu einteilen? Bestehende Teams werden ersetzt.')) return; const r = await api('admin/teams/random', { classId: cid, size: +$('#tm-size').value }); toast(`${r.teams} Teams gebildet.`); loadTeams(); loadStudents(); };

// ---------------- Datensicherung
$('#bk-file').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const msg = $('#bk-msg');
  let data; try { data = JSON.parse(await f.text()); } catch { msg.textContent = 'Die Datei ist keine gültige Sicherung.'; return; }
  if (data.app !== 'mainboard-3d') { msg.textContent = 'Die Datei ist keine Sicherung von Mainboard 3D.'; return; }
  const n = Object.values(data.tables || {}).reduce((a, r) => a + (r?.length || 0), 0);
  const when = data.created ? new Date(data.created).toLocaleString('de-DE') : '?';
  if (!confirm(`Sicherung vom ${when} mit ${n} Datensätzen einspielen?\n\nAlle aktuellen Daten (Klassen, Schüler, Ergebnisse …) werden dabei ERSETZT.`)) return;
  msg.textContent = 'Wird eingespielt …';
  const r = await fetch('api/admin/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { msg.textContent = j.error || 'Fehler beim Einspielen.'; return; }
  msg.textContent = `Eingespielt: ${Object.entries(j.counts).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(' · ')}`;
  setTimeout(() => location.reload(), 2500);
};
async function loadBackups() {
  try {
    const r = await api('admin/backups');
    $('#bk-auto-info').textContent = `– täglich, die letzten ${r.keep} werden aufgehoben`;
    $('#bk-auto').innerHTML = r.list.length ? r.list.map(b => `<a class="t-btn sm" href="api/admin/backups/${encodeURIComponent(b.name)}">⬇ ${esc(b.name.replace(/^auto-|\.json$/g, ''))} <small>(${(b.size / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB)</small></a>`).join(' ') : 'Noch keine – die erste entsteht eine Minute nach dem Start des Servers.';
  } catch { }
}

// ---------------- Lernpfad-Übersicht
$('#lp-stage').innerHTML += STAGES.map(s => `<option value="${s.n}">Stufe ${s.n} · ${esc(s.title)}</option>`).join('');
$('#lp-stage').onchange = () => loadPath();
let lpData = [];
async function loadPath() {
  const cid = $('#st-class').value;
  try { lpData = await api('admin/tasks' + (cid ? '?classId=' + cid : '')); } catch (e) { $('#lp').textContent = e.message; return; }
  const sf = +$('#lp-stage').value || 0;
  const tasks = TASKS.filter(t => !sf || t.stage === sf);
  if (!lpData.length) { $('#lp').innerHTML = '<p class="muted">Noch keine Schülerinnen und Schüler.</p>'; return; }
  const stages = STAGES.filter(s => tasks.some(t => t.stage === s.n));
  const fmt = (ts) => new Date(ts).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const colPct = (t) => Math.round(lpData.filter(u => u.done[t.id]).length / lpData.length * 100);
  $('#lp').innerHTML = `<div class="lp-wrap"><table class="lp"><thead>
    <tr><th rowspan="2" style="text-align:left">Name</th>${!cid ? '<th rowspan="2">Klasse</th>' : ''}${stages.map(s => `<th class="stg" colspan="${tasks.filter(t => t.stage === s.n).length}" title="${esc(s.title)} (${esc(s.ref)})">${s.n} · ${esc(s.title.split(' ')[0])}</th>`).join('')}<th rowspan="2">Σ</th></tr>
    <tr>${tasks.map(t => `<th class="tk" title="${esc(t.title)}: ${esc(t.text)}">${t.id.split('-')[0]}.${tasks.filter(x => x.stage === t.stage).indexOf(t) + 1}</th>`).join('')}</tr></thead><tbody>
    ${lpData.map(u => { const n = tasks.filter(t => u.done[t.id]).length;
      return `<tr><td class="nm">${esc(u.name)}</td>${!cid ? `<td>${esc(u.cls)}</td>` : ''}${tasks.map(t => u.done[t.id] ? `<td class="ok" title="${esc(t.title)} – ${fmt(u.done[t.id])}">✓</td>` : t.stage > (u.stage ?? STAGE_ALL) ? '<td class="lk" title="noch nicht freigeschaltet">🔒</td>' : `<td class="no" title="${esc(t.title)}">·</td>`).join('')}<td><b>${n}</b>/${tasks.length}</td></tr>`; }).join('')}
    <tr><td class="nm muted">erledigt</td>${!cid ? '<td></td>' : ''}${tasks.map(t => `<td class="muted">${colPct(t)} %</td>`).join('')}<td></td></tr>
  </tbody></table></div><p class="muted" style="margin-top:6px">Maus über die Spaltenköpfe: Auftragstext. ✓ = erledigt (mit Zeitpunkt), · = offen, 🔒 = Stufe für die Klasse noch nicht freigeschaltet.</p>`;
}

// ---------------- Auswertung
$('#ana-reload').onclick = () => loadAnalysis();
const pct = (r) => Math.round((r || 0) * 100);
const barCls = (r) => r < 0.5 ? 'low' : r < 0.75 ? 'mid' : '';
async function loadAnalysis() {
  const cid = $('#st-class').value;
  let a; try { a = await api('admin/analysis' + (cid ? '?classId=' + cid : '')); } catch (e) { $('#ana').textContent = e.message; return; }
  if (!a.students) { $('#ana').innerHTML = '<p class="muted">Noch keine Daten.</p>'; return; }
  const fmtD = (ms) => ms ? `${Math.round(ms / 60000)} min` : '–';
  // Aufträge mit niedrigster Erledigungsquote (nur freigeschaltete Stufen)
  const open = TASKS.map(t => { const avail = lpData.filter(u => t.stage <= (u.stage ?? STAGE_ALL)); return { t, n: avail.length, r: avail.length ? avail.filter(u => u.done[t.id]).length / avail.length : null }; })
    .filter(x => x.n).sort((x, y) => x.r - y.r).slice(0, 6);
  $('#ana').innerHTML = `<div class="ana-grid">
    <div><h3>Quiz nach Thema</h3>${a.topics.length ? a.topics.map(t => `<div class="bar ${barCls(t.rate)}"><span>${esc(t.name)}</span><span class="bg"><i style="width:${pct(t.rate)}%"></i></span><b>${pct(t.rate)} %</b></div>`).join('') : '<p class="muted">Noch keine Quiz-Ergebnisse.</p>'}
      <h3 style="margin-top:16px">Lernpfad: am wenigsten erledigt</h3>${open.length ? open.map(x => `<div class="bar ${barCls(x.r)}"><span title="${esc(x.t.text)}">${x.t.stage} · ${esc(x.t.title)}</span><span class="bg"><i style="width:${pct(x.r)}%"></i></span><b>${pct(x.r)} %</b></div>`).join('') : '<p class="muted">–</p>'}</div>
    <div><h3>Schwierigste Quizfragen</h3>${a.quiz.filter(q => q.asked >= 2).slice(0, 8).map(q => `<div class="hq"><b>${esc(q.q)}</b><span class="muted">${esc(q.topicName)} · ${q.asked}× gestellt · ${pct(q.rate)} % richtig</span>${q.wrongTop ? `<div>Häufigste falsche Antwort: <span class="w">${esc(q.wrongTop.text)}</span> (${q.wrongTop.n}×) · richtig: <span class="r">${esc(q.right)}</span></div>` : ''}</div>`).join('') || '<p class="muted">Erst ab 2 Antworten je Frage.</p>'}</div>
  </div>
  <h3 style="margin:18px 0 8px;font-size:15px">Szenarien</h3>
  ${a.scenarios.length ? `<table class="t sm"><thead><tr><th>Szenario</th><th>Schüler</th><th>Versuche</th><th>gelöst</th><th>Ø Hinweise</th><th>Lösung angesehen</th><th>Ø Zeit (gelöst)</th><th>Ø Starts</th></tr></thead><tbody>
    ${a.scenarios.map(r => `<tr><td><b>${esc(scenTitle(r.scenario))}</b></td><td>${r.students}</td><td>${r.tries}</td><td class="${r.rate < 0.5 ? 'bad' : ''}">${pct(r.rate)} %</td><td>${(r.hints || 0).toFixed(1).replace('.', ',')}</td><td>${r.solution || 0}×</td><td>${fmtD(r.dur)}</td><td>${(r.boots || 0).toFixed(1).replace('.', ',')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Noch keine Szenario-Versuche.</p>'}
  ${a.mystery.length ? `<h3 style="margin:18px 0 8px;font-size:15px">Überraschungsfehler nach Fehlerart</h3><table class="t sm"><thead><tr><th>Fehler</th><th>Versuche</th><th>gelöst</th><th>Ø Hinweise</th></tr></thead><tbody>${a.mystery.map(r => `<tr><td>${esc(scenTitle(r.actual))}</td><td>${r.tries}</td><td class="${r.rate < 0.5 ? 'bad' : ''}">${pct(r.rate)} %</td><td>${(r.hints || 0).toFixed(1).replace('.', ',')}</td></tr>`).join('')}</tbody></table>` : ''}
  <p class="muted" style="margin-top:8px">Grundlage: ${a.students} Schüler${cid ? ' der gewählten Klasse' : ' in deinen Klassen'}. Rot = unter 50 %.</p>`;
}

// ---------------- Installationsprotokolle
async function loadOs() {
  const cid = $('#st-class').value;
  let list; try { list = await api('admin/osinstalls' + (cid ? '?classId=' + cid : '')); } catch (e) { $('#osi').textContent = e.message; return; }
  if (!list.length) { $('#osi').innerHTML = '<p class="muted">Noch keine abgegebenen Protokolle.</p>'; return; }
  const ot = (id) => OS_ORDERS.find(o => o.id === id)?.title || id;
  $('#osi').innerHTML = `<table class="t sm"><thead><tr><th>Name</th>${!cid ? '<th>Klasse</th>' : ''}<th>System</th><th>Auftrag</th><th>Punkte</th><th>abgegeben</th><th></th></tr></thead><tbody>
    ${list.map(r => `<tr><td><b>${esc(r.name)}</b></td>${!cid ? `<td>${esc(r.cls)}</td>` : ''}<td>${r.os === 'win' ? '🪟 Windows 11' : '🐧 Ubuntu Server'}${r.target === 'vm' ? ' (VM)' : ''}</td><td>${esc(ot(r.order))}</td><td class="${r.max && r.score / r.max < 0.5 ? 'bad' : ''}">${r.score} / ${r.max}</td><td>${new Date(r.created).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td><button class="t-btn sm" data-osi="${r.id}">Protokoll</button></td></tr>`).join('')}</tbody></table>`;
  $('#osi').querySelectorAll('[data-osi]').forEach(b => b.onclick = async () => {
    const d = await api('admin/osinstalls/' + b.dataset.osi); const r = list.find(x => x.id === +b.dataset.osi);
    $('#dm-title').textContent = `Installationsprotokoll – ${r.name}`; $('#dm-body').innerHTML = protoHTML(d); $('#detail-modal').hidden = false;
  });
}
