// Mainboard 3D – Server: liefert die Seite aus und speichert Konten, Ergebnisse und Ranglisten.
// Keine npm-Abhängigkeiten: node:http, node:sqlite, node:crypto.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { QUIZ, TOPICS } from './quizbank.js';
import { evaluate, autoScore, SLOTS } from '../site/js/konfig-rules.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = +(process.env.PORT || 8080);
const SITE = path.resolve(process.env.SITE_DIR || path.join(__dirname, '..', 'site'));
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'mainboard3d.db');
const STAR_POINTS = +(process.env.STAR_POINTS || 10);
const QUIZ_POINTS = +(process.env.QUIZ_POINTS || 2);
const MIN_SOLVE_SECONDS = 5;
const SCENARIOS = ['build', 'ram', 'cmos', 'nogfx', 'bios', 'boot', 'heat', 'eps', 'channel', 'gpuslot', 'psu', 'fpanel', 'short', 'pins', 'fan', 'bootorder', 'clrcmos', 'win11', 'vm', 'xmp', 'noise', 'legacy', 'case', 'airflow', 'gpupower', 'mystery'];
const MYSTERY_POOL = ['ram', 'cmos', 'nogfx', 'boot', 'heat', 'eps', 'channel', 'gpuslot', 'psu', 'fpanel', 'short', 'pins', 'fan', 'bootorder', 'clrcmos'];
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
CREATE TABLE IF NOT EXISTS konfig_subs (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, order_id TEXT NOT NULL,
  chosen TEXT NOT NULL, variants TEXT NOT NULL, matrix TEXT NOT NULL, reason TEXT NOT NULL, total INTEGER NOT NULL,
  eval TEXT NOT NULL, auto INTEGER NOT NULL, points INTEGER, comment TEXT, created INTEGER NOT NULL, graded INTEGER);
CREATE INDEX IF NOT EXISTS ix_konfig_user ON konfig_subs(user_id, order_id);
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
// ---- Erweiterungen (Lehrer-Konten, Wettkampf) – bestehende Datenbanken werden automatisch ergänzt
const cols = (t) => qa(`PRAGMA table_info(${t})`).map(c => c.name);
db.exec('CREATE TABLE IF NOT EXISTS class_teachers (class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE, teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE, added INTEGER NOT NULL, PRIMARY KEY (class_id, teacher_id))');
db.exec('CREATE TABLE IF NOT EXISTS teams (id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE, name TEXT NOT NULL, created INTEGER NOT NULL)');
for (const [t, c, def] of [['users', 'team_id', 'INTEGER'], ['sessions', 'partners', "TEXT NOT NULL DEFAULT '[]'"], ['attempts', 'partner_of', 'INTEGER'], ['attempts', 'with_names', 'TEXT'], ['quiz_attempts', 'partner_of', 'INTEGER']]) if (!cols(t).includes(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`);
if (!cols('classes').includes('teacher_id')) db.exec('ALTER TABLE classes ADD COLUMN teacher_id INTEGER');
db.exec('CREATE TABLE IF NOT EXISTS os_installs (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, os TEXT NOT NULL, target TEXT NOT NULL, order_id TEXT, data TEXT NOT NULL, score INTEGER NOT NULL, max INTEGER NOT NULL, created INTEGER NOT NULL)');
db.exec('CREATE TABLE IF NOT EXISTS task_done (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, task_id TEXT NOT NULL, done INTEGER NOT NULL, PRIMARY KEY (user_id, task_id))');
if (!cols('classes').includes('stage')) db.exec('ALTER TABLE classes ADD COLUMN stage INTEGER NOT NULL DEFAULT 99'); // Unterrichtsstand, 99 = alles frei
if (!cols('attempts').includes('comp_id')) db.exec('ALTER TABLE attempts ADD COLUMN comp_id INTEGER');
for (const [t, c, def] of [['attempts', 'log', "TEXT NOT NULL DEFAULT '[]'"], ['attempts', 'task_idx', 'INTEGER'], ['attempts', 'skipped', 'INTEGER NOT NULL DEFAULT 0']]) if (!cols(t).includes(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`);
db.exec(`
CREATE TABLE IF NOT EXISTS teachers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE COLLATE NOCASE, pw TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0, must_change INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS competitions (
  id INTEGER PRIMARY KEY, teacher_id INTEGER, title TEXT NOT NULL, class_ids TEXT NOT NULL, scenario TEXT NOT NULL, actual TEXT,
  time_limit INTEGER NOT NULL DEFAULT 0, hints INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL, created INTEGER NOT NULL, started INTEGER, ended INTEGER);
CREATE TABLE IF NOT EXISTS comp_entries (
  comp_id INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined INTEGER NOT NULL, attempt_id INTEGER, PRIMARY KEY (comp_id, user_id));
`);
for (const [t, c, def] of [['competitions', 'kind', "TEXT NOT NULL DEFAULT 'comp'"], ['competitions', 'tasks', 'TEXT'], ['competitions', 'options', "TEXT NOT NULL DEFAULT '{}'"],
  ['comp_entries', 'task_idx', 'INTEGER NOT NULL DEFAULT 0'], ['comp_entries', 'finished', 'INTEGER']]) if (!cols(t).includes(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`);
db.exec(`CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY, attempt_id INTEGER NOT NULL UNIQUE REFERENCES attempts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symptom TEXT, cause TEXT, action TEXT, result TEXT, created INTEGER NOT NULL, points INTEGER, comment TEXT)`);
// Erstes Lehrer-Konto „admin“: übernimmt das bisherige gemeinsame Passwort (oder ADMIN_PASSWORD / „lehrer“)
if (!q1('SELECT 1 FROM teachers')) {
  const old = q1("SELECT value FROM settings WHERE key = 'admin_pw'")?.value;
  const isDefault = old ? q1("SELECT value FROM settings WHERE key = 'admin_default'")?.value === '1' : !process.env.ADMIN_PASSWORD;
  const r = run('INSERT INTO teachers (name, username, pw, is_admin, must_change, created) VALUES (?, ?, ?, 1, ?, ?)',
    'Administrator', 'admin', old || hashPw(process.env.ADMIN_PASSWORD || 'lehrer'), isDefault ? 1 : 0, now());
  run('UPDATE classes SET teacher_id = ? WHERE teacher_id IS NULL', Number(r.lastInsertRowid));
}
const display = (u) => `${u.first} ${u.last}.`;

const NAME_RE = /^[A-Za-zÄÖÜäöüßÀ-ÖØ-öø-ÿ' -]{2,30}$/;
function cleanFirst(s) { s = String(s || '').trim().replace(/\s+/g, ' '); if (!NAME_RE.test(s)) return null; return s.charAt(0).toUpperCase() + s.slice(1); }
function cleanLast(s) { s = String(s || '').trim().replace(/\.$/, ''); if (!/^[A-Za-zÄÖÜäöüß]{1,2}$/.test(s)) return null; return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); }

// Schutz gegen Passwort-Raten: gezählt werden nur FEHLVERSUCHE, und zwar je Name (Konto) und großzügig je IP.
// (Früher zählte jede Anmeldung je IP – hinter Reverse Proxy oder Schul-NAT haben aber alle Schüler dieselbe IP.)
const fails = new Map();
const FAIL_WIN = 5 * 60e3, MAX_PER_NAME = 8, MAX_PER_IP = 150;
function failCount(key) { const t = now(), arr = (fails.get(key) || []).filter(x => t - x < FAIL_WIN); if (arr.length) fails.set(key, arr); else fails.delete(key); return arr.length; }
function noteFail(...keys) { const t = now(); for (const k of keys) fails.set(k, [...(fails.get(k) || []), t]); }
function blocked(req, nameKey) {
  if (failCount('ip:' + req.socket.remoteAddress) >= MAX_PER_IP) return 'Zu viele falsche Anmeldungen von diesem Netzwerk. Bitte warte ein paar Minuten.';
  if (nameKey && failCount(nameKey) >= MAX_PER_NAME) return 'Zu viele falsche Passwörter für diesen Namen. Warte 5 Minuten oder lass dein Passwort von der Lehrkraft zurücksetzen.';
  return null;
}
const nameKey = (classId, first, last) => `n:${classId}:${String(first || '').toLowerCase()}:${String(last || '').toLowerCase()}`;
setInterval(() => { for (const k of fails.keys()) failCount(k); }, 10 * 60e3).unref();

// ---------------------------------------------------------------- HTTP
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf' };
function send(res, code, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
const err = (res, code, msg) => send(res, code, { error: msg });
function readBody(req, limit = 200000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('zu groß')); req.destroy(); } else chunks.push(c); });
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
function sessionPartners(req) {
  const s = session(req, 'student'); if (!s) return [];
  const ids = JSON.parse(s.partners || '[]');
  return ids.length ? qa(`SELECT u.*, c.name AS class_name, c.year FROM users u JOIN classes c ON c.id = u.class_id WHERE u.id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
}
function currentUser(req) {
  const s = session(req, 'student'); if (!s) return null;
  return q1('SELECT u.*, c.name AS class_name, c.year, c.stage FROM users u JOIN classes c ON c.id = u.class_id WHERE u.id = ?', s.user_id) || null;
}

// ---------------------------------------------------------------- Auswertung
function starsFor(a) { if (a.solution) return 0; if (a.hints === 0) return 3; if (a.hints <= 2) return 2; return 1; }

/** Punkte pro Schüler. where = SQL-Filter auf users/classes */
function standings(where = '1=1', params = []) {
  const users = qa(`SELECT u.id, u.first, u.last, u.team_id, t.name AS team_name, c.name AS class_name, c.year, c.id AS class_id FROM users u JOIN classes c ON c.id = u.class_id LEFT JOIN teams t ON t.id = u.team_id WHERE ${where}`, ...params);
  const ids = users.map(u => u.id); if (!ids.length) return [];
  const ph = ids.map(() => '?').join(',');
  const sc = qa(`SELECT user_id, scenario, MAX(stars) AS stars, MIN(CASE WHEN stars > 0 THEN duration END) AS best, COUNT(*) AS tries
    FROM attempts WHERE solved IS NOT NULL AND valid = 1 AND user_id IN (${ph}) GROUP BY user_id, scenario`, ...ids);
  const qz = qa(`SELECT user_id, topic, MAX(correct) AS best, MAX(total) AS total FROM quiz_attempts WHERE finished IS NOT NULL AND user_id IN (${ph}) GROUP BY user_id, topic`, ...ids);
  const map = new Map(users.map(u => [u.id, { id: u.id, name: display(u), cls: u.class_name, year: u.year, classId: u.class_id, teamId: u.team_id || null, team: u.team_name || null, stars: 0, solved: 0, quizCorrect: 0, quizTopics: 0, scen: {}, quiz: {} }]));
  for (const r of sc) { const m = map.get(r.user_id); m.stars += r.stars || 0; if (r.stars > 0) m.solved++; m.scen[r.scenario] = { stars: r.stars, best: r.best }; }
  for (const r of qz) { const m = map.get(r.user_id); m.quizCorrect += r.best || 0; m.quizTopics++; m.quiz[r.topic] = { best: r.best, total: r.total }; }
  for (const m of map.values()) { m.scenPoints = m.stars * STAR_POINTS; m.quizPoints = m.quizCorrect * QUIZ_POINTS; m.total = m.scenPoints + m.quizPoints; m.badges = badgesFor(m.id); }
  return [...map.values()];
}
function teamStandings(st) {
  const map = new Map();
  for (const s of st) {
    if (!s.teamId) continue;
    const t = map.get(s.teamId) || { id: s.teamId, name: s.team, cls: s.cls, members: [], total: 0, stars: 0, quizCorrect: 0, solved: 0 };
    t.members.push(s.name); t.total += s.total; t.stars += s.stars; t.quizCorrect += s.quizCorrect; t.solved += s.solved; map.set(s.teamId, t);
  }
  return [...map.values()].map(t => ({ ...t, avg: Math.round(t.total / t.members.length) })).sort((a, b) => b.avg - a.avg || b.total - a.total);
}
/** Klassenwertung: Durchschnitt pro Schüler, damit große und kleine Klassen fair verglichen werden */
function classStandings(st) {
  const map = new Map();
  for (const s of st) {
    const c = map.get(s.classId) || { id: s.classId, name: s.cls, year: s.year, members: 0, active: 0, total: 0, stars: 0, quizCorrect: 0, best: null };
    c.members++; if (s.total > 0) c.active++; c.total += s.total; c.stars += s.stars; c.quizCorrect += s.quizCorrect;
    if (!c.best || s.total > c.best.total) c.best = { name: s.name, total: s.total };
    map.set(s.classId, c);
  }
  return [...map.values()].map(c => ({ ...c, avg: Math.round(c.total / Math.max(1, c.members)), best: c.best?.total ? c.best : null }))
    .sort((a, b) => b.avg - a.avg || b.total - a.total);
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
  if (q.year && q.year !== '*') { w.push('c.year = ?'); p.push(q.year); }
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
  { const bl = blocked(req); if (bl) return err(res, 429, bl); }
  const cls = q1('SELECT * FROM classes WHERE code = ? AND active = 1', String(b.code || '').trim().toUpperCase());
  if (!cls) { noteFail('ip:' + req.socket.remoteAddress); return err(res, 400, 'Der Klassencode stimmt nicht. Frag deine Lehrkraft.'); }
  const first = cleanFirst(b.first), last = cleanLast(b.last);
  if (!first) return err(res, 400, 'Bitte gib deinen Vornamen ein (nur Buchstaben).');
  if (!last) return err(res, 400, 'Bitte gib den ersten Buchstaben deines Nachnamens ein.');
  if (String(b.password || '').length < 4) return err(res, 400, 'Das Passwort muss mindestens 4 Zeichen lang sein.');
  const dupS = findStudent(cls.id, first, last);
  if (dupS)
    return err(res, 409, `„${dupS.first} ${dupS.last}.“ gibt es in dieser Klasse schon. Melde dich an – oder nimm die ersten zwei Buchstaben deines Nachnamens.`);
  const r = run('INSERT INTO users (class_id, first, last, pw, created, last_login) VALUES (?, ?, ?, ?, ?, ?)', cls.id, first, last, hashPw(String(b.password)), now(), now());
  send(res, 200, { ok: true, name: `${first} ${last}.`, cls: cls.name }, { 'Set-Cookie': makeSession(res, 'student', Number(r.lastInsertRowid)) });
});
route('GET', '/api/register/check', (req, res, b, q) => {
  const cls = q1('SELECT * FROM classes WHERE code = ? AND active = 1', String(q.code || '').trim().toUpperCase());
  if (!cls) return send(res, 200, { classOk: false });
  const first = cleanFirst(q.first), last = cleanLast(q.last);
  send(res, 200, { classOk: true, cls: cls.name, year: cls.year, exists: !!(first && last && findStudent(cls.id, first, last)) });
});
route('POST', '/api/login', async (req, res, b) => {
  const first = cleanFirst(b.first), last = cleanLast(b.last), key = nameKey(+b.classId, first, last);
  { const bl = blocked(req, key); if (bl) return err(res, 429, bl); }
  const u = first && last && findStudent(+b.classId, first, last);
  if (!u || !checkPw(String(b.password || ''), u.pw)) { noteFail('ip:' + req.socket.remoteAddress, ...(u ? [key] : [])); return err(res, 401, 'Name, Klasse oder Passwort stimmen nicht.'); }
  fails.delete(key);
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
  const team = u.team_id ? q1('SELECT id, name FROM teams WHERE id = ?', u.team_id) : null;
  send(res, 200, { user: { id: u.id, name: display(u), cls: u.class_name, classId: u.class_id, year: u.year, team, stage: u.stage ?? 99 }, stats: st, partners: sessionPartners(req).map(p => ({ id: p.id, name: display(p) })) });
});

// --- Gemeinsam an einem PC (Partner im selben Browser)
route('POST', '/api/partner/add', async (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const s = session(req, 'student'); const ids = JSON.parse(s.partners || '[]');
  if (ids.length >= 2) return err(res, 400, 'Höchstens 3 Personen an einem PC.');
  const first = cleanFirst(b.first), last = cleanLast(b.last), key = nameKey(u.class_id, first, last);
  { const bl = blocked(req, key); if (bl) return err(res, 429, bl); }
  const p = first && last && findStudent(u.class_id, first, last);
  if (!p || !checkPw(String(b.password || ''), p.pw)) return noteFail('ip:' + req.socket.remoteAddress, ...(p ? [key] : [])), err(res, 401, 'Name oder Passwort stimmen nicht (Partner muss in derselben Klasse sein).');
  if (p.id === u.id || ids.includes(p.id)) return err(res, 400, 'Ist schon angemeldet.');
  ids.push(p.id); run('UPDATE sessions SET partners = ? WHERE token = ?', JSON.stringify(ids), s.token);
  run('UPDATE users SET last_login = ? WHERE id = ?', now(), p.id);
  send(res, 200, { ok: true, name: display(p) });
});
route('POST', '/api/partner/remove', (req, res, b) => {
  const s = session(req, 'student'); if (!s) return err(res, 401, 'nicht angemeldet');
  const ids = JSON.parse(s.partners || '[]').filter(id => id !== +b.id);
  run('UPDATE sessions SET partners = ? WHERE token = ?', JSON.stringify(ids), s.token); send(res, 200, { ok: true });
});
/** Gelösten Versuch für die Partner am selben PC übernehmen */
function creditPartners(req, a, extra = {}) {
  const ps = sessionPartners(req); if (!ps.length) return [];
  const isExam = a.comp_id && q1('SELECT kind FROM competitions WHERE id = ?', a.comp_id)?.kind === 'exam'; if (isExam) return [];
  const full = q1('SELECT * FROM attempts WHERE id = ?', a.id);
  for (const p of ps) {
    const r = run(`INSERT INTO attempts (user_id, scenario, actual, started, solved, stars, duration, valid, hints, boots, solution, log, comp_id, partner_of, with_names) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      p.id, full.scenario, full.actual, full.started, full.solved, full.stars, full.duration, full.valid, full.hints, full.boots, full.solution, full.log, full.comp_id, full.id, extra.names || null);
    if (full.comp_id) { run('INSERT OR IGNORE INTO comp_entries (comp_id, user_id, joined) VALUES (?, ?, ?)', full.comp_id, p.id, now()); run('UPDATE comp_entries SET attempt_id = ? WHERE comp_id = ? AND user_id = ? AND attempt_id IS NULL', Number(r.lastInsertRowid), full.comp_id, p.id); }
  }
  return ps;
}

// --- Szenario-Versuche
route('POST', '/api/attempt/start', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  if (b.compId) {
    const c = refreshComp(q1('SELECT * FROM competitions WHERE id = ?', +b.compId));
    if (!c || c.status !== 'running' || !compClasses(c).includes(u.class_id)) return err(res, 400, 'Der Wettkampf läuft nicht.');
    run('INSERT OR IGNORE INTO comp_entries (comp_id, user_id, joined) VALUES (?, ?, ?)', c.id, u.id, now());
    const e = q1('SELECT * FROM comp_entries WHERE comp_id = ? AND user_id = ?', c.id, u.id);
    if (c.kind === 'exam') {
      const tasks = JSON.parse(c.tasks || '[]');
      if (e.task_idx >= tasks.length) return send(res, 200, { done: true });
      const ex = q1('SELECT id, started FROM attempts WHERE comp_id = ? AND user_id = ? AND task_idx = ?', c.id, u.id, e.task_idx);
      const task = { idx: e.task_idx, total: tasks.length, ...tasks[e.task_idx] };
      if (ex) return send(res, 200, { id: ex.id, started: ex.started, resumed: true, task });
      const t0 = Math.max(now(), c.started);
      const r = run('INSERT INTO attempts (user_id, scenario, actual, started, comp_id, task_idx) VALUES (?, ?, ?, ?, ?, ?)', u.id, task.scenario, task.actual || null, t0, c.id, e.task_idx);
      return send(res, 200, { id: Number(r.lastInsertRowid), started: t0, task });
    }
    if (e.attempt_id) { const a = q1('SELECT id, started FROM attempts WHERE id = ?', e.attempt_id); if (a) return send(res, 200, { id: a.id, started: a.started, resumed: true }); }
    const r = run('INSERT INTO attempts (user_id, scenario, actual, started, comp_id) VALUES (?, ?, ?, ?, ?)', u.id, c.scenario, c.actual, c.started, c.id);
    run('UPDATE comp_entries SET attempt_id = ? WHERE comp_id = ? AND user_id = ?', Number(r.lastInsertRowid), c.id, u.id);
    return send(res, 200, { id: Number(r.lastInsertRowid), started: c.started });
  }
  if (!SCENARIOS.includes(b.scenario)) return err(res, 400, 'unbekanntes Szenario');
  const t0 = now();
  const r = run('INSERT INTO attempts (user_id, scenario, actual, started) VALUES (?, ?, ?, ?)', u.id, b.scenario, b.actual ? String(b.actual).slice(0, 20) : null, t0);
  send(res, 200, { id: Number(r.lastInsertRowid), started: t0 });
});
route('POST', '/api/attempt/event', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const a = q1('SELECT * FROM attempts WHERE id = ? AND user_id = ? AND solved IS NULL', +b.id, u.id); if (!a) return err(res, 404, 'Versuch nicht gefunden');
  if (b.type === 'act') {
    const log = JSON.parse(a.log || '[]'); if (log.length < 300) log.push([Math.round((now() - a.started) / 1000), String(b.text || '').slice(0, 120)]);
    run('UPDATE attempts SET log = ? WHERE id = ?', JSON.stringify(log), a.id); return send(res, 200, { ok: true });
  }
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
  const partnerList = sessionPartners(req);
  const allNames = [display(u), ...partnerList.map(display)].join(', ');
  run('UPDATE attempts SET solved = ?, stars = ?, duration = ?, valid = ?, with_names = ? WHERE id = ?', t, stars, dur, valid, partnerList.length ? allNames : null, a.id);
  const credited = creditPartners(req, a, { names: allNames });
  // Platz nach Zeit in der Klasse
  const faster = stars > 0 ? q1(`SELECT COUNT(*) AS n FROM (SELECT x.user_id, MIN(x.duration) AS d FROM attempts x JOIN users y ON y.id = x.user_id
    WHERE x.scenario = ? AND x.stars > 0 AND x.valid = 1 AND y.class_id = ? GROUP BY x.user_id) WHERE d < ?`, a.scenario, u.class_id, dur).n : null;
  let comp = null;
  if (a.comp_id && q1("SELECT kind FROM competitions WHERE id = ?", a.comp_id)?.kind === 'exam') {
    comp = { exam: true };
  } else if (a.comp_id) {
    const c = q1('SELECT * FROM competitions WHERE id = ?', a.comp_id);
    const late = c && c.time_limit > 0 && t > c.started + c.time_limit * 60e3;
    const board = c ? compBoard(c) : [];
    comp = { late, rank: board.find(x => x.userId === u.id)?.rank ?? null, of: board.length };
  }
  send(res, 200, {
    comp, stars, duration: dur, valid: !!valid, hints: a.hints, boots: a.boots, solutionViewed: !!a.solution,
    newBestStars: stars > (prevBest?.s ?? -1), newBestTime: stars > 0 && (prevBest?.d == null || dur < prevBest.d),
    firstInClass: !!firstClass, firstOverall: !!firstAll, rankClass: faster != null ? faster + 1 : null, points: stars * STAR_POINTS,
    partners: credited.map(display),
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
  if (a.user_id) for (const p of sessionPartners(req)) run('INSERT INTO quiz_attempts (user_id, topic, questions, answers, started, finished, correct, total, duration, partner_of) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', p.id, a.topic, a.questions, a.answers, a.started, t, correct, ids.length, t - a.started, a.id);
  send(res, 200, { correct, total: ids.length, duration: t - a.started, points: correct * QUIZ_POINTS, counted: !!a.user_id, newBest: a.user_id ? correct > (prev?.c ?? -1) : false });
});

// --- Lernpfad: erledigte Aufträge
route('GET', '/api/tasks/mine', (req, res) => {
  const u = currentUser(req); if (!u) return send(res, 200, { done: [] });
  send(res, 200, { done: qa('SELECT task_id FROM task_done WHERE user_id = ?', u.id).map(r => r.task_id) });
});
route('POST', '/api/tasks/done', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const id = String(b.taskId || ''); if (!/^\d{1,2}-[a-z0-9]{1,20}$/.test(id)) return err(res, 400, 'ungültiger Auftrag');
  for (const p of [u, ...sessionPartners(req)]) run('INSERT OR IGNORE INTO task_done (user_id, task_id, done) VALUES (?, ?, ?)', p.id, id, now());
  send(res, 200, { ok: true });
});
route('GET', '/api/admin/tasks', (req, res, b, q) => {
  const [where, p] = teacherWhere(req.teacher, q);
  const users = qa(`SELECT u.id, u.first, u.last, c.name AS cls, c.stage, tm.name AS team FROM users u JOIN classes c ON c.id = u.class_id LEFT JOIN teams tm ON tm.id = u.team_id WHERE ${where} ORDER BY c.name, u.first, u.last`, ...p);
  const ids = users.map(u => u.id);
  const done = ids.length ? qa(`SELECT user_id, task_id, done FROM task_done WHERE user_id IN (${inList(ids)})`, ...ids) : [];
  send(res, 200, users.map(u => ({ id: u.id, name: display(u), cls: u.cls, stage: u.stage, team: u.team, done: Object.fromEntries(done.filter(d => d.user_id === u.id).map(d => [d.task_id, d.done])) })));
}, 'admin');

// --- Auswertung für die Lehrkraft: Wo hakt es?
route('GET', '/api/admin/analysis', (req, res, b, q) => {
  const [where, p] = teacherWhere(req.teacher, q);
  const users = qa(`SELECT u.id FROM users u JOIN classes c ON c.id = u.class_id WHERE ${where}`, ...p).map(r => r.id);
  if (!users.length) return send(res, 200, { students: 0, quiz: [], topics: [], scenarios: [], mystery: [] });
  const ul = inList(users);
  // Quiz: je Frage Trefferquote und häufigste falsche Antwort
  const qstat = new Map();
  for (const a of qa(`SELECT questions, answers FROM quiz_attempts WHERE finished IS NOT NULL AND partner_of IS NULL AND user_id IN (${ul})`, ...users)) {
    const ans = JSON.parse(a.answers || '{}');
    for (const id of JSON.parse(a.questions)) {
      if (ans[id] === undefined) continue;
      const qq = QUIZ.find(x => x.id === id); if (!qq) continue;
      const s = qstat.get(id) || { id, topic: qq.topic, q: qq.q, right: qq.o[qq.c], asked: 0, correct: 0, wrong: {} };
      s.asked++; if (ans[id] === qq.c) s.correct++; else { const w = qq.o[ans[id]] ?? '?'; s.wrong[w] = (s.wrong[w] || 0) + 1; }
      qstat.set(id, s);
    }
  }
  const quiz = [...qstat.values()].map(s => { const w = Object.entries(s.wrong).sort((a, b2) => b2[1] - a[1])[0]; return { id: s.id, topic: s.topic, topicName: TOPICS[s.topic], q: s.q, right: s.right, asked: s.asked, rate: s.correct / s.asked, wrongTop: w ? { text: w[0], n: w[1] } : null }; })
    .sort((a, b2) => a.rate - b2.rate || b2.asked - a.asked);
  const tmap = new Map();
  for (const s of quiz) { const t = tmap.get(s.topic) || { topic: s.topic, name: s.topicName, asked: 0, correct: 0 }; t.asked += s.asked; t.correct += s.rate * s.asked; tmap.set(s.topic, t); }
  const topics = [...tmap.values()].map(t => ({ ...t, rate: t.correct / t.asked })).sort((a, b2) => a.rate - b2.rate);
  // Szenarien: Versuche, Lösungsquote, Hinweise, Lösung angesehen, Zeit, Starts
  const scenarios = qa(`SELECT scenario, COUNT(*) AS tries, COUNT(DISTINCT user_id) AS students, SUM(solved IS NOT NULL) AS solved,
      SUM(CASE WHEN solved IS NOT NULL AND stars > 0 THEN 1 ELSE 0 END) AS withStars, AVG(hints) AS hints, SUM(solution > 0) AS solution,
      AVG(CASE WHEN solved IS NOT NULL THEN duration END) AS dur, AVG(boots) AS boots
    FROM attempts WHERE partner_of IS NULL AND user_id IN (${ul}) GROUP BY scenario`, ...users)
    .map(r => ({ ...r, rate: r.tries ? r.solved / r.tries : 0 })).sort((a, b2) => a.rate - b2.rate);
  const mystery = qa(`SELECT actual, COUNT(*) AS tries, SUM(solved IS NOT NULL) AS solved, AVG(hints) AS hints FROM attempts WHERE scenario = 'mystery' AND actual IS NOT NULL AND partner_of IS NULL AND user_id IN (${ul}) GROUP BY actual`, ...users)
    .map(r => ({ ...r, rate: r.solved / r.tries })).sort((a, b2) => a.rate - b2.rate);
  send(res, 200, { students: users.length, quiz, topics, scenarios, mystery });
}, 'admin');

// --- Installationsprotokolle (LF2 05)
route('POST', '/api/osinstall/submit', (req, res, b) => {
  const u = currentUser(req); if (!u) return send(res, 200, { offline: true });
  const data = JSON.stringify(b).slice(0, 60000);
  const os = b.os === 'win' ? 'win' : 'ubu', target = b.target === 'vm' ? 'vm' : 'pc';
  for (const p of [u, ...sessionPartners(req)]) run('INSERT INTO os_installs (user_id, os, target, order_id, data, score, max, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', p.id, os, target, String(b.order || '').slice(0, 30), data, Math.max(0, +b.score || 0), Math.max(0, +b.max || 0), now());
  send(res, 200, { ok: true });
});
route('GET', '/api/admin/osinstalls', (req, res, b, q) => {
  const [where, p] = teacherWhere(req.teacher, q);
  const rows = qa(`SELECT o.id, o.os, o.target, o.order_id, o.score, o.max, o.created, u.first, u.last, c.name AS cls FROM os_installs o JOIN users u ON u.id = o.user_id JOIN classes c ON c.id = u.class_id WHERE ${where} ORDER BY o.created DESC LIMIT 500`, ...p);
  send(res, 200, rows.map(r => ({ id: r.id, name: display(r), cls: r.cls, os: r.os, target: r.target, order: r.order_id, score: r.score, max: r.max, created: r.created })));
}, 'admin');
route('GET', '/api/admin/osinstalls/:id', (req, res, b, q, prm) => {
  const r = q1('SELECT o.*, u.class_id FROM os_installs o JOIN users u ON u.id = o.user_id WHERE o.id = ?', +prm.id);
  if (!r || !ownClassIds(req.teacher).includes(r.class_id)) return err(res, 404, 'nicht gefunden');
  send(res, 200, JSON.parse(r.data));
}, 'admin');

// --- Datensicherung (nur Administratoren): alle Tabellen als JSON
const BACKUP_SKIP = new Set(['sessions']);
const tableNames = () => qa("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map(r => r.name);
route('GET', '/api/admin/backup', (req, res) => {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const body = backupJSON();
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'Content-Disposition': `attachment; filename="mainboard3d-sicherung-${stamp}.json"` });
  res.end(body);
}, 'super');
// Automatische tägliche Sicherung in <Datenordner>/backups (BACKUP_KEEP Tage aufheben)
const BACKUP_DIR = path.join(path.dirname(DB_PATH), 'backups');
const BACKUP_KEEP = Math.max(1, +(process.env.BACKUP_KEEP || 14));
function backupJSON() {
  const tables = {};
  for (const t of tableNames()) if (!BACKUP_SKIP.has(t)) tables[t] = qa(`SELECT * FROM "${t}"`);
  return JSON.stringify({ app: 'mainboard-3d', version: 1, created: now(), tables });
}
function autoBackup() {
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const day = new Date().toISOString().slice(0, 10), file = path.join(BACKUP_DIR, `auto-${day}.json`);
    if (!fs.existsSync(file)) { fs.writeFileSync(file + '.tmp', backupJSON()); fs.renameSync(file + '.tmp', file); console.log('Automatische Sicherung:', file); }
    const old = fs.readdirSync(BACKUP_DIR).filter(f => /^auto-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse().slice(BACKUP_KEEP);
    for (const f of old) fs.unlinkSync(path.join(BACKUP_DIR, f));
  } catch (e) { console.error('Automatische Sicherung fehlgeschlagen:', e.message); }
}
setTimeout(autoBackup, 60e3); setInterval(autoBackup, 3600e3);
route('GET', '/api/admin/backups', (req, res) => {
  let list = []; try { list = fs.readdirSync(BACKUP_DIR).filter(f => f.endsWith('.json')).sort().reverse().map(f => ({ name: f, size: fs.statSync(path.join(BACKUP_DIR, f)).size })); } catch { }
  send(res, 200, { dir: BACKUP_DIR, keep: BACKUP_KEEP, list });
}, 'super');
route('GET', '/api/admin/backups/:name', (req, res, b, q, prm) => {
  const name = decodeURIComponent(prm.name); if (!/^[\w.-]+\.json$/.test(name)) return err(res, 400, 'ungültiger Name');
  const file = path.join(BACKUP_DIR, name); if (!fs.existsSync(file)) return err(res, 404, 'nicht gefunden');
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="mainboard3d-${name}"` });
  fs.createReadStream(file).pipe(res);
}, 'super');
route('POST', '/api/admin/restore', (req, res, b) => {
  if (b?.app !== 'mainboard-3d' || !b.tables || typeof b.tables !== 'object') return err(res, 400, 'Das ist keine Sicherung von Mainboard 3D.');
  const existing = new Set(tableNames()), counts = {};
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN');
  try {
    for (const [t, rows] of Object.entries(b.tables)) {
      if (!existing.has(t) || BACKUP_SKIP.has(t) || !Array.isArray(rows)) continue;
      const have = new Set(qa(`PRAGMA table_info("${t}")`).map(c => c.name));
      run(`DELETE FROM "${t}"`);
      for (const r of rows) {
        const cols = Object.keys(r).filter(c => have.has(c)); if (!cols.length) continue;
        run(`INSERT INTO "${t}" (${cols.map(c => `"${c}"`).join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map(c => r[c]));
      }
      counts[t] = rows.length;
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); db.exec('PRAGMA foreign_keys = ON'); return err(res, 400, 'Einspielen fehlgeschlagen: ' + e.message); }
  db.exec('PRAGMA foreign_keys = ON');
  send(res, 200, { ok: true, counts });
}, 'super');

// --- Ranglisten
route('GET', '/api/leaderboard', (req, res, b, query) => {
  const u = currentUser(req);
  const [w, p] = scopeWhere(query, u);
  const all = standings(w, p);
  const list = all.filter(s => s.total > 0 || query.all);
  send(res, 200, { standings: list, teams: teamStandings(all), classes: classStandings(all), records: scenarioRecords(w, p), starPoints: STAR_POINTS, quizPoints: QUIZ_POINTS, me: u?.id ?? null });
});

// --- Wettkampf: Hilfen
const compClasses = (c) => JSON.parse(c.class_ids);
function refreshComp(c) {
  if (c && c.status === 'running' && c.time_limit > 0 && now() > c.started + c.time_limit * 60e3) {
    run("UPDATE competitions SET status = 'finished', ended = ? WHERE id = ?", c.started + c.time_limit * 60e3, c.id);
    return q1('SELECT * FROM competitions WHERE id = ?', c.id);
  }
  return c;
}
function compBoard(c) {
  const rows = qa(`SELECT e.user_id, e.joined, u.first, u.last, u.team_id, tm.name AS team, cl.name AS cls, a.solved, a.stars, a.hints, a.boots, a.started
    FROM comp_entries e JOIN users u ON u.id = e.user_id JOIN classes cl ON cl.id = u.class_id LEFT JOIN teams tm ON tm.id = u.team_id LEFT JOIN attempts a ON a.id = e.attempt_id WHERE e.comp_id = ?`, c.id);
  const limitEnd = c.time_limit > 0 && c.started ? c.started + c.time_limit * 60e3 : Infinity;
  const list = rows.map(r => {
    const solved = r.solved && r.solved <= limitEnd && r.stars > 0;
    return { userId: r.user_id, name: display(r), cls: r.cls, teamId: r.team_id || null, team: r.team || null, joined: r.joined, solved: !!solved, late: !!r.solved && !solved,
      time: r.solved && c.started ? r.solved - c.started : null, stars: r.stars ?? null, hints: r.hints ?? 0, boots: r.boots ?? 0, playing: !!r.started && !r.solved };
  });
  list.sort((x, y) => (y.solved - x.solved) || (x.solved ? x.time - y.time || y.stars - x.stars : y.boots - x.boots) || x.name.localeCompare(y.name));
  let rank = 0; list.forEach(x => { if (x.solved) x.rank = ++rank; else x.rank = null; });
  return list;
}
/** Team-Wertung im Wettkampf: Anteil gelöst, dann Durchschnittszeit */
function compTeamBoard(board) {
  const map = new Map();
  for (const r of board) {
    const k = r.teamId || 'none'; const t = map.get(k) || { name: r.team || 'ohne Team', cls: r.cls, n: 0, solved: 0, times: [] };
    t.n++; if (r.solved) { t.solved++; t.times.push(r.time); } map.set(k, t);
  }
  const list = [...map.entries()].filter(([k]) => k !== 'none').map(([id, t]) => ({ id, name: t.name, cls: t.cls, members: t.n, solved: t.solved, ratio: t.solved / t.n, avgTime: t.times.length ? Math.round(t.times.reduce((a, b) => a + b, 0) / t.times.length) : null }));
  list.sort((a, b) => b.ratio - a.ratio || (a.avgTime ?? 1e12) - (b.avgTime ?? 1e12));
  list.forEach((t, i) => t.rank = t.solved ? i + 1 : null);
  return list;
}
function compPublic(c, withScenario) {
  return { id: c.id, kind: c.kind || 'comp', options: JSON.parse(c.options || '{}'), tasks: c.kind === 'exam' ? JSON.parse(c.tasks || '[]').length : null,
    title: c.title, status: c.status, hints: !!c.hints, timeLimit: c.time_limit, started: c.started, ended: c.ended,
    scenario: withScenario ? c.scenario : null, actual: withScenario ? c.actual : null, mystery: c.scenario === 'mystery' };
}

// --- Reparaturberichte + Prüfung (Schüler)
const clip = (t) => String(t || '').trim().slice(0, 2000);
route('POST', '/api/report', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const a = q1('SELECT * FROM attempts WHERE id = ? AND user_id = ?', +b.attemptId, u.id); if (!a) return err(res, 404, 'Versuch nicht gefunden');
  if (!a.solved && !a.skipped) return err(res, 400, 'Der Bericht kommt erst nach der Reparatur.');
  const c = a.comp_id ? refreshComp(q1('SELECT * FROM competitions WHERE id = ?', a.comp_id)) : null;
  const exam = c?.kind === 'exam';
  if (exam && c.status !== 'running' && now() > (c.ended || 0) + 5 * 60e3) return err(res, 400, 'Die Prüfung ist vorbei.');
  if (exam && a.solved && [b.symptom, b.cause, b.action, b.result].some(x => clip(x).length < 3)) return err(res, 400, 'Bitte alle vier Felder ausfüllen.');
  const ex = q1('SELECT id FROM reports WHERE attempt_id = ?', a.id);
  if (ex) run('UPDATE reports SET symptom = ?, cause = ?, action = ?, result = ? WHERE id = ?', clip(b.symptom), clip(b.cause), clip(b.action), clip(b.result), ex.id);
  else run('INSERT INTO reports (attempt_id, user_id, symptom, cause, action, result, created) VALUES (?, ?, ?, ?, ?, ?, ?)', a.id, u.id, clip(b.symptom), clip(b.cause), clip(b.action), clip(b.result), now());
  if (exam) {
    const e = q1('SELECT * FROM comp_entries WHERE comp_id = ? AND user_id = ?', c.id, u.id);
    const total = JSON.parse(c.tasks || '[]').length;
    if (e && e.task_idx === a.task_idx) {
      run('UPDATE comp_entries SET task_idx = task_idx + 1 WHERE comp_id = ? AND user_id = ?', c.id, u.id);
      if (a.task_idx + 1 >= total) run('UPDATE comp_entries SET finished = ? WHERE comp_id = ? AND user_id = ?', now(), c.id, u.id);
    }
  }
  send(res, 200, { ok: true });
});
route('POST', '/api/exam/skip', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const a = q1('SELECT * FROM attempts WHERE id = ? AND user_id = ? AND solved IS NULL', +b.attemptId, u.id); if (!a) return err(res, 404, 'Versuch nicht gefunden');
  const c = refreshComp(q1('SELECT * FROM competitions WHERE id = ?', a.comp_id));
  if (c?.kind !== 'exam' || c.status !== 'running') return err(res, 400, 'Überspringen geht nur in einer laufenden Prüfung.');
  run('UPDATE attempts SET skipped = 1, duration = ? WHERE id = ?', now() - a.started, a.id);
  send(res, 200, { ok: true });
});

// --- Wettkampf: Schüler
route('GET', '/api/comp/current', (req, res) => {
  const u = currentUser(req); if (!u) return send(res, 200, { comp: null, now: now() });
  const list = qa("SELECT * FROM competitions WHERE status IN ('lobby', 'running') OR (status IN ('finished', 'cancelled') AND ended > ?) ORDER BY id DESC", now() - 15 * 60e3)
    .map(refreshComp).filter(c => compClasses(c).includes(u.class_id));
  const c = list.find(x => x.status === 'lobby' || x.status === 'running') || list[0];
  if (!c) return send(res, 200, { stage: u.stage ?? 99, comp: null, now: now() });
  const entry = q1('SELECT * FROM comp_entries WHERE comp_id = ? AND user_id = ?', c.id, u.id);
  if (c.kind === 'exam') {
    const tasks = JSON.parse(c.tasks || '[]'), idx = entry?.task_idx ?? 0;
    const cur = entry ? q1('SELECT id, solved, skipped FROM attempts WHERE comp_id = ? AND user_id = ? AND task_idx = ?', c.id, u.id, idx) : null;
    return send(res, 200, { stage: u.stage ?? 99, comp: compPublic(c, false), now: now(), joined: !!entry,
      exam: { total: tasks.length, idx, done: idx >= tasks.length, pendingReport: cur && (cur.solved || cur.skipped) ? cur.id : null,
        task: c.status === 'running' && idx < tasks.length ? { idx, ...tasks[idx] } : null },
      count: q1('SELECT COUNT(*) AS n FROM comp_entries WHERE comp_id = ?', c.id).n });
  }
  const board = compBoard(c);
  const opt = JSON.parse(c.options || '{}');
  const tb = opt.teams ? compTeamBoard(board) : null;
  send(res, 200, { stage: u.stage ?? 99, comp: compPublic(c, c.status !== 'lobby'), now: now(), joined: !!entry, me: board.find(x => x.userId === u.id) || null,
    count: board.length, top: board.slice(0, 5).map(({ userId, ...r }) => r), teams: tb ? tb.slice(0, 5) : null, myTeam: tb && u.team_id ? tb.find(t => t.id === u.team_id) || null : null });
});
route('POST', '/api/comp/join', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const c = refreshComp(q1('SELECT * FROM competitions WHERE id = ?', +b.id));
  if (!c || !['lobby', 'running'].includes(c.status) || !compClasses(c).includes(u.class_id)) return err(res, 400, 'Wettkampf nicht verfügbar');
  run('INSERT OR IGNORE INTO comp_entries (comp_id, user_id, joined) VALUES (?, ?, ?)', c.id, u.id, now());
  send(res, 200, { ok: true });
});

// --- Lehrkräfte
const currentTeacher = (req) => { const s = session(req, 'admin'); return s ? q1('SELECT * FROM teachers WHERE id = ?', s.user_id) : null; };
const ownClassIds = (t) => (t.is_admin ? qa('SELECT id FROM classes') : qa('SELECT id FROM classes WHERE teacher_id = ? UNION SELECT class_id AS id FROM class_teachers WHERE teacher_id = ?', t.id, t.id)).map(r => r.id);
/** Eigentümer (angelegt/zugewiesen) oder Administrator – darf löschen und Berechtigte verwalten */
const isClassOwner = (t, cid) => !!t.is_admin || !!q1('SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?', +cid, t.id);
// Vergleich ohne Groß-/Kleinschreibung und Leerzeichen („TAI 10a“ = „tai10A“)
const normKey = (s) => String(s || '').toLocaleLowerCase('de').replace(/[\s._-]+/g, '');
function findClass(name, year, exceptId = 0) {
  return qa('SELECT c.*, t.name AS owner FROM classes c LEFT JOIN teachers t ON t.id = c.teacher_id WHERE c.year = ? AND c.id != ?', year, +exceptId).find(c => normKey(c.name) === normKey(name)) || null;
}
function findStudent(classId, first, last) {
  return qa('SELECT * FROM users WHERE class_id = ?', +classId).find(u => normKey(u.first) === normKey(first) && normKey(u.last) === normKey(last)) || null;
}
const ownsClass = (t, cid) => ownClassIds(t).includes(+cid);
const ownsStudent = (t, uid) => { const u = q1('SELECT class_id FROM users WHERE id = ?', +uid); return !!u && ownsClass(t, u.class_id); };
const inList = (ids) => ids.length ? ids.map(() => '?').join(',') : 'NULL';

route('POST', '/api/admin/login', (req, res, b) => {
  const key = 't:' + String(b.username || 'admin').trim().toLowerCase();
  if (failCount(key) >= 5) return err(res, 429, 'Zu viele falsche Passwörter für dieses Lehrerkonto. Bitte 5 Minuten warten.');
  { const bl = blocked(req); if (bl) return err(res, 429, bl); }
  const t = q1('SELECT * FROM teachers WHERE username = ?', String(b.username || 'admin').trim());
  if (!t || !checkPw(String(b.password || ''), t.pw)) { noteFail(key, 'ip:' + req.socket.remoteAddress); return err(res, 401, 'Benutzername oder Passwort falsch.'); }
  fails.delete(key);
  send(res, 200, { ok: true }, { 'Set-Cookie': makeSession(res, 'admin', t.id) });
});
route('POST', '/api/admin/logout', (req, res) => { const t = cookies(req).mb3d_admin; if (t) run('DELETE FROM sessions WHERE token = ?', t); send(res, 200, { ok: true }, { 'Set-Cookie': 'mb3d_admin=; Path=/; Max-Age=0' }); });
route('GET', '/api/admin/me', (req, res) => {
  const t = currentTeacher(req);
  send(res, 200, { admin: !!t, teacher: t ? { id: t.id, name: t.name, username: t.username, isAdmin: !!t.is_admin, mustChange: !!t.must_change } : null });
});
route('POST', '/api/admin/password', (req, res, b) => {
  if (String(b.password || '').length < 6) return err(res, 400, 'Mindestens 6 Zeichen.');
  run('UPDATE teachers SET pw = ?, must_change = 0 WHERE id = ?', hashPw(String(b.password)), req.teacher.id);
  send(res, 200, { ok: true });
}, 'admin');
route('GET', '/api/admin/teachers', (req, res) => send(res, 200, qa(`SELECT t.id, t.name, t.username, t.is_admin, t.created,
  (SELECT COUNT(*) FROM classes c WHERE c.teacher_id = t.id) AS classes, (SELECT COUNT(*) FROM class_teachers ct WHERE ct.teacher_id = t.id) AS shared FROM teachers t ORDER BY t.name`)), 'super');
route('POST', '/api/admin/teachers', (req, res, b) => {
  const name = String(b.name || '').trim().slice(0, 50), username = String(b.username || '').trim().toLowerCase();
  if (!name) return err(res, 400, 'Bitte einen Namen angeben.');
  if (!/^[a-z0-9._-]{2,30}$/.test(username)) return err(res, 400, 'Benutzername: 2–30 Zeichen, nur a–z, 0–9, Punkt, Minus.');
  if (String(b.password || '').length < 6) return err(res, 400, 'Start-Passwort: mindestens 6 Zeichen.');
  const sameUser = q1('SELECT name FROM teachers WHERE username = ?', username);
  if (sameUser) return err(res, 409, `Den Benutzernamen „${username}“ gibt es schon (${sameUser.name}).`);
  const sameName = qa('SELECT name, username FROM teachers').find(t => normKey(t.name) === normKey(name));
  if (sameName && !b.force) return err(res, 409, `Eine Lehrkraft „${sameName.name}“ gibt es schon (Benutzername ${sameName.username}).`);
  run('INSERT INTO teachers (name, username, pw, is_admin, must_change, created) VALUES (?, ?, ?, ?, 1, ?)', name, username, hashPw(String(b.password)), b.isAdmin ? 1 : 0, now());
  send(res, 200, { ok: true });
}, 'super');
route('GET', '/api/admin/check/teacher', (req, res, b, q) => {
  const u = String(q.username || '').trim().toLowerCase(), n = String(q.name || '').trim();
  const byUser = u ? q1('SELECT name, username FROM teachers WHERE username = ?', u) : null;
  const byName = n ? qa('SELECT name, username FROM teachers').find(t => normKey(t.name) === normKey(n)) || null : null;
  send(res, 200, { username: byUser, name: byName });
}, 'super');
// Liste aller Lehrkräfte (nur Name) – zum Hinzufügen als Berechtigte
route('GET', '/api/admin/teacher-names', (req, res) => send(res, 200, qa('SELECT id, name, username FROM teachers ORDER BY name')), 'admin');
route('POST', '/api/admin/teachers/:id/password', (req, res, b, q, m) => {
  if (String(b.password || '').length < 6) return err(res, 400, 'Mindestens 6 Zeichen.');
  run('UPDATE teachers SET pw = ?, must_change = 1 WHERE id = ?', hashPw(String(b.password)), +m.id);
  run("DELETE FROM sessions WHERE user_id = ? AND role = 'admin'", +m.id);
  send(res, 200, { ok: true });
}, 'super');
route('PATCH', '/api/admin/teachers/:id', (req, res, b, q, m) => {
  if (+m.id === req.teacher.id && b.isAdmin === false) return err(res, 400, 'Du kannst dir die Admin-Rechte nicht selbst entziehen.');
  if (b.isAdmin !== undefined) run('UPDATE teachers SET is_admin = ? WHERE id = ?', b.isAdmin ? 1 : 0, +m.id);
  if (b.name) run('UPDATE teachers SET name = ? WHERE id = ?', String(b.name).trim().slice(0, 50), +m.id);
  send(res, 200, { ok: true });
}, 'super');
route('DELETE', '/api/admin/teachers/:id', (req, res, b, q, m) => {
  if (+m.id === req.teacher.id) return err(res, 400, 'Du kannst dein eigenes Konto nicht löschen.');
  run('UPDATE classes SET teacher_id = ? WHERE teacher_id = ?', req.teacher.id, +m.id);
  run('DELETE FROM class_teachers WHERE teacher_id = ?', +m.id);
  run("DELETE FROM sessions WHERE user_id = ? AND role = 'admin'", +m.id);
  run('DELETE FROM teachers WHERE id = ?', +m.id);
  send(res, 200, { ok: true });
}, 'super');

// --- Klassen
route('GET', '/api/admin/classes', (req, res) => {
  const ids = ownClassIds(req.teacher);
  const rows = qa(`SELECT c.*, t.name AS owner, (SELECT COUNT(*) FROM users u WHERE u.class_id = c.id) AS students FROM classes c LEFT JOIN teachers t ON t.id = c.teacher_id
    WHERE c.id IN (${inList(ids)}) ORDER BY c.year DESC, c.name`, ...ids);
  const shared = qa(`SELECT ct.class_id, t.id, t.name FROM class_teachers ct JOIN teachers t ON t.id = ct.teacher_id WHERE ct.class_id IN (${inList(ids)}) ORDER BY t.name`, ...ids);
  send(res, 200, rows.map(c => ({ ...c, isOwner: isClassOwner(req.teacher, c.id), shared: shared.filter(x => x.class_id === c.id).map(({ id, name }) => ({ id, name })) })));
}, 'admin');
route('PATCH', '/api/admin/classes/:id/stage', (req, res, b, q, prm) => {
  const id = +prm.id; if (!ownClassIds(req.teacher).includes(id)) return err(res, 403, 'Nicht deine Klasse');
  const st = Math.round(+b.stage); if (!(st >= 1 && st <= 10) && st !== 99) return err(res, 400, 'ungültige Stufe');
  run('UPDATE classes SET stage = ? WHERE id = ?', st, id); send(res, 200, { ok: true, stage: st });
}, 'admin');
route('POST', '/api/admin/classes', (req, res, b) => {
  const name = String(b.name || '').trim().slice(0, 40), year = String(b.year || '').trim();
  if (!name) return err(res, 400, 'Bitte einen Klassennamen angeben.');
  if (!/^\d{4}\/\d{4}$/.test(year)) return err(res, 400, 'Schuljahr bitte im Format 2025/2026.');
  if (+year.slice(5) !== +year.slice(0, 4) + 1) return err(res, 400, 'Das Schuljahr muss zwei aufeinanderfolgende Jahre haben, z. B. 2026/2027.');
  const dup = findClass(name, year);
  if (dup) return err(res, 409, ownClassIds(req.teacher).includes(dup.id)
    ? `Die Klasse „${dup.name}“ (${year}) gibt es schon – Code ${dup.code}.`
    : `Die Klasse „${dup.name}“ (${year}) gibt es schon (angelegt von ${dup.owner || 'einer anderen Lehrkraft'}). Bitte dort oder beim Administrator als Berechtigte(n) eintragen lassen.`);
  const code = newCode();
  run('INSERT INTO classes (name, year, code, created, teacher_id) VALUES (?, ?, ?, ?, ?)', name, year, code, now(), req.teacher.id);
  send(res, 200, { ok: true, code });
}, 'admin');
route('PATCH', '/api/admin/classes/:id', (req, res, b, q, m) => {
  if (!ownsClass(req.teacher, m.id)) return err(res, 403, 'Das ist nicht deine Klasse.');
  const c = q1('SELECT * FROM classes WHERE id = ?', +m.id);
  if (b.name !== undefined || b.year !== undefined) {
    const nn = b.name !== undefined ? String(b.name).trim().slice(0, 40) || c.name : c.name, ny = b.year !== undefined && /^\d{4}\/\d{4}$/.test(b.year) ? b.year : c.year;
    const dup = findClass(nn, ny, c.id); if (dup) return err(res, 409, `Die Klasse „${dup.name}“ (${ny}) gibt es schon.`);
  }
  if (b.name !== undefined) run('UPDATE classes SET name = ? WHERE id = ?', String(b.name).trim().slice(0, 40) || c.name, c.id);
  if (b.year !== undefined && /^\d{4}\/\d{4}$/.test(b.year)) run('UPDATE classes SET year = ? WHERE id = ?', b.year, c.id);
  if (b.active !== undefined) run('UPDATE classes SET active = ? WHERE id = ?', b.active ? 1 : 0, c.id);
  if (b.newCode) run('UPDATE classes SET code = ? WHERE id = ?', newCode(), c.id);
  if (b.teacherId && req.teacher.is_admin && q1('SELECT 1 FROM teachers WHERE id = ?', +b.teacherId)) run('UPDATE classes SET teacher_id = ? WHERE id = ?', +b.teacherId, c.id);
  send(res, 200, { ok: true });
}, 'admin');
route('GET', '/api/admin/check/class', (req, res, b, q) => {
  const dup = findClass(String(q.name || '').trim(), String(q.year || '').trim(), +q.except || 0);
  send(res, 200, { exists: !!dup, mine: dup ? ownClassIds(req.teacher).includes(dup.id) : false, owner: dup?.owner || null, name: dup?.name || null });
}, 'admin');
route('POST', '/api/admin/classes/:id/teachers', (req, res, b, q, m) => {
  if (!isClassOwner(req.teacher, m.id)) return err(res, 403, 'Berechtigte kann nur die Lehrkraft eintragen, der die Klasse gehört (oder ein Administrator).');
  const c = q1('SELECT * FROM classes WHERE id = ?', +m.id), t = q1('SELECT * FROM teachers WHERE id = ?', +b.teacherId);
  if (!c || !t) return err(res, 400, 'Unbekannte Klasse oder Lehrkraft.');
  if (t.id === c.teacher_id) return err(res, 409, `${t.name} ist bereits Eigentümer dieser Klasse.`);
  if (q1('SELECT 1 FROM class_teachers WHERE class_id = ? AND teacher_id = ?', c.id, t.id)) return err(res, 409, `${t.name} ist bereits berechtigt.`);
  run('INSERT INTO class_teachers (class_id, teacher_id, added) VALUES (?, ?, ?)', c.id, t.id, now()); send(res, 200, { ok: true, name: t.name });
}, 'admin');
route('DELETE', '/api/admin/classes/:id/teachers/:tid', (req, res, b, q, m) => {
  if (!isClassOwner(req.teacher, m.id) && +m.tid !== req.teacher.id) return err(res, 403, 'Kein Zugriff.');
  run('DELETE FROM class_teachers WHERE class_id = ? AND teacher_id = ?', +m.id, +m.tid); send(res, 200, { ok: true });
}, 'admin');
route('DELETE', '/api/admin/classes/:id', (req, res, b, q, m) => {
  if (!isClassOwner(req.teacher, m.id)) return err(res, 403, 'Löschen darf nur die Lehrkraft, der die Klasse gehört (oder ein Administrator).');
  run('DELETE FROM classes WHERE id = ?', +m.id); send(res, 200, { ok: true });
}, 'admin');

// --- Schüler
function teacherWhere(t, q) {
  const ids = ownClassIds(t);
  if (q.classId) return ids.includes(+q.classId) ? ['c.id = ?', [+q.classId]] : ['0', []];
  return [`c.id IN (${inList(ids)})`, ids];
}
route('GET', '/api/admin/students', (req, res, b, q) => {
  const [where, p] = teacherWhere(req.teacher, q);
  const st = standings(where, p);
  const extra = new Map(qa(`SELECT u.id, u.created, u.last_login FROM users u JOIN classes c ON c.id = u.class_id WHERE ${where}`, ...p).map(r => [r.id, r]));
  send(res, 200, st.map(s => ({ ...s, created: extra.get(s.id)?.created, lastLogin: extra.get(s.id)?.last_login })));
}, 'admin');
// --- Teams (Lehrkraft)
route('GET', '/api/admin/teams', (req, res, b, q) => {
  const ids = ownClassIds(req.teacher).filter(id => !q.classId || id === +q.classId);
  send(res, 200, qa(`SELECT t.id, t.name, t.class_id AS classId, (SELECT COUNT(*) FROM users u WHERE u.team_id = t.id) AS n FROM teams t WHERE t.class_id IN (${inList(ids)}) ORDER BY t.name`, ...ids));
}, 'admin');
route('POST', '/api/admin/teams', (req, res, b) => {
  if (!ownsClass(req.teacher, b.classId)) return err(res, 403, 'kein Zugriff');
  const name = String(b.name || '').trim().slice(0, 30); if (!name) return err(res, 400, 'Bitte einen Namen eingeben.');
  const r = run('INSERT INTO teams (class_id, name, created) VALUES (?, ?, ?)', +b.classId, name, now()); send(res, 200, { ok: true, id: Number(r.lastInsertRowid) });
}, 'admin');
route('PATCH', '/api/admin/teams/:id', (req, res, b, q, m) => {
  const t = q1('SELECT * FROM teams WHERE id = ?', +m.id); if (!t || !ownsClass(req.teacher, t.class_id)) return err(res, 403, 'kein Zugriff');
  const name = String(b.name || '').trim().slice(0, 30); if (name) run('UPDATE teams SET name = ? WHERE id = ?', name, t.id); send(res, 200, { ok: true });
}, 'admin');
route('DELETE', '/api/admin/teams/:id', (req, res, b, q, m) => {
  const t = q1('SELECT * FROM teams WHERE id = ?', +m.id); if (!t || !ownsClass(req.teacher, t.class_id)) return err(res, 403, 'kein Zugriff');
  run('UPDATE users SET team_id = NULL WHERE team_id = ?', t.id); run('DELETE FROM teams WHERE id = ?', t.id); send(res, 200, { ok: true });
}, 'admin');
route('POST', '/api/admin/students/:id/team', (req, res, b, q, m) => {
  const u = q1('SELECT * FROM users WHERE id = ?', +m.id); if (!u || !ownsClass(req.teacher, u.class_id)) return err(res, 403, 'kein Zugriff');
  const t = b.teamId ? q1('SELECT * FROM teams WHERE id = ? AND class_id = ?', +b.teamId, u.class_id) : null;
  if (b.teamId && !t) return err(res, 400, 'Team gehört nicht zur Klasse.');
  run('UPDATE users SET team_id = ? WHERE id = ?', t ? t.id : null, u.id); send(res, 200, { ok: true });
}, 'admin');
route('POST', '/api/admin/teams/random', (req, res, b) => {
  if (!ownsClass(req.teacher, b.classId)) return err(res, 403, 'kein Zugriff');
  const size = Math.max(2, Math.min(6, Math.round(+b.size || 3)));
  const users = shuffle(qa('SELECT id FROM users WHERE class_id = ?', +b.classId)); if (!users.length) return err(res, 400, 'Die Klasse hat noch keine Schüler.');
  const n = Math.max(1, Math.round(users.length / size));
  const old = qa('SELECT id FROM teams WHERE class_id = ?', +b.classId).map(r => r.id);
  run('UPDATE users SET team_id = NULL WHERE class_id = ?', +b.classId); if (old.length) run(`DELETE FROM teams WHERE id IN (${inList(old)})`, ...old);
  const NAMES = ['Team CPU', 'Team RAM', 'Team SSD', 'Team GPU', 'Team BIOS', 'Team Chipsatz', 'Team Netzteil', 'Team PCIe', 'Team USB', 'Team LAN', 'Team Kühler', 'Team Takt'];
  const tids = Array.from({ length: n }, (_, i) => Number(run('INSERT INTO teams (class_id, name, created) VALUES (?, ?, ?)', +b.classId, NAMES[i] || 'Team ' + (i + 1), now()).lastInsertRowid));
  users.forEach((u, i) => run('UPDATE users SET team_id = ? WHERE id = ?', tids[i % n], u.id));
  send(res, 200, { ok: true, teams: n });
}, 'admin');

route('GET', '/api/admin/students/:id/attempts', (req, res, b, q, m) => {
  if (!ownsStudent(req.teacher, m.id)) return err(res, 403, 'kein Zugriff');
  send(res, 200, {
    scenarios: qa('SELECT a.*, rp.symptom, rp.cause, rp.action, rp.result FROM attempts a LEFT JOIN reports rp ON rp.attempt_id = a.id WHERE a.user_id = ? ORDER BY a.started DESC', +m.id),
    quiz: qa('SELECT id, topic, started, finished, correct, total, duration FROM quiz_attempts WHERE user_id = ? ORDER BY started DESC', +m.id),
  });
}, 'admin');
route('POST', '/api/admin/students/:id/password', (req, res, b, q, m) => {
  if (!ownsStudent(req.teacher, m.id)) return err(res, 403, 'kein Zugriff');
  if (String(b.password || '').length < 4) return err(res, 400, 'Mindestens 4 Zeichen.');
  run('UPDATE users SET pw = ? WHERE id = ?', hashPw(String(b.password)), +m.id);
  run("DELETE FROM sessions WHERE user_id = ? AND role = 'student'", +m.id);
  send(res, 200, { ok: true });
}, 'admin');
route('DELETE', '/api/admin/students/:id', (req, res, b, q, m) => {
  if (!ownsStudent(req.teacher, m.id)) return err(res, 403, 'kein Zugriff');
  run('DELETE FROM users WHERE id = ?', +m.id); run("DELETE FROM sessions WHERE user_id = ? AND role = 'student'", +m.id); send(res, 200, { ok: true });
}, 'admin');
route('DELETE', '/api/admin/attempts/:id', (req, res, b, q, m) => {
  const a = q1('SELECT user_id FROM attempts WHERE id = ?', +m.id);
  if (!a || !ownsStudent(req.teacher, a.user_id)) return err(res, 403, 'kein Zugriff');
  run('DELETE FROM attempts WHERE id = ?', +m.id); send(res, 200, { ok: true });
}, 'admin');
route('DELETE', '/api/admin/quiz/:id', (req, res, b, q, m) => {
  const a = q1('SELECT user_id FROM quiz_attempts WHERE id = ?', +m.id);
  if (!a || !ownsStudent(req.teacher, a.user_id)) return err(res, 403, 'kein Zugriff');
  run('DELETE FROM quiz_attempts WHERE id = ?', +m.id); send(res, 200, { ok: true });
}, 'admin');
route('GET', '/api/admin/export.csv', (req, res, b, q) => {
  const [where, p] = teacherWhere(req.teacher, q);
  const st = standings(where, p).sort((a, b) => b.total - a.total);
  const head = ['Name', 'Klasse', 'Schuljahr', 'Sterne', 'Szenarien gelöst', 'Szenario-Punkte', 'Quiz richtig', 'Quiz-Punkte', 'Gesamtpunkte', ...SCENARIOS.map(s => 'Sterne ' + s)];
  const rows = st.map(s => [s.name, s.cls, s.year, s.stars, s.solved, s.scenPoints, s.quizCorrect, s.quizPoints, s.total, ...SCENARIOS.map(x => s.scen[x]?.stars ?? '')]);
  const csv = '﻿' + [head, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="mainboard3d-ergebnisse.csv"' });
  res.end(csv);
}, 'admin');

// --- Prüfung: Auswertung
function examBoard(c) {
  const tasks = JSON.parse(c.tasks || '[]'), opt = JSON.parse(c.options || '{}');
  const limitEnd = c.time_limit > 0 && c.started ? c.started + c.time_limit * 60e3 : Infinity;
  const rows = qa(`SELECT e.user_id, e.task_idx, e.finished, u.first, u.last, cl.name AS cls FROM comp_entries e JOIN users u ON u.id = e.user_id JOIN classes cl ON cl.id = u.class_id WHERE e.comp_id = ? ORDER BY cl.name, u.first`, c.id);
  return rows.map(r => {
    const atts = qa(`SELECT a.*, rp.id AS rid, rp.symptom, rp.cause, rp.action, rp.result, rp.points, rp.comment FROM attempts a LEFT JOIN reports rp ON rp.attempt_id = a.id WHERE a.comp_id = ? AND a.user_id = ?`, c.id, r.user_id);
    const list = tasks.map((t, i) => {
      const a = atts.find(x => x.task_idx === i);
      if (!a) return { idx: i, scenario: t.scenario, actual: t.actual, state: i === r.task_idx ? 'aktiv' : 'offen' };
      const solved = !!a.solved && a.solved <= limitEnd;
      const auto = solved ? opt.solvePts ?? 4 : 0;
      return { idx: i, scenario: t.scenario, actual: t.actual, attemptId: a.id, state: solved ? 'gelöst' : a.skipped ? 'übersprungen' : a.solved ? 'zu spät' : 'aktiv',
        time: a.solved ? a.solved - a.started : a.duration, boots: a.boots, hints: a.hints, log: JSON.parse(a.log || '[]'),
        report: a.rid ? { id: a.rid, symptom: a.symptom, cause: a.cause, action: a.action, result: a.result, points: a.points, comment: a.comment } : null,
        autoPts: auto, points: auto + (a.points || 0) };
    });
    return { userId: r.user_id, name: display(r), cls: r.cls, progress: Math.min(r.task_idx, tasks.length), finished: r.finished, tasks: list,
      points: list.reduce((s, t) => s + (t.points || 0), 0), maxPoints: tasks.length * ((opt.solvePts ?? 4) + (opt.reportPts ?? 6)), graded: list.every(t => !t.report || t.report.points != null) };
  });
}
route('PATCH', '/api/admin/reports/:id', (req, res, b, q, m) => {
  const r = q1('SELECT rp.*, a.comp_id FROM reports rp JOIN attempts a ON a.id = rp.attempt_id WHERE rp.id = ?', +m.id);
  if (!r || !ownsStudent(req.teacher, r.user_id)) return err(res, 403, 'kein Zugriff');
  run('UPDATE reports SET points = ?, comment = ? WHERE id = ?', b.points === '' || b.points == null ? null : Math.max(0, Math.min(50, Math.round(+b.points))), String(b.comment || '').slice(0, 1000), r.id);
  send(res, 200, { ok: true });
}, 'admin');


// ---------------------------------------------------------------- Abzeichen
const REAL_SCEN = SCENARIOS.filter(s => s !== 'mystery');
const BIOS_SCEN = ['bootorder', 'clrcmos', 'win11', 'vm', 'xmp', 'noise', 'legacy'];
const POWER_SCEN = ['psu', 'eps', 'fpanel', 'short'];
export const BADGES = [
  { id: 'start', icon: '🔧', name: 'Erste Reparatur', desc: 'Das erste Szenario gelöst.' },
  { id: 'builder', icon: '🧱', name: 'Baumeister', desc: 'Den Grundaufbau geschafft.' },
  { id: 'case', icon: '🖥', name: 'Gehäuse-Profi', desc: 'Einen PC komplett ins Gehäuse eingebaut.' },
  { id: 'hunter', icon: '🔍', name: 'Fehlerjäger', desc: '10 verschiedene Szenarien gelöst.' },
  { id: 'master', icon: '🏆', name: 'Werkstattmeister', desc: 'Alle Szenarien gelöst.' },
  { id: 'stars', icon: '⭐', name: 'Ohne Spickzettel', desc: '5 Szenarien mit 3 Sternen (ohne Hinweis) gelöst.' },
  { id: 'fast', icon: '⚡', name: 'Blitzschnell', desc: 'Einen Fehler in unter 60 Sekunden gefunden und behoben.' },
  { id: 'first', icon: '🥇', name: 'Erstlöser', desc: 'Als Erste/r der Klasse ein Szenario gelöst.' },
  { id: 'detective', icon: '🎲', name: 'Detektiv', desc: '3 Überraschungsfehler gelöst.' },
  { id: 'bios', icon: '⚙', name: 'BIOS-Kenner', desc: 'Alle BIOS-Szenarien gelöst (Bootreihenfolge, Clear CMOS, Windows 11, VT-x, XMP, Lüfter, CSM).' },
  { id: 'power', icon: '🔌', name: 'Stromexperte', desc: 'Alle Strom-Szenarien gelöst (Netzteil, 8-Pin, Einschalter, Kurzschluss).' },
  { id: 'quiz100', icon: '🧠', name: 'Quiz-Ass', desc: 'Ein Quiz (mind. 8 Fragen) ohne Fehler.' },
  { id: 'topics', icon: '📚', name: 'Allwissend', desc: 'Zu jedem Quiz-Thema ein Quiz gemacht.' },
  { id: 'reporter', icon: '📝', name: 'Dokumentar', desc: '5 Reparaturberichte geschrieben.' },
  { id: 'advisor', icon: '🛒', name: 'IT-Berater', desc: 'Eine PC-Konfiguration abgegeben: fehlerfrei, im Budget, alle Kundenwünsche erfüllt.' },
  { id: 'champion', icon: '🏁', name: 'Champion', desc: 'Einen Wettkampf gewonnen.' },
  { id: 'exam', icon: '🎓', name: 'Prüfling', desc: 'Eine Prüfung vollständig bearbeitet.' },
];
function badgesFor(uid) {
  const u = q1('SELECT class_id FROM users WHERE id = ?', uid); if (!u) return [];
  const att = qa('SELECT id, scenario, actual, stars, duration, solved, comp_id FROM attempts WHERE user_id = ? AND solved IS NOT NULL AND valid = 1', uid);
  const real = new Set(att.map(a => a.scenario === 'mystery' ? a.actual : a.scenario).filter(Boolean));
  const has = (list) => list.every(x => real.has(x));
  const threeStar = new Set(att.filter(a => a.stars === 3).map(a => a.scenario)).size;
  const got = new Set();
  if (att.length) got.add('start');
  if (real.has('build')) got.add('builder');
  if (real.has('case')) got.add('case');
  if (real.size >= 10) got.add('hunter');
  if (has(REAL_SCEN)) got.add('master');
  if (threeStar >= 5) got.add('stars');
  if (att.some(a => !['build', 'case'].includes(a.scenario) && a.duration != null && a.duration < 60000 && a.stars > 0)) got.add('fast');
  if (att.filter(a => a.scenario === 'mystery').length >= 3) got.add('detective');
  if (has(BIOS_SCEN)) got.add('bios');
  if (has(POWER_SCEN)) got.add('power');
  // Erstlöser in der Klasse
  const firsts = qa(`SELECT a.scenario, MIN(a.solved) AS t FROM attempts a JOIN users x ON x.id = a.user_id WHERE x.class_id = ? AND a.solved IS NOT NULL AND a.valid = 1 GROUP BY a.scenario`, u.class_id);
  if (firsts.some(f => att.some(a => a.scenario === f.scenario && a.solved === f.t))) got.add('first');
  const qz = qa('SELECT topic, correct, total FROM quiz_attempts WHERE user_id = ? AND finished IS NOT NULL', uid);
  if (qz.some(q => q.total >= 8 && q.correct === q.total)) got.add('quiz100');
  if (Object.keys(TOPICS).filter(t => t !== 'mix').every(t => qz.some(q => q.topic === t))) got.add('topics');
  if ((q1("SELECT COUNT(*) AS n FROM reports WHERE user_id = ? AND length(coalesce(symptom,'') || coalesce(cause,'') || coalesce(action,'')) > 30", uid)?.n || 0) >= 5) got.add('reporter');
  if (q1('SELECT 1 FROM konfig_subs WHERE user_id = ? AND auto >= 10', uid)) got.add('advisor');
  for (const a of att.filter(x => x.comp_id)) {
    const c = q1("SELECT kind, status FROM competitions WHERE id = ?", a.comp_id);
    if (c?.kind === 'comp' && c.status === 'finished') {
      const best = q1('SELECT MIN(duration) AS d FROM attempts WHERE comp_id = ? AND solved IS NOT NULL', a.comp_id);
      if (best && a.duration === best.d) got.add('champion');
    }
  }
  if (q1("SELECT 1 FROM comp_entries e JOIN competitions c ON c.id = e.comp_id WHERE e.user_id = ? AND c.kind = 'exam' AND e.finished IS NOT NULL", uid)) got.add('exam');
  return BADGES.filter(b => got.has(b.id)).map(b => b.id);
}
route('GET', '/api/badges', (req, res) => {
  const u = currentUser(req);
  send(res, 200, { all: BADGES, earned: u ? badgesFor(u.id) : [] });
});

// ---------------------------------------------------------------- PC-Konfigurator
const CATALOG_DEFAULT_PATH = path.join(SITE, 'data', 'catalog.json');
function catalog() {
  const def = JSON.parse(fs.readFileSync(CATALOG_DEFAULT_PATH, 'utf8'));
  const row = q1("SELECT value FROM settings WHERE key = 'catalog'");
  if (!row) return def;
  let c; try { c = JSON.parse(row.value); } catch { return def; }
  // Neue Bereiche aus der mitgelieferten Datei ergänzen (z. B. Fertiggeräte für das Kundenprojekt),
  // gespeicherte Preise der Lehrkraft bleiben erhalten.
  if (!Array.isArray(c.deviceCats)) c.deviceCats = def.deviceCats || [];
  if (!Array.isArray(c.devices)) c.devices = [];
  const have = new Set(c.devices.map(d => d.id));
  for (const d of def.devices || []) if (!have.has(d.id)) c.devices.push(d);
  c.finance = { ...(def.finance || {}), ...(c.finance || {}) };
  return c;
}
function cleanSel(s) { const o = {}; for (const k of SLOTS) if (s && typeof s[k] === 'string' && s[k].length < 60) o[k] = s[k]; return o; }
route('GET', '/api/catalog', (req, res) => send(res, 200, catalog()));
route('POST', '/api/konfig/submit', (req, res, b) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  const cat = catalog(); const order = cat.orders.find(o => o.id === b.order);
  if (!order) return err(res, 400, 'unbekannter Auftrag');
  const variants = Object.fromEntries(['A', 'B', 'C'].map(v => [v, cleanSel(b.variants?.[v])]));
  const chosen = ['A', 'B', 'C'].includes(b.chosen) ? b.chosen : 'A';
  const reason = String(b.reason || '').trim().slice(0, 3000);
  if (reason.length < 80) return err(res, 400, 'Die Begründung ist zu kurz.');
  const recent = q1('SELECT created FROM konfig_subs WHERE user_id = ? ORDER BY created DESC LIMIT 1', u.id);
  if (recent && now() - recent.created < 10000) return err(res, 429, 'Bitte kurz warten.');
  const ev = evaluate(cat, variants[chosen], order); const sc = autoScore(ev);
  const crit = (Array.isArray(b.crit) ? b.crit : []).slice(0, 10).map(c => ({ name: String(c.name || '').slice(0, 40), w: Math.max(0, Math.min(100, +c.w || 0)) }));
  const scores = Object.fromEntries(['A', 'B', 'C'].map(v => [v, (Array.isArray(b.scores?.[v]) ? b.scores[v] : []).slice(0, 10).map(x => Math.max(0, Math.min(10, +x || 0)))]));
  run('INSERT INTO konfig_subs (user_id, order_id, chosen, variants, matrix, reason, total, eval, auto, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    u.id, order.id, chosen, JSON.stringify(variants), JSON.stringify({ crit, scores }), reason, ev.total, JSON.stringify(ev), sc.pts, now());
  send(res, 200, { ok: true, auto: sc.pts, max: sc.max });
});
route('GET', '/api/konfig/mine', (req, res) => {
  const u = currentUser(req); if (!u) return err(res, 401, 'nicht angemeldet');
  send(res, 200, qa('SELECT id, order_id AS "order", chosen, total, auto, points, comment, created FROM konfig_subs WHERE user_id = ? ORDER BY created DESC', u.id));
});
route('GET', '/api/admin/konfig', (req, res, b, q) => {
  const [where, p] = teacherWhere(req.teacher, q);
  const rows = qa(`SELECT k.*, u.first, u.last, c.name AS cls FROM konfig_subs k JOIN users u ON u.id = k.user_id JOIN classes c ON c.id = u.class_id WHERE ${where} ${q.order ? 'AND k.order_id = ?' : ''} ORDER BY k.created DESC LIMIT 500`, ...p, ...(q.order ? [q.order] : []));
  send(res, 200, rows.map(r => ({ id: r.id, name: display(r), cls: r.cls, order: r.order_id, chosen: r.chosen, total: r.total, auto: r.auto, points: r.points, comment: r.comment, created: r.created,
    reason: r.reason, variants: JSON.parse(r.variants), matrix: JSON.parse(r.matrix), eval: JSON.parse(r.eval) })));
}, 'admin');
route('PATCH', '/api/admin/konfig/:id', (req, res, b, q, m) => {
  const r = q1('SELECT * FROM konfig_subs WHERE id = ?', +m.id);
  if (!r || !ownsStudent(req.teacher, r.user_id)) return err(res, 403, 'kein Zugriff');
  run('UPDATE konfig_subs SET points = ?, comment = ?, graded = ? WHERE id = ?', b.points === '' || b.points == null ? null : Math.max(0, Math.min(100, Math.round(+b.points))), String(b.comment || '').slice(0, 1000), now(), r.id);
  send(res, 200, { ok: true });
}, 'admin');
route('DELETE', '/api/admin/konfig/:id', (req, res, b, q, m) => {
  const r = q1('SELECT * FROM konfig_subs WHERE id = ?', +m.id);
  if (!r || !ownsStudent(req.teacher, r.user_id)) return err(res, 403, 'kein Zugriff');
  run('DELETE FROM konfig_subs WHERE id = ?', r.id); send(res, 200, { ok: true });
}, 'admin');
function validCatalog(c) {
  if (!c || !Array.isArray(c.parts) || !Array.isArray(c.orders) || !Array.isArray(c.cats)) return 'parts, orders und cats müssen Listen sein.';
  const ids = new Set();
  for (const p of c.parts) {
    if (!p.id || !p.cat || !p.name || typeof p.price !== 'number' || p.price < 0) return `Teil „${p.name || p.id}“: id, cat, name und price (Zahl) sind Pflicht.`;
    if (ids.has(p.id)) return `Doppelte ID: ${p.id}`; ids.add(p.id);
  }
  for (const o of c.orders) if (!o.id || !o.title || typeof o.budget !== 'number' || !Array.isArray(o.reqs)) return `Auftrag „${o.title || o.id}“: id, title, budget, reqs sind Pflicht.`;
  if (c.devices !== undefined) {
    if (!Array.isArray(c.devices)) return 'devices muss eine Liste sein.';
    const dids = new Set();
    for (const d of c.devices) {
      if (!d.id || !d.cat || !d.name || typeof d.price !== 'number' || d.price < 0) return `Gerät „${d.name || d.id}“: id, cat, name und price (Zahl) sind Pflicht.`;
      if (dids.has(d.id)) return `Doppelte Geräte-ID: ${d.id}`; dids.add(d.id);
    }
  }
  if (c.finance !== undefined) for (const [k, v] of Object.entries(c.finance)) if (k !== 'note' && (typeof v !== 'number' || v < 0)) return `Finanzierungswert „${k}“ muss eine Zahl ≥ 0 sein.`;
  return null;
}
route('PUT', '/api/admin/catalog', (req, res, b) => {
  const e = validCatalog(b); if (e) return err(res, 400, e);
  run("INSERT INTO settings (key, value) VALUES ('catalog', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify({ ...b, version: new Date().toISOString().slice(0, 10) }));
  send(res, 200, { ok: true });
}, 'admin');
route('POST', '/api/admin/catalog/reset', (req, res) => { run("DELETE FROM settings WHERE key = 'catalog'"); send(res, 200, { ok: true }); }, 'super');

route('GET', '/api/admin/comps/:id/export.csv', (req, res, b, q, m) => {
  const c = q1('SELECT * FROM competitions WHERE id = ?', +m.id); if (!ownsComp(req.teacher, c) || c.kind !== 'exam') return err(res, 404, 'nicht gefunden');
  const bd = examBoard(c), tasks = JSON.parse(c.tasks);
  const head = ['Name', 'Klasse', ...tasks.flatMap((t, i) => [`A${i + 1} Status`, `A${i + 1} Zeit (s)`, `A${i + 1} Punkte`]), 'Punkte', 'Max'];
  const rows = bd.map(s => [s.name, s.cls, ...s.tasks.flatMap(t => [t.state, t.time ? Math.round(t.time / 1000) : '', t.points ?? 0]), s.points, s.maxPoints]);
  const csv = '\ufeff' + [head, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="pruefung-${c.id}.csv"` });
  res.end(csv);
}, 'admin');

// --- Wettkampf: Lehrkraft
const ownsComp = (t, c) => c && (t.is_admin || c.teacher_id === t.id);
route('GET', '/api/admin/comps', (req, res) => {
  const list = (req.teacher.is_admin ? qa('SELECT * FROM competitions ORDER BY id DESC LIMIT 30') : qa('SELECT * FROM competitions WHERE teacher_id = ? ORDER BY id DESC LIMIT 30', req.teacher.id)).map(refreshComp);
  const names = new Map(qa('SELECT id, name FROM classes').map(c => [c.id, c.name]));
  send(res, 200, list.map(c => ({ ...compPublic(c, true), classes: compClasses(c).map(id => names.get(id) || '?'), count: q1('SELECT COUNT(*) AS n FROM comp_entries WHERE comp_id = ?', c.id).n })));
}, 'admin');
route('POST', '/api/admin/comps', (req, res, b) => {
  const classIds = (Array.isArray(b.classIds) ? b.classIds : []).map(Number).filter(id => ownsClass(req.teacher, id));
  if (!classIds.length) return err(res, 400, 'Bitte mindestens eine eigene Klasse wählen.');
  const kind = b.kind === 'exam' ? 'exam' : 'comp';
  const pool = MYSTERY_POOL;
  let tasks = null;
  if (kind === 'exam') {
    const list = (Array.isArray(b.tasks) ? b.tasks : []).filter(s => SCENARIOS.includes(s)).slice(0, 12);
    if (!list.length) return err(res, 400, 'Bitte mindestens eine Aufgabe wählen.');
    tasks = list.map(s => ({ scenario: s, actual: s === 'mystery' ? pool[crypto.randomInt(pool.length)] : null }));
    b.scenario = list[0];
  }
  if (!SCENARIOS.includes(b.scenario)) return err(res, 400, 'Bitte ein Szenario wählen.');
  const busy = qa("SELECT * FROM competitions WHERE status IN ('lobby', 'running')").map(refreshComp).filter(c => ['lobby', 'running'].includes(c.status) && compClasses(c).some(id => classIds.includes(id)));
  if (busy.length) return err(res, 409, `Für diese Klasse läuft schon ein Wettkampf („${busy[0].title}“). Bitte erst beenden.`);
  const actual = kind === 'comp' && b.scenario === 'mystery' ? pool[crypto.randomInt(pool.length)] : null;
  const options = { teams: kind === 'comp' && !!b.teams, lexikon: !!b.lexikon, solvePts: Math.max(0, Math.min(50, Math.round(+b.solvePts || 4))), reportPts: Math.max(0, Math.min(50, Math.round(+b.reportPts || 6))) };
  const limit = Math.max(0, Math.min(180, Math.round(+b.timeLimit || 0)));
  const title = String(b.title || '').trim().slice(0, 60) || 'Wettkampf';
  const r = run("INSERT INTO competitions (teacher_id, title, class_ids, scenario, actual, time_limit, hints, status, created, kind, tasks, options) VALUES (?, ?, ?, ?, ?, ?, ?, 'lobby', ?, ?, ?, ?)",
    req.teacher.id, title, JSON.stringify(classIds), b.scenario, actual, limit, b.hints ? 1 : 0, now(), kind, tasks ? JSON.stringify(tasks) : null, JSON.stringify(options));
  send(res, 200, { ok: true, id: Number(r.lastInsertRowid) });
}, 'admin');
route('GET', '/api/admin/comps/:id', (req, res, b, q, m) => {
  const c = refreshComp(q1('SELECT * FROM competitions WHERE id = ?', +m.id));
  if (!ownsComp(req.teacher, c)) return err(res, 404, 'nicht gefunden');
  const names = new Map(qa('SELECT id, name FROM classes').map(x => [x.id, x.name]));
  send(res, 200, { comp: { ...compPublic(c, true), classes: compClasses(c).map(id => names.get(id) || '?'), taskList: c.kind === 'exam' ? JSON.parse(c.tasks) : null },
    board: c.kind === 'exam' ? examBoard(c) : compBoard(c), teams: c.kind !== 'exam' && JSON.parse(c.options || '{}').teams ? compTeamBoard(compBoard(c)) : null, now: now() });
}, 'admin');
for (const [action, from, to] of [['start', ['lobby'], 'running'], ['end', ['running', 'lobby'], 'finished'], ['cancel', ['lobby', 'running'], 'cancelled']]) {
  route('POST', `/api/admin/comps/:id/${action}`, (req, res, b, q, m) => {
    const c = refreshComp(q1('SELECT * FROM competitions WHERE id = ?', +m.id));
    if (!ownsComp(req.teacher, c)) return err(res, 404, 'nicht gefunden');
    if (!from.includes(c.status)) return err(res, 400, 'Das geht in diesem Zustand nicht.');
    if (to === 'running') run("UPDATE competitions SET status = 'running', started = ? WHERE id = ?", now() + 3000, c.id); // 3 s Countdown
    else run('UPDATE competitions SET status = ?, ended = ? WHERE id = ?', to, now(), c.id);
    send(res, 200, { ok: true });
  }, 'admin');
}
route('DELETE', '/api/admin/comps/:id', (req, res, b, q, m) => {
  const c = q1('SELECT * FROM competitions WHERE id = ?', +m.id);
  if (!ownsComp(req.teacher, c)) return err(res, 404, 'nicht gefunden');
  run('UPDATE attempts SET comp_id = NULL WHERE comp_id = ?', c.id);
  run('DELETE FROM competitions WHERE id = ?', c.id); send(res, 200, { ok: true });
}, 'admin');

// ---------------------------------------------------------------- Server
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = url.pathname.match(r.re); if (!m) continue;
        if (r.auth) {
          req.teacher = currentTeacher(req);
          if (!req.teacher) return err(res, 401, 'Lehrer-Anmeldung nötig');
          if (r.auth === 'super' && !req.teacher.is_admin) return err(res, 403, 'Nur für Administratoren');
        }
        const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req, url.pathname === '/api/admin/restore' ? 300e6 : 200000) : {};
        return await r.fn(req, res, body, Object.fromEntries(url.searchParams), m.groups || {});
      }
      return err(res, 404, 'unbekannte Adresse');
    }
    // Handbuch: /handbuch/<datei>.pdf – gesucht in site/handbuch, im Projektordner und im Datenordner
    if (url.pathname === '/api-manual' || url.pathname.startsWith('/handbuch/')) {
      const name = path.basename(decodeURIComponent(url.pathname));
      const dirs = [path.join(SITE, 'handbuch'), path.join(SITE, '..', 'handbuch'), path.resolve(SITE, '..'), path.join(path.dirname(DB_PATH), 'handbuch'), path.dirname(DB_PATH)];
      const pdfs = (d) => { try { return fs.readdirSync(d).filter(f => f.toLowerCase().endsWith('.pdf')); } catch { return []; } };
      let hit = null;
      for (const d of dirs) { const list = pdfs(d); const f = list.find(x => x === name) || (name === 'handbuch.pdf' ? list.find(x => /b760|handbuch|manual|man-/i.test(x)) : null); if (f) { hit = path.join(d, f); break; } }
      if (!hit) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Handbuch nicht gefunden'); }
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${path.basename(hit)}"` });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(hit).pipe(res);
    }
    // Offline-Betrieb: Dateiliste + Service Worker mit Versions-Hash
    if (url.pathname === '/offline-manifest.json' || url.pathname === '/sw.js') {
      const off = offlineInfo();
      if (url.pathname === '/sw.js') {
        res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' });
        return res.end(fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8').replace('__VERSION__', off.version));
      }
      return send(res, 200, off, { 'Cache-Control': 'no-store' });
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
// Liste aller App-Dateien für den Offline-Cache (ohne Service Worker selbst)
let offCache = null;
function offlineInfo() {
  if (offCache && Date.now() - offCache.t < 60e3) return offCache.v;
  const files = []; const h = crypto.createHash('sha1');
  const walk = (d, rel) => {
    for (const n of fs.readdirSync(d).sort()) {
      if (n.startsWith('.')) continue;
      const f = path.join(d, n), st = fs.statSync(f), r = rel ? rel + '/' + n : n;
      if (st.isDirectory()) walk(f, r);
      else if (r !== 'sw.js' && !n.endsWith('.map') && !n.endsWith('.pdf')) { files.push(r); h.update(r + ':' + st.size + ':' + st.mtimeMs); }
    }
  };
  walk(SITE, '');
  files.unshift('./');
  const v = { version: h.digest('hex').slice(0, 12), files };
  offCache = { t: Date.now(), v };
  return v;
}
// abgelaufene Sitzungen aufräumen
setInterval(() => run('DELETE FROM sessions WHERE expires < ?', now()), 3600e3).unref();
server.listen(PORT, () => {
  console.log(`Mainboard 3D läuft auf Port ${PORT} · Daten: ${DB_PATH}`);
  if (q1("SELECT 1 FROM teachers WHERE username = 'admin' AND must_change = 1")) console.log('ACHTUNG: Konto „admin“ hat noch das Start-Passwort – bitte in der Lehrer-Ansicht ändern!');
});
