// Mainboard 3D – Server: liefert die Seite aus und speichert Konten, Ergebnisse und Ranglisten.
// Keine npm-Abhängigkeiten: node:http, node:sqlite, node:crypto.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { QUIZ, TOPICS } from './quizbank.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = +(process.env.PORT || 8080);
const SITE = path.resolve(process.env.SITE_DIR || path.join(__dirname, '..', 'site'));
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'mainboard3d.db');
const STAR_POINTS = +(process.env.STAR_POINTS || 10);
const QUIZ_POINTS = +(process.env.QUIZ_POINTS || 2);
const MIN_SOLVE_SECONDS = 5;
const SCENARIOS = ['build', 'ram', 'cmos', 'nogfx', 'bios', 'boot', 'heat', 'eps', 'channel', 'gpuslot', 'mystery'];
const MIX_SIZE = 15;

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, year TEXT NOT NULL, code TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  first TEXT NOT NULL, last TEXT NOT NULL, pw TEXT NOT NULL, created INTEGER NOT NULL, last_login INTEGER,
  UNIQUE (class_id, first, last));
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER, role TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scenario TEXT NOT NULL, actual TEXT, started INTEGER NOT NULL, solved INTEGER,
  hints INTEGER NOT NULL DEFAULT 0, solution INTEGER NOT NULL DEFAULT 0, boots INTEGER NOT NULL DEFAULT 0,
  stars INTEGER, duration INTEGER, valid INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS ix_att_user ON attempts(user_id, scenario);
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, topic TEXT NOT NULL,
  questions TEXT NOT NULL, answers TEXT NOT NULL DEFAULT '{}', started INTEGER NOT NULL, finished INTEGER,
  correct INTEGER, total INTEGER, duration INTEGER);
CREATE INDEX IF NOT EXISTS ix_quiz_user ON quiz_attempts(user_id, topic);
`);

// ---------------------------------------------------------------- Hilfen
const now = () => Date.now();
const q1 = (sql, ...a) => db.prepare(sql).get(...a);
const qa = (sql, ...a) => db.prepare(sql).all(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);

function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) {
  const h = crypto.scryptSync(pw, salt, 32).toString('hex');
  return `scrypt$${salt}$${h}`;
}
function checkPw(pw, stored) {
  const [, salt, h] = String(stored).split('$');
  if (!salt || !h) return false;
  const t = crypto.scryptSync(pw, salt, 32);
  return crypto.timingSafeEqual(t, Buffer.from(h, 'hex'));
}
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  for (;;) {
    const c = Array.from(crypto.randomBytes(6), b => CODE_CHARS[b % CODE_CHARS.length]).join('');
    if (!q1('SELECT 1 FROM classes WHERE code = ?', c)) return c;
  }
}
// Lehrer-Passwort: einmalig aus ADMIN_PASSWORD (oder Standard), danach in der Oberfläche änderbar
if (!q1("SELECT 1 FROM settings WHERE key = 'admin_pw'")) {
  run("INSERT INTO settings (key, value) VALUES ('admin_pw', ?)", hashPw(process.env.ADMIN_PASSWORD || 'lehrer'));
  run("INSERT OR REPLACE INTO settings (key, value) VALUES ('admin_default', ?)", process.env.ADMIN_PASSWORD ? '0' : '1');
}
const display = (u) => `${u.first} ${u.last}.`;

const NAME_RE = /^[A-Za-zÄÖÜäöüßÀ-ÖØ-öø-ÿ' -]{2,30}$/;
function cleanFirst(s) { s = String(s || '').trim().replace(/\s+/g, ' '); if (!NAME_RE.test(s)) return null; return s.charAt(0).toUpperCase() + s.slice(1); }
function cleanLast(s) { s = String(s || '').trim().replace(/\.$/, ''); if (!/^[A-Za-zÄÖÜäöüß]{1,2}$/.test(s)) return null; return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); }

// Einfacher Schutz gegen Passwort-Raten
const tries = new Map();
function limited(ip) {
  const t = now(), arr = (tries.get(ip) || []).filter(x => t - x < 5 * 60e3);
  arr.push(t); tries.set(ip, arr);
  return arr.length > 15;
}

// ---------------------------------------------------------------- HTTP
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
function send(res, code, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
const err = (res, code, msg) => send(res, code, { error: msg });
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 20000) { reject(new Error('zu groß')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('ungültiges JSON')); } });
  });
}
function cookies(req) { return Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')).filter(p => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))])); }
function session(req, role) {
  const tok = cookies(req)[role === 'admin' ? 'mb3d_admin' : 'mb3d'];
  if (!tok) return null;
  const s = q1('SELECT * FROM sessions WHERE token = ? AND role = ? AND expires > ?', tok, role, now());
  return s || null;
}
function makeSession(res, role, userId) {
  const tok = crypto.randomBytes(32).toString('hex');
  const ttl = role === 'admin' ? 12 * 3600e3 : 30 * 24 * 3600e3;
  run('INSERT INTO sessions (token, user_id, role, expires) VALUES (?, ?, ?, ?)', tok, userId, role, now() + ttl);
  return `${role === 'admin' ? 'mb3d_admin' : 'mb3d'}=${tok}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${ttl / 1000}`;
}
function currentUser(req) {
  const s = session(req, 'student'); if (!s) return null;
  return q1('SELECT u.*, c.name AS class_name, c.year FROM users u JOIN classes c ON c.id = u.class_id WHERE u.id = ?', s.user_id) || null;
}

// ---------------------------------------------------------------- Auswertung
function starsFor(a) { if (a.solution) return 0; if (a.hints === 0) return 3; if (a.hints <= 2) return 2; return 1; }

/** Punkte pro Schüler. where = SQL-Filter auf users/classes */
function standings(where = '1=1', params = []) {
  const users = qa(`SELECT u.id, u.first, u.last, c.name AS class_name, c.year, c.id AS class_id FROM users u JOIN classes c ON c.id = u.class_id WHERE ${where}`, ...params);
  const ids = users.map(u => u.id); if (!ids.length) return [];
  const ph = ids.map(() => '?').join(',');
  const sc = qa(`SELECT user_id, scenario, MAX(stars) AS stars, MIN(CASE WHEN stars > 0 THEN duration END) AS best, COUNT(*) AS tries
    FROM attempts WHERE solved IS NOT NULL AND valid = 1 AND user_id IN (${ph}) GROUP BY user_id, scenario`, ...ids);
  const qz = qa(`SELECT user_id, topic, MAX(correct) AS best, MAX(total) AS total FROM quiz_attempts WHERE finished IS NOT NULL AND user_id IN (${ph}) GROUP BY user_id, topic`, ...ids);
  const map = new Map(users.map(u => [u.id, { id: u.id, name: display(u), cls: u.class_name, year: u.year, classId: u.class_id, stars: 0, solved: 0, quizCorrect: 0, quizTopics: 0, scen: {}, quiz: {} }]));
  for (const r of sc) { const m = map.get(r.user_id); m.stars += r.stars || 0; if (r.stars > 0) m.solved++; m.scen[r.scenario] = { stars: r.stars, best: r.best }; }
  for (const r of qz) { const m = map.get(r.user_id); m.quizCorrect += r.best || 0; m.quizTopics++; m.quiz[r.topic] = { best: r.best, total: r.total }; }
  for (const m of map.values()) { m.scenPoints = m.stars * STAR_POINTS; m.quizPoints = m.quizCorrect * QUIZ_POINTS; m.total = m.scenPoints + m.quizPoints; }
  return [...map.values()];
}
function scenarioRecords(where = '1=1', params = []) {
  const out = {};
  for (const s of SCENARIOS) {
    const base = `FROM attempts a JOIN users u ON u.id = a.user_id JOIN classes c ON c.id = u.class_id WHERE a.scenario = ? AND a.solved IS NOT NULL AND a.stars > 0 AND a.valid = 1 AND ${where}`;
    const first = q1(`SELECT u.first, u.last, c.name AS cls, a.solved, a.duration, a.stars ${base} ORDER BY a.solved ASC LIMIT 1`, s, ...params);
    const fastest = qa(`SELECT u.first, u.last, c.name AS cls, MIN(a.duration) AS duration, MAX(a.stars) AS stars ${base} GROUP BY a.user_id ORDER BY duration ASC LIMIT 10`, s, ...params);
    const count = q1(`SELECT COUNT(DISTINCT a.user_id) AS n ${base}`, s, ...params).n;
    out[s] = {
      first: first ? { name: display(first), cls: first.cls, at: first.solved, duration: first.duration } : null,
      fastest: fastest.map(f => ({ name: display(f), cls: f.cls, duration: f.duration, stars: f.stars })), solvers: count,
    };
  }
  return out;
}
function scopeWhere(q, user) {
  const w = ['1=1'], p = [];
  if (q.year) { w.push('c.year = ?'); p.push(q.year); }
  if (q.scope === 'class') {
    const cid = +q.classId || user?.class_id;
    if (cid) { w.push('c.id = ?'); p.push(cid); }
  }
  return [w.join(' AND '), p];
}

// ---------------------------------------------------------------- Routen
const routes = [];
const route = (method, pattern, fn, auth) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, auth });

route('GET', '/api/health', (req, res) => send(res, 200, { ok: true, starPoints: STAR_POINTS, quizPoints: QUIZ_POINTS }));
route('GET', '/api/classes', (req, res) => send(res, 200, qa('SELECT id, name, year FROM classes WHERE active = 1 ORDER BY year DESC, name')));
route('GET', '/api/years', (req, res) => send(res, 200, qa('SELECT DISTINCT year FROM classes ORDER BY year DESC').map(r => r.year)));

route('POST', '/api/register', async (req, res, b) => {
  if (limited(req.socket.remoteAddress)) return err(res, 429, 'Zu viele Versuche. Bitte warte ein paar Minuten.');
  const cls = q1('SELECT * FROM classes WHERE code = ? AND active = 1', String(b.code || '').trim().toUpperCase());
  if (!cls) return err(res, 400, 'Der Klassencode stimmt nicht. Frag deine Lehrkraft.');
  const first = cleanFirst(b.first), last = cleanLast(b.last);
  if (!first) return err(res, 400, 'Bitte gib deinen Vornamen ein (nur Buchstaben).');
  if (!last) return err(res, 400, 'Bitte gib den ersten Buchstaben deines Nachnamens ein.');
  if (String(b.password || '').length < 4) return err(res, 400, 'Das Passwort muss mindestens 4 Zeichen lang sein.');
  if (q1('SELECT 1 FROM users WHERE class_id = ? AND first = ? AND last = ?', cls.id, first, last))
    return err(res, 409, `„${first} ${last}.“ gibt es in dieser Klasse schon. Melde dich an – oder nimm die ersten zwei Buchstaben deines Nachnamens.`);
  const r = run('INSERT INTO users (class_id, first, last, pw, created, last_login) VALUES (?, ?, ?, ?, ?, ?)', cls.id, first, last, hashPw(String(b.password)), now(), now());
  send(res, 200, { ok: true, name: `${first} ${last}.`, cls: cls.name }, { 'Set-Cookie': makeSession(res, 'student', Number(r.lastInsertRowid)) });
});
route('POST', '/api/login', async (req, res, b) => {
  if (limited(req.socket.remoteAddress)) return err(res, 429, 'Zu viele Versuche. Bitte warte ein paar Minuten.');
  const first = cleanFirst(b.first), last = cleanLast(b.last);
  const u = first && last && q1('SELECT * FROM users WHERE class_id = ? AND first = ? AND last = ?', +b.classId, first, last);
  if (!u || !checkPw(String(b.password || ''), u.pw)) return err(res, 401, 'Name, Klasse oder Passwort stimmen nicht.');
  run('UPDATE users SET last_login = ? WHERE id = ?', now(), u.id);
  send(res, 200, { ok: true }, { 'Set-Cookie': makeSession(res, 'student', u.id) });
});
route('POST', '/api/logout', (req, res) => {
  const tok = cookies(req).mb3d; if (tok) run('DELETE FROM sessions WHERE token = ?', tok);
  send(res, 200, { ok: true }, { 'Set-Cookie': 'mb3d=; Path=/; Max-Age=0' });
});
route('GET', '/api/me', (req, res) => {
  const u = currentUser(req); if (!u) return send(res, 200, { user: null });
  const st = standings('u.id = ?', [u.id])[0];
  send(res, 200, { user: { id: u.id, name: display(u), cls: u.class_name, classId: u.class_id, year: u.year }, stats: st });
});

// --- Szenario-Versuche
route('POST', '/api/attempt/start', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  if (!SCENARIOS.includes(b.scenario)) return err(res, 400, 'unbekanntes Szenario');
  const r = run('INSERT INTO attempts (user_id, scenario, actual, started) VALUES (?, ?, ?, ?)', u.id, b.scenario, b.actual ? String(b.actual).slice(0, 20) : null, now());
  send(res, 200, { id: Number(r.lastInsertRowid) });
});
route('POST', '/api/attempt/event', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const a = q1('SELECT * FROM attempts WHERE id = ? AND user_id = ? AND solved IS NULL', +b.id, u.id); if (!a) return err(res, 404, 'Versuch nicht gefunden');
  const col = { hint: 'hints', solution: 'solution', boot: 'boots' }[b.type]; if (!col) return err(res, 400, 'unbekanntes Ereignis');
  if (col === 'solution') run('UPDATE attempts SET solution = 1 WHERE id = ?', a.id); else run(`UPDATE attempts SET ${col} = ${col} + 1 WHERE id = ?`, a.id);
  send(res, 200, { ok: true });
});
route('POST', '/api/attempt/solve', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const a = q1('SELECT * FROM attempts WHERE id = ? AND user_id = ? AND solved IS NULL', +b.id, u.id); if (!a) return err(res, 404, 'Versuch nicht gefunden');
  const t = now(), dur = t - a.started, stars = starsFor(a), valid = dur >= MIN_SOLVE_SECONDS * 1000 ? 1 : 0;
  const prevBest = q1('SELECT MAX(stars) AS s, MIN(CASE WHEN stars > 0 THEN duration END) AS d FROM attempts WHERE user_id = ? AND scenario = ? AND solved IS NOT NULL AND valid = 1', u.id, a.scenario);
  const firstClass = stars > 0 && valid && !q1('SELECT 1 FROM attempts x JOIN users y ON y.id = x.user_id WHERE x.scenario = ? AND x.solved IS NOT NULL AND x.stars > 0 AND x.valid = 1 AND y.class_id = ?', a.scenario, u.class_id);
  const firstAll = stars > 0 && valid && !q1('SELECT 1 FROM attempts x JOIN users y ON y.id = x.user_id JOIN classes c ON c.id = y.class_id WHERE x.scenario = ? AND x.solved IS NOT NULL AND x.stars > 0 AND x.valid = 1 AND c.year = ?', a.scenario, u.year);
  run('UPDATE attempts SET solved = ?, stars = ?, duration = ?, valid = ? WHERE id = ?', t, stars, dur, valid, a.id);
  // Platz nach Zeit in der Klasse
  const faster = stars > 0 ? q1(`SELECT COUNT(*) AS n FROM (SELECT x.user_id, MIN(x.duration) AS d FROM attempts x JOIN users y ON y.id = x.user_id
    WHERE x.scenario = ? AND x.stars > 0 AND x.valid = 1 AND y.class_id = ? GROUP BY x.user_id) WHERE d < ?`, a.scenario, u.class_id, dur).n : null;
  send(res, 200, {
    stars, duration: dur, valid: !!valid, hints: a.hints, boots: a.boots, solutionViewed: !!a.solution,
    newBestStars: stars > (prevBest?.s ?? -1), newBestTime: stars > 0 && (prevBest?.d == null || dur < prevBest.d),
    firstInClass: !!firstClass, firstOverall: !!firstAll, rankClass: faster != null ? faster + 1 : null, points: stars * STAR_POINTS,
  });
});

// --- Quiz
const publicQ = (q) => ({ id: q.id, q: q.q, o: q.o, topic: q.topic });
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
route('GET', '/api/quiz/topics', (req, res) => {
  const counts = {}; QUIZ.forEach(q => counts[q.topic] = (counts[q.topic] || 0) + 1);
  send(res, 200, Object.entries(TOPICS).map(([id, name]) => ({ id, name, count: id === 'mix' ? MIX_SIZE : counts[id] || 0 })));
});
route('POST', '/api/quiz/start', (req, res, b) => {
  const u = currentUser(req);
  const topic = String(b.topic || ''); if (!TOPICS[topic]) return err(res, 400, 'unbekanntes Thema');
  const qs = topic === 'mix' ? shuffle(QUIZ).slice(0, MIX_SIZE) : shuffle(QUIZ.filter(q => q.topic === topic));
  const r = run('INSERT INTO quiz_attempts (user_id, topic, questions, started) VALUES (?, ?, ?, ?)', u ? u.id : null, topic, JSON.stringify(qs.map(q => q.id)), now());
  send(res, 200, { id: Number(r.lastInsertRowid), topic, name: TOPICS[topic], questions: qs.map(publicQ), counted: !!u });
});
route('POST', '/api/quiz/answer', (req, res, b) => {
  const u = currentUser(req);
  const a = q1('SELECT * FROM quiz_attempts WHERE id = ? AND finished IS NULL', +b.id);
  if (!a || (a.user_id && a.user_id !== u?.id)) return err(res, 404, 'Quiz nicht gefunden');
  const ids = JSON.parse(a.questions); if (!ids.includes(b.qid)) return err(res, 400, 'Frage gehört nicht zu diesem Quiz');
  const answers = JSON.parse(a.answers);
  const q = QUIZ.find(x => x.id === b.qid);
  if (answers[b.qid] === undefined) { answers[b.qid] = +b.choice; run('UPDATE quiz_attempts SET answers = ? WHERE id = ?', JSON.stringify(answers), a.id); }
  send(res, 200, { correct: answers[b.qid] === q.c, c: q.c, why: q.why });
});
route('POST', '/api/quiz/finish', (req, res, b) => {
  const u = currentUser(req);
  const a = q1('SELECT * FROM quiz_attempts WHERE id = ? AND finished IS NULL', +b.id);
  if (!a || (a.user_id && a.user_id !== u?.id)) return err(res, 404, 'Quiz nicht gefunden');
  const ids = JSON.parse(a.questions), answers = JSON.parse(a.answers);
  const correct = ids.filter(id => answers[id] === QUIZ.find(q => q.id === id).c).length;
  const t = now();
  const prev = a.user_id ? q1('SELECT MAX(correct) AS c FROM quiz_attempts WHERE user_id = ? AND topic = ? AND finished IS NOT NULL', a.user_id, a.topic) : null;
  run('UPDATE quiz_attempts SET finished = ?, correct = ?, total = ?, duration = ? WHERE id = ?', t, correct, ids.length, t - a.started, a.id);
  send(res, 200, { correct, total: ids.length, duration: t - a.started, points: correct * QUIZ_POINTS, counted: !!a.user_id, newBest: a.user_id ? correct > (prev?.c ?? -1) : false });
});

// --- Ranglisten
route('GET', '/api/leaderboard', (req, res, b, query) => {
  const u = currentUser(req);
  const [w, p] = scopeWhere(query, u);
  const list = standings(w, p).filter(s => s.total > 0 || query.all);
  send(res, 200, { standings: list, records: scenarioRecords(w, p), starPoints: STAR_POINTS, quizPoints: QUIZ_POINTS, me: u?.id ?? null });
});

// --- Lehrkraft
const isAdmin = (req) => !!session(req, 'admin');
route('POST', '/api/admin/login', (req, res, b) => {
  if (limited(req.socket.remoteAddress)) return err(res, 429, 'Zu viele Versuche. Bitte warte ein paar Minuten.');
  const s = q1("SELECT value FROM settings WHERE key = 'admin_pw'");
  if (!checkPw(String(b.password || ''), s.value)) return err(res, 401, 'Passwort falsch.');
  send(res, 200, { ok: true }, { 'Set-Cookie': makeSession(res, 'admin', null) });
});
route('POST', '/api/admin/logout', (req, res) => { const t = cookies(req).mb3d_admin; if (t) run('DELETE FROM sessions WHERE token = ?', t); send(res, 200, { ok: true }, { 'Set-Cookie': 'mb3d_admin=; Path=/; Max-Age=0' }); });
route('GET', '/api/admin/me', (req, res) => send(res, 200, { admin: isAdmin(req), defaultPw: q1("SELECT value FROM settings WHERE key = 'admin_default'")?.value === '1' }));
route('POST', '/api/admin/password', (req, res, b) => {
  if (String(b.password || '').length < 6) return err(res, 400, 'Mindestens 6 Zeichen.');
  run("UPDATE settings SET value = ? WHERE key = 'admin_pw'", hashPw(String(b.password)));
  run("INSERT OR REPLACE INTO settings (key, value) VALUES ('admin_default', '0')");
  send(res, 200, { ok: true });
}, 'admin');
route('GET', '/api/admin/classes', (req, res) => send(res, 200, qa(`SELECT c.*, (SELECT COUNT(*) FROM users u WHERE u.class_id = c.id) AS students FROM classes c ORDER BY year DESC, name`)), 'admin');
route('POST', '/api/admin/classes', (req, res, b) => {
  const name = String(b.name || '').trim().slice(0, 40), year = String(b.year || '').trim();
  if (!name) return err(res, 400, 'Bitte einen Klassennamen angeben.');
  if (!/^\d{4}\/\d{4}$/.test(year)) return err(res, 400, 'Schuljahr bitte im Format 2025/2026.');
  const code = newCode();
  run('INSERT INTO classes (name, year, code, created) VALUES (?, ?, ?, ?)', name, year, code, now());
  send(res, 200, { ok: true, code });
}, 'admin');
route('PATCH', '/api/admin/classes/:id', (req, res, b, q, m) => {
  const c = q1('SELECT * FROM classes WHERE id = ?', +m.id); if (!c) return err(res, 404, 'Klasse nicht gefunden');
  if (b.name !== undefined) run('UPDATE classes SET name = ? WHERE id = ?', String(b.name).trim().slice(0, 40) || c.name, c.id);
  if (b.year !== undefined && /^\d{4}\/\d{4}$/.test(b.year)) run('UPDATE classes SET year = ? WHERE id = ?', b.year, c.id);
  if (b.active !== undefined) run('UPDATE classes SET active = ? WHERE id = ?', b.active ? 1 : 0, c.id);
  if (b.newCode) run('UPDATE classes SET code = ? WHERE id = ?', newCode(), c.id);
  send(res, 200, { ok: true });
}, 'admin');
route('DELETE', '/api/admin/classes/:id', (req, res, b, q, m) => { run('DELETE FROM classes WHERE id = ?', +m.id); send(res, 200, { ok: true }); }, 'admin');
route('GET', '/api/admin/students', (req, res, b, q) => {
  const where = q.classId ? 'c.id = ?' : '1=1', p = q.classId ? [+q.classId] : [];
  const st = standings(where, p);
  const extra = new Map(qa(`SELECT u.id, u.created, u.last_login FROM users u JOIN classes c ON c.id = u.class_id WHERE ${where}`, ...p).map(r => [r.id, r]));
  send(res, 200, st.map(s => ({ ...s, created: extra.get(s.id)?.created, lastLogin: extra.get(s.id)?.last_login })));
}, 'admin');
route('GET', '/api/admin/students/:id/attempts', (req, res, b, q, m) => send(res, 200, {
  scenarios: qa('SELECT * FROM attempts WHERE user_id = ? ORDER BY started DESC', +m.id),
  quiz: qa('SELECT id, topic, started, finished, correct, total, duration FROM quiz_attempts WHERE user_id = ? ORDER BY started DESC', +m.id),
}), 'admin');
route('POST', '/api/admin/students/:id/password', (req, res, b, q, m) => {
  if (String(b.password || '').length < 4) return err(res, 400, 'Mindestens 4 Zeichen.');
  run('UPDATE users SET pw = ? WHERE id = ?', hashPw(String(b.password)), +m.id);
  run("DELETE FROM sessions WHERE user_id = ? AND role = 'student'", +m.id);
  send(res, 200, { ok: true });
}, 'admin');
route('DELETE', '/api/admin/students/:id', (req, res, b, q, m) => { run('DELETE FROM users WHERE id = ?', +m.id); run("DELETE FROM sessions WHERE user_id = ? AND role = 'student'", +m.id); send(res, 200, { ok: true }); }, 'admin');
route('DELETE', '/api/admin/attempts/:id', (req, res, b, q, m) => { run('DELETE FROM attempts WHERE id = ?', +m.id); send(res, 200, { ok: true }); }, 'admin');
route('DELETE', '/api/admin/quiz/:id', (req, res, b, q, m) => { run('DELETE FROM quiz_attempts WHERE id = ?', +m.id); send(res, 200, { ok: true }); }, 'admin');
route('GET', '/api/admin/export.csv', (req, res, b, q) => {
  const where = q.classId ? 'c.id = ?' : (q.year ? 'c.year = ?' : '1=1'), p = q.classId ? [+q.classId] : (q.year ? [q.year] : []);
  const st = standings(where, p).sort((a, b) => b.total - a.total);
  const head = ['Name', 'Klasse', 'Schuljahr', 'Sterne', 'Szenarien gelöst', 'Szenario-Punkte', 'Quiz richtig', 'Quiz-Punkte', 'Gesamtpunkte', ...SCENARIOS.map(s => 'Sterne ' + s)];
  const rows = st.map(s => [s.name, s.cls, s.year, s.stars, s.solved, s.scenPoints, s.quizCorrect, s.quizPoints, s.total, ...SCENARIOS.map(x => s.scen[x]?.stars ?? '')]);
  const csv = '﻿' + [head, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="mainboard3d-ergebnisse.csv"' });
  res.end(csv);
}, 'admin');

// ---------------------------------------------------------------- Server
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = url.pathname.match(r.re); if (!m) continue;
        if (r.auth === 'admin' && !isAdmin(req)) return err(res, 401, 'Lehrer-Anmeldung nötig');
        const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req) : {};
        return await r.fn(req, res, body, Object.fromEntries(url.searchParams), m.groups || {});
      }
      return err(res, 404, 'unbekannte Adresse');
    }
    // statische Dateien
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.resolve(SITE, '.' + p);
    if (!file.startsWith(SITE + path.sep)) { res.writeHead(403); return res.end(); }
    fs.stat(file, (e, st) => {
      if (e || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nicht gefunden'); }
      const ext = path.extname(file);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': p.startsWith('/vendor/') ? 'public, max-age=604800' : 'no-cache' });
      fs.createReadStream(file).pipe(res);
    });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) err(res, 400, e.message || 'Fehler');
  }
});
// abgelaufene Sitzungen aufräumen
setInterval(() => run('DELETE FROM sessions WHERE expires < ?', now()), 3600e3).unref();
server.listen(PORT, () => {
  console.log(`Mainboard 3D läuft auf Port ${PORT} · Daten: ${DB_PATH}`);
  if (q1("SELECT value FROM settings WHERE key = 'admin_default'")?.value === '1') console.log('ACHTUNG: Lehrer-Passwort ist noch "lehrer" – bitte in der Lehrer-Ansicht ändern!');
});
