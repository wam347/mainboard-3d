// Online-Funktionen: Anmeldung, Szenario-Ergebnisse, Quiz, Bestenliste.
// Funktioniert nur mit dem Node-Server (Docker). Ohne Server läuft alles im Gastmodus.
import { locked } from './stages.js';
import { SCENARIOS } from './sim.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtTime = (ms) => { if (ms == null) return '–'; const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`; };
const starStr = (n, max = 3) => '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));
const scenTitle = (id) => SCENARIOS.find(s => s.id === id)?.title || id;

let online = false, me = null, stats = null, toast = () => { };
let hooks = {};
let offlineQuiz = null;

export async function api(path, body, method) {
  const r = await fetch('api/' + path, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  let data = null; try { data = await r.json(); } catch { }
  if (!r.ok) throw new Error(data?.error || 'Fehler ' + r.status);
  return data;
}

export async function initOnline(opts) {
  toast = opts.toast; hooks = opts;
  try { const h = await api('health'); online = !!h?.ok; } catch { online = false; }
  document.body.classList.toggle('is-online', online);
  if (online) await refreshMe();
  renderAccount();
  setupAuth(); setupQuiz(); setupScores();
  if (online) { pollComp(); setInterval(pollComp, 2500); }
  return online;
}
export const isOnline = () => online;
export const currentUser = () => me;
export const myStats = () => stats;

let badgeDefs = [], myBadges = null, partners = [];
export const badgeIcon = (id) => badgeDefs.find(b => b.id === id);
export async function loadBadgeDefs() { try { badgeDefs = (await api('badges')).all; } catch { } }
async function checkBadges() {
  if (!online) return;
  try {
    const r = await api('badges'); badgeDefs = r.all;
    const earned = me ? r.earned : [];
    if (myBadges && me) for (const id of earned) if (!myBadges.includes(id)) { const b = badgeIcon(id); setTimeout(() => toast(`🎖 Neues Abzeichen: ${b.icon} ${b.name} – ${b.desc}`, 'info'), 1500); }
    myBadges = me ? earned : null;
  } catch { }
}
document.addEventListener('mb3d-check-badges', () => checkBadges().then(renderAccount));
async function refreshMe() {
  const was = me?.id;
  try { const r = await api('me'); me = r.user; stats = r.stats; partners = r.partners || []; } catch { me = null; stats = null; partners = []; }
  if (me?.id !== was) myBadges = null;
  await checkBadges();
  renderAccount();
  document.dispatchEvent(new CustomEvent('mb3d-user'));
}
function renderAccount() {
  const el = $('#account');
  if (!online) { el.innerHTML = `<span class="acc-guest" title="Ohne Server (Docker) werden keine Ergebnisse gespeichert.">Gastmodus</span>`; return; }
  if (!me) { el.innerHTML = `<button id="acc-login" class="acc-btn">👤 Anmelden / Registrieren</button>`; $('#acc-login').onclick = () => openAuth('login'); return; }
  el.innerHTML = `<div class="acc-chip"><b>${esc(me.name)}${partners.map(p => ` + ${esc(p.name)}`).join('')}</b><span>${esc(me.cls)} · ${esc(me.year)}${me.team ? ' · 👥 ' + esc(me.team.name) : ''}</span></div>
    <div class="acc-pts"><span title="Sterne aus Szenarien">★ ${stats?.stars ?? 0}</span><span title="Gesamtpunkte">${stats?.total ?? 0} P.</span></div>
 <button id="acc-partner" class="acc-btn small" title="Gemeinsam an einem PC: Partner anmelden – gelöste Aufgaben zählen für alle">👥 ${partners.length ? partners.length + 1 : '+'}</button>
    <button id="acc-badges" class="acc-btn small" title="Meine Abzeichen">🎖 ${myBadges?.length ?? 0}/${badgeDefs.length}</button>
    <button id="acc-out" class="acc-btn small" title="Abmelden">Abmelden</button>`;
  $('#acc-badges').onclick = openBadges;
  $('#acc-partner').onclick = openPartner;
  $('#acc-out').onclick = async () => { await api('logout', {}); await refreshMe(); toast('Abgemeldet.', 'info'); };
}

function openPartner() {
  let m = $('#partner');
  if (!m) { m = document.createElement('section'); m.id = 'partner'; m.className = 'modal'; document.body.appendChild(m); m.onclick = (e) => { if (e.target === m) m.hidden = true; }; }
  m.innerHTML = `<div class="modal-box glass" style="max-width:520px"><div class="modal-head"><h2>👥 Gemeinsam an einem PC</h2><button class="close-btn" id="pt-close">✕</button></div>
    <p class="q-info">Ihr arbeitet zu zweit oder zu dritt an diesem PC? Dann meldet sich hier der Partner mit seinem eigenen Passwort an. Gelöste Szenarien und Quiz zählen dann für alle (nicht in Prüfungen).</p>
    <ul class="pt-list"><li><b>${esc(me.name)}</b> <small>angemeldet</small></li>${partners.map(p => `<li><b>${esc(p.name)}</b> <button class="acc-btn small" data-rm="${p.id}">entfernen</button></li>`).join('')}</ul>
    ${partners.length < 2 ? `<form id="pt-form" class="auth-form"><div class="row2"><label>Vorname<input name="first" required maxlength="30"></label><label>1. Buchstabe Nachname<input name="last" required maxlength="2" placeholder="M"></label></div>
      <label>Passwort des Partners<input name="pw" type="password" required autocomplete="off"></label><div class="auth-err" id="pt-err"></div><button class="acc-btn primary">Partner hinzufügen</button></form>` : '<p class="q-info">Mehr als 3 Personen an einem PC geht nicht.</p>'}</div>`;
  m.hidden = false; $('#pt-close').onclick = () => m.hidden = true;
  m.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { await api('partner/remove', { id: +b.dataset.rm }); await refreshMe(); openPartner(); });
  const f = $('#pt-form');
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    try { const r = await api('partner/add', { first: f.first.value, last: f.last.value, password: f.pw.value }); toast(`${r.name} arbeitet jetzt mit.`, 'info'); await refreshMe(); openPartner(); }
    catch (er) { $('#pt-err').textContent = er.message; }
  };
}
function openBadges() {
  let m = $('#badges');
  if (!m) { m = document.createElement('section'); m.id = 'badges'; m.className = 'modal'; document.body.appendChild(m); m.onclick = (e) => { if (e.target === m) m.hidden = true; }; }
  const got = new Set(myBadges || []);
  m.innerHTML = `<div class="modal-box wide glass"><div class="modal-head"><h2>🎖 Abzeichen <small class="sub">${got.size} von ${badgeDefs.length}</small></h2><button class="close-btn" id="bdg-close">✕</button></div>
    ${me ? '' : '<p class="q-info">Abzeichen gibt es nur mit Konto (Docker-Version, angemeldet).</p>'}
    <div class="bdg-grid">${badgeDefs.map(b => `<div class="bdg ${got.has(b.id) ? 'on' : ''}"><span>${b.icon}</span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small></div>`).join('')}</div></div>`;
  m.hidden = false; $('#bdg-close').onclick = () => m.hidden = true;
}

// ---------------------------------------------------------------- Anmeldung
function openAuth(tab) { $('#auth').hidden = false; setAuthTab(tab); loadClasses(); }
function setAuthTab(t) {
  document.querySelectorAll('#auth .auth-tab').forEach(b => b.classList.toggle('active', b.dataset.t === t));
  $('#auth-login').hidden = t !== 'login'; $('#auth-register').hidden = t !== 'register'; $('#auth-msg').textContent = '';
}
async function loadClasses() {
  try {
    const cls = await api('classes');
    $('#login-class').innerHTML = cls.length ? cls.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.year)})</option>`).join('') : '<option value="">– noch keine Klasse angelegt –</option>';
  } catch { }
}
function setupAuth() {
  document.querySelectorAll('#auth .auth-tab').forEach(b => b.onclick = () => setAuthTab(b.dataset.t));
  $('#auth-close').onclick = () => $('#auth').hidden = true;
  $('#auth-login').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    try {
      await api('login', { classId: f.cls.value, first: f.first.value, last: f.last.value, password: f.pw.value });
      $('#auth').hidden = true; await refreshMe(); toast(`Willkommen zurück, ${me.name}!`, 'info');
    } catch (er) { $('#auth-msg').textContent = er.message; }
  };
  let regT = null;
  const regCheck = () => {
    clearTimeout(regT); regT = setTimeout(async () => {
      const f = $('#auth-register'), box = $('#reg-check'), btn = f.querySelector('button[type=submit]');
      const code = f.code.value.trim(); if (code.length < 6) { box.textContent = ''; box.className = 'reg-check'; btn.disabled = false; return; }
      try {
        const r = await api(`register/check?code=${encodeURIComponent(code)}&first=${encodeURIComponent(f.first.value)}&last=${encodeURIComponent(f.last.value)}`);
        if (!r.classOk) { box.className = 'reg-check bad'; box.textContent = 'Diesen Klassencode gibt es nicht (oder die Klasse ist geschlossen).'; btn.disabled = true; return; }
        btn.disabled = !!r.exists;
        box.className = 'reg-check ' + (r.exists ? 'bad' : 'good');
        box.textContent = r.exists ? `„${f.first.value.trim()} ${f.last.value.trim().toUpperCase()}.“ gibt es in ${r.cls} schon. Hast du schon ein Konto? Dann bitte anmelden. Sonst die ersten zwei Buchstaben des Nachnamens nehmen.`
          : `Klasse: ${r.cls} (${r.year})${f.first.value.trim() && f.last.value.trim() ? ' · Name ist frei ✓' : ''}`;
      } catch { }
    }, 300);
  };
  ['code', 'first', 'last'].forEach(n => $('#auth-register')[n].addEventListener('input', regCheck));
  $('#auth-register').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    if (f.pw.value !== f.pw2.value) { $('#auth-msg').textContent = 'Die Passwörter sind nicht gleich.'; return; }
    try {
      const r = await api('register', { code: f.code.value, first: f.first.value, last: f.last.value, password: f.pw.value });
      $('#auth').hidden = true; await refreshMe(); toast(`Konto angelegt: ${r.name} (${r.cls}). Viel Erfolg!`, 'info');
    } catch (er) { $('#auth-msg').textContent = er.message; }
  };
}

// ---------------------------------------------------------------- Szenario-Versuche
let attempt = null;
export async function scenarioStart(scenarioId, actual, compId) {
  attempt = null;
  if (!online || !me) return null;
  try {
    const r = await api('attempt/start', compId ? { compId } : { scenario: scenarioId, actual });
    if (r.done) return null;
    attempt = { id: r.id, scenario: scenarioId, started: r.started ? r.started - offset : Date.now(), compId, task: r.task };
  } catch (e) { toast(e.message, 'warn'); }
  return attempt;
}
export function scenarioEvent(type, text) { if (attempt && !attempt.done) api('attempt/event', { id: attempt.id, type, text }).catch(() => { }); }
export const currentAttempt = () => attempt;
export async function examSkip() { if (!attempt) return false; await api('exam/skip', { attemptId: attempt.id }); attempt.done = true; return true; }
export async function scenarioSolved() {
  if (!attempt || attempt.done) return null;
  attempt.done = true;
  try { const r = await api('attempt/solve', { id: attempt.id }); await refreshMe(); return r; } catch { return null; }
}
export const attemptStarted = () => attempt?.started || null;
export function bestFor(scenarioId) { return stats?.scen?.[scenarioId] || null; }
export function resultHTML(r) {
  if (!r) return online ? (me ? '' : `<div class="res-note">Tipp: <b>Melde dich an</b>, dann kommt dein Ergebnis in die Bestenliste.</div>`) : '';
  const badges = [];
  if (r.comp?.exam) badges.push('📝 Aufgabe gelöst – jetzt den Reparaturbericht schreiben.');
  else if (r.comp) badges.push(r.comp.late ? '🏁 Leider nach Ablauf der Zeit gelöst – zählt nicht im Wettkampf.' : `🏁 Platz ${r.comp.rank} im Wettkampf!`);
  if (r.firstOverall) badges.push('🏆 Als Erste/r im ganzen Schuljahr gelöst!');
  else if (r.firstInClass) badges.push('🥇 Als Erste/r in deiner Klasse gelöst!');
  if (r.rankClass) badges.push(`⏱ Platz ${r.rankClass} nach Zeit in deiner Klasse`);
  if (r.newBestTime && !r.firstInClass) badges.push('Neue persönliche Bestzeit!');
  if (r.partners?.length) badges.push('👥 Zählt auch für: ' + r.partners.map(esc).join(', '));
  return `<div class="result"><div class="res-stars">${starStr(r.stars)}</div>
    <div class="res-line">Zeit: <b>${fmtTime(r.duration)}</b> · Starts: ${r.boots} · Hinweise: ${r.hints} · <b>+${r.points} Punkte</b></div>
    ${r.solutionViewed ? '<div class="res-note">Die Lösung wurde angesehen – dafür gibt es keine Sterne.</div>' : ''}
    ${!r.valid ? '<div class="res-note">Zu schnell, um gewertet zu werden.</div>' : ''}
    ${badges.map(b => `<div class="badge">${b}</div>`).join('')}</div>`;
}

// ---------------------------------------------------------------- Quiz
let quiz = null;
function setupQuiz() {
  $('#btn-quiz').onclick = openQuiz;
  $('#quiz-close').onclick = () => { $('#quiz').hidden = true; };
}
async function loadOfflineQuiz() {
  if (offlineQuiz) return offlineQuiz;
  try { offlineQuiz = await (await fetch('data/quiz-offline.json')).json(); } catch { offlineQuiz = null; }
  return offlineQuiz;
}
export async function openQuizTopic(topic) { await openQuiz(); if (topic) startQuiz(topic); }
async function openQuiz() {
  $('#quiz').hidden = false;
  const box = $('#quiz-body');
  let topics;
  if (online) topics = await api('quiz/topics');
  else { const off = await loadOfflineQuiz(); if (!off) { box.innerHTML = '<p class="q-info">Das Quiz braucht den Server (Docker-Version).</p>'; return; } topics = off.topics; }
  const best = stats?.quiz || {};
  box.innerHTML = `<p class="q-info">${online ? (me ? `Jede richtige Antwort bringt Punkte für die Bestenliste. Es zählt dein <b>bestes Ergebnis je Thema</b>.` : 'Du spielst als Gast – <a href="#" class="q-login">melde dich an</a>, damit deine Punkte zählen.') : 'Übungsmodus ohne Wertung.'}</p>
    <div class="q-topics">${topics.map(t => `<button class="q-topic ${t.id === 'mix' ? 'mix' : ''} ${locked('topic', t.id) ? 'locked' : ''}" data-t="${t.id}" ${locked('topic', t.id) ? `data-lock="${esc(locked('topic', t.id).msg)}"` : ''}><b>${esc(t.name)}</b><span>${t.count} Fragen</span>${best[t.id] ? `<em>Bestes: ${best[t.id].best} / ${best[t.id].total}</em>` : ''}</button>`).join('')}</div>`;
  box.querySelectorAll('.q-topic').forEach(b => b.onclick = () => startQuiz(b.dataset.t));
  box.querySelector('.q-login')?.addEventListener('click', (e) => { e.preventDefault(); $('#quiz').hidden = true; openAuth('login'); });
}
async function startQuiz(topic) {
  let r;
  if (online) r = await api('quiz/start', { topic });
  else {
    const off = await loadOfflineQuiz();
    const pool = topic === 'mix' ? [...off.questions].sort(() => Math.random() - 0.5).slice(0, 15) : off.questions.filter(q => q.topic === topic).sort(() => Math.random() - 0.5);
    r = { id: 0, topic, name: off.topics.find(t => t.id === topic).name, questions: pool, counted: false, offline: true };
  }
  quiz = { ...r, i: 0, correct: 0, answered: false, started: Date.now() };
  showQuestion();
}
function showQuestion() {
  const q = quiz.questions[quiz.i], n = quiz.questions.length;
  quiz.answered = false;
  $('#quiz-body').innerHTML = `<div class="q-head"><span>${esc(quiz.name)}</span><span>Frage ${quiz.i + 1} / ${n} · richtig: ${quiz.correct}</span></div>
    <div class="q-prog"><i style="width:${quiz.i / n * 100}%"></i></div>
    <h2 class="q-q">${esc(q.q)}</h2>
    <div class="q-opts">${q.o.map((o, k) => `<button class="q-opt" data-k="${k}"><span>${'ABCD'[k]}</span>${esc(o)}</button>`).join('')}</div>
    <div id="q-fb"></div>`;
  document.querySelectorAll('.q-opt').forEach(b => b.onclick = () => answer(+b.dataset.k));
}
async function answer(k) {
  if (quiz.answered) return; quiz.answered = true;
  const q = quiz.questions[quiz.i];
  let r;
  if (quiz.offline) r = { correct: k === q.c, c: q.c, why: q.why };
  else r = await api('quiz/answer', { id: quiz.id, qid: q.id, choice: k });
  if (r.correct) quiz.correct++;
  document.querySelectorAll('.q-opt').forEach(b => { const kk = +b.dataset.k; b.disabled = true; if (kk === r.c) b.classList.add('right'); else if (kk === k) b.classList.add('wrong'); });
  const last = quiz.i === quiz.questions.length - 1;
  $('#q-fb').innerHTML = `<div class="q-fb ${r.correct ? 'ok' : 'no'}"><b>${r.correct ? 'Richtig!' : 'Leider falsch.'}</b> ${esc(r.why)}</div>
    <button class="q-next">${last ? 'Auswertung →' : 'Nächste Frage →'}</button>`;
  $('.q-next').onclick = () => { if (last) finishQuiz(); else { quiz.i++; showQuestion(); } };
  $('.q-next').focus();
}
async function finishQuiz() {
  let r;
  if (quiz.offline) r = { correct: quiz.correct, total: quiz.questions.length, duration: Date.now() - quiz.started, points: 0, counted: false };
  else { r = await api('quiz/finish', { id: quiz.id }); await refreshMe(); }
  document.dispatchEvent(new CustomEvent('mb3d-task', { detail: { type: 'quiz', topic: quiz.topic, correct: r.correct } }));
  const pct = Math.round(r.correct / r.total * 100);
  $('#quiz-body').innerHTML = `<div class="q-end"><div class="q-score">${r.correct} / ${r.total}</div><div class="q-pct">${pct} % richtig · ${fmtTime(r.duration)}</div>
    ${r.counted ? `<p>${r.newBest ? '🎉 Neues Bestergebnis in diesem Thema!' : 'Dein bisheriges Bestergebnis in diesem Thema bleibt bestehen.'} Gewertet werden ${r.points} Punkte, wenn es dein bestes ist.</p>` : '<p>Dieses Ergebnis wird nicht gewertet (Gast).</p>'}
    <div class="q-end-btns"><button id="q-again">Nochmal</button><button id="q-topics">Anderes Thema</button></div></div>`;
  $('#q-again').onclick = () => startQuiz(quiz.topic);
  $('#q-topics').onclick = openQuiz;
}

// ---------------------------------------------------------------- Bestenliste
const sb = { tab: 'total', scope: 'class', classId: '', year: '' };
function setupScores() {
  $('#btn-scores').onclick = openScores;
  $('#scores-close').onclick = () => $('#scores').hidden = true;
  document.querySelectorAll('#scores .sc-tab').forEach(b => b.onclick = () => { sb.tab = b.dataset.t; if (sb.tab === 'cls' && sb.scope !== 'all') { sb.scope = 'all'; openScores(); } else renderScores(); });
}
let lastBoard = null;
async function openScores() {
  $('#scores').hidden = false;
  if (!online) { $('#scores-body').innerHTML = '<p class="q-info">Die Bestenliste braucht den Server (Docker-Version).</p>'; return; }
  const [cls, years] = await Promise.all([api('classes'), api('years')]);
  if (!sb.year) sb.year = me?.year || years[0] || '';
  if (!sb.classId) sb.classId = me?.classId || cls[0]?.id || '';
  if (!me && sb.scope === 'class' && !cls.length) sb.scope = 'all';
  $('#sc-filter').innerHTML = `
    <label>Schuljahr <select id="sc-year">${years.map(y => `<option ${y === sb.year ? 'selected' : ''}>${esc(y)}</option>`).join('')}<option value="*" ${sb.year === '*' ? 'selected' : ''}>alle Schuljahre</option></select></label>
    <label>Bereich <select id="sc-scope"><option value="class" ${sb.scope === 'class' ? 'selected' : ''}>Klasse</option><option value="all" ${sb.scope === 'all' ? 'selected' : ''}>Alle Klassen</option></select></label>
    <label id="sc-cls-l" ${sb.scope === 'all' ? 'hidden' : ''}>Klasse <select id="sc-cls">${cls.filter(c => sb.year === '*' || c.year === sb.year).map(c => `<option value="${c.id}" ${+c.id === +sb.classId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <button id="sc-reload" class="acc-btn small">↻ Aktualisieren</button>`;
  $('#sc-year').onchange = (e) => { sb.year = e.target.value; openScores(); };
  $('#sc-scope').onchange = (e) => { sb.scope = e.target.value; openScores(); };
  $('#sc-cls') && ($('#sc-cls').onchange = (e) => { sb.classId = e.target.value; loadBoard(); });
  $('#sc-reload').onclick = loadBoard;
  if (sb.scope === 'class') sb.classId = $('#sc-cls')?.value || '';
  await loadBoard();
}
async function loadBoard() {
  const qs = new URLSearchParams({ scope: sb.scope, year: sb.year, classId: sb.classId });
  lastBoard = await api('leaderboard?' + qs);
  renderScores();
}
export function boardTable(b, tab, opts = {}) {
  const list = [...b.standings];
  const key = { total: 'total', scen: 'stars', quiz: 'quizCorrect' }[tab];
  list.sort((x, y) => y[key] - x[key] || y.total - x.total || x.name.localeCompare(y.name));
  const rows = list.filter(s => s[key] > 0).slice(0, opts.limit || 999);
  if (!rows.length) return '<p class="q-info">Noch keine Ergebnisse.</p>';
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || (i + 1) + '.';
  const showCls = sb.scope === 'all' || opts.showCls;
  const head = tab === 'total' ? ['Platz', 'Name', showCls ? 'Klasse' : null, 'Szenario-P.', 'Quiz-P.', 'Gesamt'] : tab === 'scen' ? ['Platz', 'Name', showCls ? 'Klasse' : null, 'Sterne', 'gelöst', 'Punkte'] : ['Platz', 'Name', showCls ? 'Klasse' : null, 'richtig', 'Themen', 'Punkte'];
  let prev = null, rank = 0;
  return `<table class="sc-table"><thead><tr>${head.filter(Boolean).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((s, i) => {
    if (s[key] !== prev) { rank = i; prev = s[key]; }
    const cells = tab === 'total' ? [s.scenPoints, s.quizPoints, `<b>${s.total}</b>`] : tab === 'scen' ? [`<span class="stars">★</span> <b>${s.stars}</b>`, s.solved, s.scenPoints] : [`<b>${s.quizCorrect}</b>`, s.quizTopics, s.quizPoints];
    const bd = (s.badges || []).map(id => badgeIcon(id)).filter(Boolean).map(x => `<i title="${esc(x.name)}">${x.icon}</i>`).join('');
    return `<tr class="${s.id === b.me ? 'me' : ''}"><td class="rk">${medal(rank)}</td><td>${esc(s.name)}${bd ? ` <span class="bdg-mini">${bd}</span>` : ''}</td>${showCls ? `<td>${esc(s.cls)}</td>` : ''}${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
  }).join('')}</tbody></table>`;
}
export function recordsHTML(b) {
  return `<div class="rec-grid">${SCENARIOS.map(s => {
    const r = b.records[s.id]; if (!r) return '';
    return `<div class="rec"><h4>${esc(s.title)}</h4>
      <div class="rec-first">${r.first ? `🏁 Erstlöser: <b>${esc(r.first.name)}</b> <small>${esc(r.first.cls)} · ${new Date(r.first.at).toLocaleDateString('de-DE')}</small>` : '<small>noch nicht gelöst</small>'}</div>
      ${r.fastest.length ? `<ol>${r.fastest.slice(0, 5).map(f => `<li><span>${esc(f.name)} <small>${esc(f.cls)}</small></span><b>${fmtTime(f.duration)}</b></li>`).join('')}</ol>` : ''}
      <small class="rec-n">${r.solvers} haben es gelöst</small></div>`;
  }).join('')}</div>`;
}
function renderScores() {
  document.querySelectorAll('#scores .sc-tab').forEach(b => b.classList.toggle('active', b.dataset.t === sb.tab));
  if (!lastBoard) return;
  const b = lastBoard;
  if (sb.tab === 'teams') {
    const t = b.teams || [];
    $('#scores-body').innerHTML = '<p class="q-info">Teams werden von der Lehrkraft eingeteilt. Sortiert nach Durchschnittspunkten pro Mitglied (damit große und kleine Teams fair verglichen werden).</p>' + (t.length ? `<table class="sc-table"><thead><tr><th>Platz</th><th>Team</th>${sb.scope === 'all' ? '<th>Klasse</th>' : ''}<th>Mitglieder</th><th>Sterne</th><th>Punkte gesamt</th><th>Ø pro Kopf</th></tr></thead><tbody>
      ${t.map((x, i) => `<tr class="${me?.team?.id === x.id ? 'me' : ''}"><td class="rk">${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'}</td><td><b>${esc(x.name)}</b></td>${sb.scope === 'all' ? `<td>${esc(x.cls)}</td>` : ''}<td><small>${x.members.map(esc).join(', ')}</small></td><td>★ ${x.stars}</td><td>${x.total}</td><td><b>${x.avg}</b></td></tr>`).join('')}</tbody></table>` : '<p class="q-info">Noch keine Teams eingeteilt.</p>');
    return;
  }
  if (sb.tab === 'cls') {
    const c = b.classes || [];
    $('#scores-body').innerHTML = '<p class="q-info">Klassenwertung über alle Klassen: sortiert nach Durchschnittspunkten pro Schüler (große und kleine Klassen werden fair verglichen).</p>' + (c.length ? `<table class="sc-table"><thead><tr><th>Platz</th><th>Klasse</th>${sb.year === '*' ? '<th>Schuljahr</th>' : ''}<th>aktiv / Schüler</th><th>Sterne</th><th>Punkte gesamt</th><th>Ø pro Schüler</th><th>Beste/r</th></tr></thead><tbody>
      ${c.map((x, i) => `<tr class="${+me?.classId === +x.id ? 'me' : ''}"><td class="rk">${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'}</td><td><b>${esc(x.name)}</b></td>${sb.year === '*' ? `<td>${esc(x.year)}</td>` : ''}<td>${x.active} / ${x.members}</td><td>★ ${x.stars}</td><td>${x.total}</td><td><b>${x.avg}</b></td><td>${x.best ? `${esc(x.best.name)} <small>(${x.best.total})</small>` : '–'}</td></tr>`).join('')}</tbody></table>` : '<p class="q-info">Noch keine Klassen.</p>');
    return;
  }
  const info = { total: `Gesamt = Szenario-Punkte (1 Stern = ${b.starPoints} P.) + Quiz-Punkte (1 richtige Antwort = ${b.quizPoints} P.). Es zählt jeweils das beste Ergebnis.`, scen: '3 Sterne = ohne Hinweis, 2 = mit 1–2 Hinweisen, 1 = mit allen Hinweisen, 0 = Lösung angesehen.', quiz: 'Gezählt wird die beste Anzahl richtiger Antworten je Thema.', rec: 'Wer hat ein Szenario als Erstes gelöst – und wer am schnellsten?' }[sb.tab];
  $('#scores-body').innerHTML = `<p class="q-info">${info}</p>` + (sb.tab === 'rec' ? recordsHTML(b) : boardTable(b, sb.tab));
}


// ---------------------------------------------------------------- Wettkampf
let comp = null, offset = 0, startedComp = null, dismissed = new Set(), joining = false;
export const activeComp = () => (comp && comp.status === 'running' && (startedComp === comp.id || (comp.kind === 'exam' && last?.joined))) ? comp : null;
const sNow = () => Date.now() + offset;
const clk = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let last = null;
async function pollComp() {
  if (!me) { comp = null; renderComp(); return; }
  try { last = await api('comp/current'); } catch { return; }
  if (me && last.stage != null && last.stage !== me.stage) { me.stage = last.stage; document.dispatchEvent(new CustomEvent('mb3d-user')); }
  offset = last.now - Date.now();
  const prev = comp;
  comp = last.comp;
  if (comp && ['lobby', 'running'].includes(comp.status) && !last.joined && !joining) {
    joining = true; api('comp/join', { id: comp.id }).catch(() => { }).finally(() => { joining = false; });
  }
  if (prev && comp && prev.id === comp.id && prev.status !== comp.status && ['finished', 'cancelled'].includes(comp.status)) {
    hooks.onCompEnd?.(comp);
    if (comp.status === 'finished') toast(comp.kind === 'exam' ? '📝 Die Prüfung ist beendet.' : '🏁 Der Wettkampf ist beendet!', 'info');
  }
  document.body.classList.toggle('in-exam', !!(comp && comp.kind === 'exam' && comp.status === 'running' && last.joined));
  document.body.classList.toggle('exam-lexikon', !!(comp && comp.kind === 'exam' && comp.options?.lexikon));
  if (comp?.kind === 'exam' && comp.status === 'running' && last.exam) {
    if (last.exam.pendingReport && !reportOpen) hooks.onExamReport?.(last.exam.pendingReport);
    else if (last.exam.task && !last.exam.pendingReport && sNow() >= comp.started) {
      const key = comp.id + ':' + last.exam.idx;
      if (startedExamKey !== key) { startedExamKey = key; hooks.onExamTask?.(comp, last.exam.task); }
    }
  }
  renderComp();
}
let startedExamKey = null;
export const pollNow = () => pollComp();
function maybeStart() {
  if (!comp || comp.kind === 'exam' || comp.status !== 'running' || startedComp === comp.id) return;
  if (sNow() < comp.started) return;
  startedComp = comp.id;
  hooks.onCompStart?.(comp);
}
setInterval(() => { maybeStart(); tick(); }, 250);
function tick() {
  const c = comp; const el = document.getElementById('cmp-clock'); if (!c || !el) return;
  if (c.status === 'running') {
    const e = sNow() - c.started;
    if (e < 0) el.textContent = 'Start in ' + Math.ceil(-e / 1000);
    else if (c.timeLimit) { const r = c.timeLimit * 60e3 - e; el.textContent = r > 0 ? '⏳ ' + clk(r) : 'Zeit abgelaufen'; el.classList.toggle('warn', r < 60e3); }
    else el.textContent = '⏱ ' + clk(e);
  }
}
function renderComp() {
  const box = $('#comp-banner');
  if (!comp || dismissed.has(comp.id + comp.status)) { box.hidden = true; document.body.classList.remove('in-comp'); return; }
  box.hidden = false;
  document.body.classList.toggle('in-comp', comp.status === 'running');
  const meR = last.me, top = last.top || [];
  const medal = (r) => r ? (['🥇', '🥈', '🥉'][r - 1] || r + '.') : '';
  if (comp.kind === 'exam') {
    const ex = last.exam || {};
    box.classList.add('exam');
    let b2 = '';
    if (comp.status === 'lobby') b2 = `<div class="cmp-big">Warte auf den Start …</div><div class="cmp-small">${comp.tasks} Aufgabe(n) · ${comp.timeLimit ? comp.timeLimit + ' Minuten' : 'ohne Zeitlimit'} · ${comp.options?.lexikon ? 'Lexikon erlaubt' : 'ohne Lexikon'} · ${comp.hints ? 'Hinweise erlaubt' : 'ohne Hinweise'}</div>`;
    else if (comp.status === 'running') b2 = `<div class="cmp-big" id="cmp-clock"></div><div class="cmp-small">${ex.done ? '✓ Alle Aufgaben bearbeitet. Du bist fertig – warte auf das Ende.' : `Aufgabe <b>${ex.idx + 1} von ${ex.total}</b>${ex.pendingReport ? ' · Bericht fehlt noch' : ''}`}</div>`;
    else if (comp.status === 'finished') b2 = `<div class="cmp-small">Die Prüfung ist beendet. Du hast ${Math.min(ex.idx ?? 0, ex.total ?? 0)} von ${ex.total} Aufgaben bearbeitet. Die Lehrkraft bewertet deine Berichte.</div>`;
    else b2 = '<div class="cmp-small">Die Prüfung wurde abgebrochen.</div>';
    box.innerHTML = `<div class="cmp-head"><span>📝 PRÜFUNG</span><b>${esc(comp.title)}</b>${['finished', 'cancelled'].includes(comp.status) ? '<button class="cmp-x" title="Schließen">✕</button>' : ''}</div>${b2}`;
    box.querySelector('.cmp-x')?.addEventListener('click', () => { dismissed.add(comp.id + comp.status); renderComp(); });
    tick(); return;
  }
  box.classList.remove('exam');
  let body = '';
  if (comp.status === 'lobby') body = `<div class="cmp-big">Warte auf den Start …</div><div class="cmp-small">${last.count} im Warteraum · ${comp.timeLimit ? comp.timeLimit + ' Minuten' : 'ohne Zeitlimit'} · Hinweise ${comp.hints ? 'erlaubt' : 'nicht erlaubt'}</div>`;
  const tm = last.myTeam ? `<div class="cmp-small">👥 ${esc(last.myTeam.name)}: ${last.myTeam.solved}/${last.myTeam.members} geschafft${last.myTeam.rank ? ` · <b>Team-Platz ${last.myTeam.rank}</b>` : ''}</div>` : '';
  if (comp.status === 'lobby') { }
  else if (comp.status === 'running') body = tm + `<div class="cmp-big" id="cmp-clock"></div><div class="cmp-small">${meR?.solved ? `✓ Geschafft in ${clk(meR.time)} – <b>Platz ${meR.rank}</b>` : 'Finde den Fehler und repariere den PC!'} · ${top.filter(r => r.solved).length} von ${last.count} fertig</div>
    ${top.some(r => r.solved) ? `<div class="cmp-top">${top.filter(r => r.solved).slice(0, 3).map(r => `<span>${medal(r.rank)} ${esc(r.name)} <b>${clk(r.time)}</b></span>`).join('')}</div>` : ''}`;
  else if (comp.status === 'finished') body = tm + `<div class="cmp-big">Ergebnis</div><div class="cmp-top">${top.filter(r => r.solved).slice(0, 3).map(r => `<span>${medal(r.rank)} ${esc(r.name)} <b>${clk(r.time)}</b></span>`).join('') || '<span>Niemand hat es geschafft.</span>'}</div>
    <div class="cmp-small">${meR?.solved ? `Du: <b>Platz ${meR.rank}</b> in ${clk(meR.time)}` : 'Du hast es diesmal nicht geschafft – beim nächsten Mal!'}</div>`;
  else body = '<div class="cmp-small">Der Wettkampf wurde abgebrochen.</div>';
  box.innerHTML = `<div class="cmp-head"><span>🏁 WETTKAMPF</span><b>${esc(comp.title)}</b>${['finished', 'cancelled'].includes(comp.status) ? '<button class="cmp-x" title="Schließen">✕</button>' : ''}</div>${body}`;
  box.querySelector('.cmp-x')?.addEventListener('click', () => { dismissed.add(comp.id + comp.status); renderComp(); });
  tick();
}


// ---------------------------------------------------------------- Reparaturbericht
let reportOpen = false;
export function openReport({ attemptId, mandatory, skipped, title }) {
  return new Promise((resolve) => {
    reportOpen = true;
    const m = $('#report'); m.hidden = false;
    $('#rep-title').textContent = skipped ? 'Aufgabe übersprungen – was hast du herausgefunden?' : 'Reparaturbericht';
    $('#rep-sub').textContent = title || '';
    $('#rep-close').hidden = !!mandatory;
    $('#rep-msg').textContent = '';
    const f = $('#rep-form'); f.reset();
    f.querySelectorAll('textarea').forEach(t => t.required = !!mandatory && !skipped);
    const done = (ok) => { m.hidden = true; reportOpen = false; resolve(ok); };
    $('#rep-close').onclick = () => done(false);
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('report', { attemptId, symptom: f.symptom.value, cause: f.cause.value, action: f.action.value, result: f.result.value });
        toast('Bericht gespeichert.', 'info'); done(true); pollComp();
      } catch (er) { $('#rep-msg').textContent = er.message; }
    };
  });
}
