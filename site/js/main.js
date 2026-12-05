import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { buildBoard } from './board.js';
import { buildBoardB550, BUSES_B550 } from './board-b550.js';
import { BOARDS, BOARD_ID, IS_B550, BD, switchBoard, B760_ONLY } from './boardsel.js';
import { buildCPU, buildCooler, buildRAM, buildGPU, buildNVMe, buildM2Heatsink, buildBattery, buildATXPlug, buildEPSPlug } from './parts.js';
import { setAniso } from './textures.js';
import { L, M, BOARD, box, cyl } from './layout.js';
import { createFlow, BUSES as BUSES_B760, BUS_TYPES } from './flow.js';
import { bootSteps, ROUTES, SCENARIOS, DEFAULT_LAYOUT } from './sim.js';
import { PAGES, PAGE_OF, MANUAL as MANUAL_B760, MANUAL_B550, PAGE_MANUAL_B550 } from './details.js';
const MANUAL = IS_B550 ? MANUAL_B550 : MANUAL_B760;
import { initKonfig } from './konfig.js';
import { initI18n } from './i18n.js';
import { initMobile } from './mobile.js';
import { locked, setStage, setBypass, ALL as STAGE_ALL } from './stages.js';
import { taskEvent, createTasks } from './tasks.js';
import { createPsuBench } from './psubench.js';
import { createOsInstall } from './osinstall.js';
import { createAR, createCardboard } from './xr.js';
import { createQuestXR } from './questxr.js';
import { createCase, CASE_PARK } from './case.js';
import { createBios, CMOS_DEFAULTS, memInfo, FAN_RPM } from './bios.js';
import { openQuizTopic } from './online.js';
import { api, initOnline, isOnline, currentUser, scenarioStart, scenarioEvent, scenarioSolved, attemptStarted, bestFor, resultHTML, fmtTime, activeComp, openReport, examSkip, currentAttempt, pollNow } from './online.js';

const DATA = await (await fetch('data/components.json')).json();
if (IS_B550) {
  const o = await (await fetch('data/components-b550.json')).json();
  DATA.cpuModels = o.cpuModels; DATA.defaultCpu = o.default;
  for (const [k, v] of Object.entries(o.items)) DATA.items[k] = { ...DATA.items[k], ...v };
}
const BUSES = IS_B550 ? BUSES_B550 : BUSES_B760;
const DEF_CPU = IS_B550 ? DATA.defaultCpu : 'i5-13400';
document.body.classList.add('board-' + BOARD_ID);
document.title = 'Mainboard 3D – ' + BD.name;
{ const h = document.querySelector('header h1, #app-title, h1'); if (h) h.textContent = BD.name; }
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ================================================================ Szene
const container = $('#canvas-container');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);
setAniso(renderer.capabilities.getMaxAnisotropy());

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.id = 'labels-layer'; labelRenderer.domElement.classList.add('hidden');   // Bauteilnamen beim Start aus
document.body.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const HOME = { pos: new THREE.Vector3(2, 46, 33), target: new THREE.Vector3(6, 0, 7) };
// Schmale/hohe Bildschirme (Handy hochkant): horizontales Sichtfeld wie bei 16:10 halten
const fitFov = () => { const a = innerWidth / innerHeight, base = 38, ref = 1.6;
  if (a >= ref) return base;
  const h = 2 * Math.atan(Math.tan(base * Math.PI / 360) * ref) ; return Math.min(80, 2 * Math.atan(Math.tan(h / 2) / a) * 180 / Math.PI); };
const camera = new THREE.PerspectiveCamera(fitFov(), innerWidth / innerHeight, 0.1, 500);
camera.position.copy(HOME.pos);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 6; controls.maxDistance = 120;
controls.autoRotateSpeed = 0.6;

scene.add(new THREE.HemisphereLight(0xdbe6ff, 0x1a1d24, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-18, 40, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -30, right: 46, top: 30, bottom: -30, near: 1, far: 120 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9fc0ff, 0.5); fill.position.set(30, 20, -20); scene.add(fill);

// ESD-Matte (Arbeitsfläche + Ablage)
{
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#1b2430'; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = 'rgba(120,150,190,0.12)'; g.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(56, 38), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 }));
  mat.rotation.x = -Math.PI / 2; mat.position.set(17.5, -1.2, 0.5); mat.receiveShadow = true; scene.add(mat);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.25; floor.receiveShadow = true; floor.name = 'floor'; scene.add(floor);
  const ab = document.createElement('div'); ab.className = 'tray-label'; ab.textContent = 'ABLAGE (ESD-Matte)';
  const abl = new CSS2DObject(ab); abl.position.set(31.5, -1.1, -16.5); scene.add(abl);
}

const board = IS_B550 ? buildBoardB550(scene) : buildBoard(scene);
const flow = createFlow(scene, BUSES);
const flowRoot = scene.getObjectByName('flow');
const asm = new THREE.Vector3();   // Versatz des ganzen Boards (beim Einsetzen ins Gehäuse)

// ================================================================ Teile
const TRAY_DX = 4.5;
const T = (x, y, z, rx = 0, ry = 0) => ({ pos: new THREE.Vector3(x + TRAY_DX, y, z), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')) });
let cpuModelKey = DEF_CPU;
const parts = [
  { id: 'cooler', info: 'cooler', type: 'cooler', build: buildCooler, tray: T(19.5, -1.2, -11), label: 'CPU-Kühler', lpos: [0, 5.4, 0], off: 11 },
  { id: 'cpu', info: 'cpu', type: 'cpu', build: () => buildCPU(DATA.cpuModels[cpuModelKey]), tray: T(17, -1.2, -3.6), label: 'Prozessor (CPU)', lpos: [0, 1.2, 0], off: 5.5 },
  { id: 'ram1', info: 'ram', type: 'ram', build: () => buildRAM(0, IS_B550), tray: T(21.5, -1.2, 12.4, 0, Math.PI / 2), label: 'RAM 1', lpos: [0, 3.8, -4], off: 5 },
  { id: 'ram2', info: 'ram', type: 'ram', build: () => buildRAM(1, IS_B550), tray: T(21.5, -1.2, 13.7, 0, Math.PI / 2), label: 'RAM 2', lpos: [0, 3.8, -4], off: 5 },
  { id: 'ram3', info: 'ram', type: 'ram', build: () => buildRAM(2, IS_B550), tray: T(21.5, -1.2, 15.0, 0, Math.PI / 2), label: 'RAM 3', lpos: [0, 3.8, -4], off: 5 },
  { id: 'ram4', info: 'ram', type: 'ram', build: () => buildRAM(3, IS_B550), tray: T(21.5, -1.2, 16.3, 0, Math.PI / 2), label: 'RAM 4', lpos: [0, 3.8, -4], off: 5 },
  { id: 'gpu', info: 'gpu', type: 'gpu', build: buildGPU, tray: T(39.5, -0.89, 0.2, -Math.PI / 2, Math.PI / 2), label: 'Grafikkarte', lpos: [2.7, 13.2, 1.5], off: 4 },
  { id: 'm2hs', info: 'm2hs', type: 'm2hs', build: buildM2Heatsink, tray: T(23.6, -1.64, 6.0), label: 'M.2-Kühler', lpos: [-4, 1.6, 0], off: 6 },
  { id: 'm2hs2', info: 'm2hs', type: 'm2hs', build: buildM2Heatsink, tray: T(23.6, -1.64, 9.2), label: 'M.2-Kühler 2', lpos: [-4, 1.6, 0], off: 6 },
  { id: 'nvme1', info: 'nvme', type: 'nvme', build: () => buildNVMe(1), tray: T(24, -1.15, 0.2), label: 'NVMe-SSD', lpos: [-4, 0.8, 0], off: 3 },
  { id: 'nvme2', info: 'nvme', type: 'nvme', build: () => buildNVMe(2), tray: T(24, -1.15, 3.0), label: 'NVMe-SSD 2', lpos: [-4, 0.8, 0], off: 3 },
  { id: 'bat', info: 'cmos', type: 'bat', build: buildBattery, tray: T(22.3, -1.2, -3.6), label: 'CMOS-Batterie', lpos: [0, 0.9, 0], off: 3 },
  { id: 'atx24', info: 'atx24', type: 'atx24', build: buildATXPlug, tray: null, label: '24-Pin-Stecker', lpos: [0.5, 3.6, 0], off: 3 },
  { id: 'eps8', info: 'eps8', type: 'eps8', build: buildEPSPlug, tray: null, label: '8-Pin-Stecker', lpos: [0, 3.4, 0], off: 3 },
];
const S = board.slots;
const partById = {};
const noPart = (p) => IS_B550 && p.type === 'm2hs';
// welcher M.2-Kühler gehört zu welchem M.2-Steckplatz
const HS_OF = { m2a: 'm2hs', m2p: 'm2hs2' };
const hsOn = (slotKey) => !!(slotKey && S[HS_OF[slotKey]]?.occupant);
const pickParts = [];
for (const p of parts) {
  p.obj = p.build();
  if (noPart(p)) p.obj.visible = false;
  p.obj.traverse(o => { if (!noPart(p) && (o.isMesh || o.isInstancedMesh)) { o.castShadow = true; o.receiveShadow = true; o.userData.part = p.id; o.userData.id = p.info; pickParts.push(o); } });
  if (p.type === 'atx24') p.tray = { pos: S.atx24.pos.clone().add(new THREE.Vector3(3.2, 2.4, 0)), quat: new THREE.Quaternion() };
  if (p.type === 'eps8') p.tray = { pos: S.eps8.pos.clone().add(new THREE.Vector3(0, 2.4, -3.4)), quat: new THREE.Quaternion() };
  p.slot = null;
  p.base = { pos: p.tray.pos.clone(), quat: p.tray.quat.clone() };
  scene.add(p.obj);
  partById[p.id] = p;
  const el = makePin(p.label, DATA.items[p.info].cat, p.info);
  const lo = new CSS2DObject(el); lo.position.set(...p.lpos); p.obj.add(lo); p.labelEl = el; if (noPart(p)) el.hidden = true;
  el.addEventListener('pointerdown', () => { if (!p.slot) setTimeout(() => showTargets(p), 0); else clearTargets(); });
}
for (const l of board.labels) {
  const o = new CSS2DObject(makePin(l.text, l.cat, l.id)); o.position.copy(l.pos); scene.add(o);
}
function makePin(text, cat, id) {
  const color = DATA.categories[cat]?.color || '#38bdf8';
  const el = document.createElement('div');
  el.className = 'pin-label'; el.style.setProperty('--pin-color', color);
  el.innerHTML = `<div class="pin-badge"><span class="pin-dot"></span>${esc(text)}</div><div class="pin-stem"></div>`;
  el.addEventListener('pointerdown', e => { e.stopPropagation(); select(id); });
  return el;
}

// Socket-Animation (Bügel + Hebel)
const sockAnim = board.socket.userData.anim;
function setSocketOpen(v) {
  sockAnim.open = v;
  sockAnim.leverPivot.rotation.x = -Math.min(1, v * 2) * 2.0;
  sockAnim.plateHinge.rotation.x = Math.max(0, v * 2 - 1) * 1.85;
}

// ================================================================ Tweens
const tweens = [];
function tween(dur, update, done) { const tw = { t: 0, dur, update, done }; tweens.push(tw); return tw; }
function movePart(p, toPos, toQuat, dur = 0.7, arc = 3, done) {
  const fp = p.base.pos.clone(), fq = p.base.quat.clone();
  tween(dur, (k) => {
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    p.base.pos.lerpVectors(fp, toPos, e); p.base.pos.y += Math.sin(Math.PI * e) * arc;
    p.base.quat.slerpQuaternions(fq, toQuat, e);
  }, done);
}
function socketTo(v, done) { const f = sockAnim.open; tween(0.6, k => setSocketOpen(f + (v - f) * k), done); }

// ================================================================ Szenario-Zustand (Fehler)
const FAULTS0 = { ramDefect: null, cmosEmpty: false, biosOld: false, psuBad: false, fpanelWrong: false, shortBolt: false, bentPins: false, fanUnplugged: false };
// BIOS-Einstellungen im CMOS (bleiben über Neustarts erhalten)
let cmos = structuredClone(CMOS_DEFAULTS);
let usbStick = null, useCase = null, diskInfo = {}, bootOnce = null, wantSetup = false;
const cmosChanged = () => JSON.stringify({ ...cmos, dateOk: true }) !== JSON.stringify({ ...CMOS_DEFAULTS, dateOk: true });
const faults = { ...FAULTS0 };
const STATS0 = { boots: 0, measured: false, measuredPsu: false, cpuChecked: false, qflashSeen: false, pinsChecked: false, biosSeen: false, fpanelChecked: false, lastWarnCmos: false, lastWarnFan: false, lastWarnOs: false, lastBypass: false, hints: 0, lastOk: false };
let stats = { ...STATS0 };
let batOut = false, bypass = false;
const LABELS = { cpu: 'CPU', cooler: 'CPU-Kühler', ram1: 'RAM-Modul 1', ram2: 'RAM-Modul 2', ram3: 'RAM-Modul 3', ram4: 'RAM-Modul 4', gpu: 'Grafikkarte', m2hs: 'M.2-Kühlkörper', m2hs2: 'M.2-Kühlkörper 2', nvme1: 'NVMe-SSD 1', nvme2: 'NVMe-SSD 2', bat: 'CMOS-Batterie', atx24: '24-Pin-Stecker', eps8: '8-Pin-Stecker' };
const act = (t) => scenarioEvent('act', t);
function onRemoved(p) {
  hwChanged();
  setTimeout(() => taskEvent('remove', { type2: p.type }), 0);
  if (p.type === 'nvme') p.screwed = false;
  if (p.type === 'gpu') { caseObj.st.gscrew = {}; caseObj.st.gpuPower = false; caseObj.sync(); }
  act(`${LABELS[p.id] || p.id} ausgebaut`);
  if (p.type === 'bat') batOut = true;
}
function clearCMOS(how) {
  cmos = structuredClone(CMOS_DEFAULTS); cmos.dateOk = false;
  toast(`CMOS gelöscht (${how}): Die BIOS-Einstellungen sind auf Werkseinstellung zurückgesetzt. Datum und Uhrzeit im BIOS neu stellen.`, 'info');
  act('CMOS gelöscht (' + how + ')'); refresh();
}
function onInserted(p) {
  hwChanged();
  if (p.type === 'nvme') { p.screwed = false; setTimeout(() => { syncM2(); if (!secured(p)) toast(p.slot === 'm2a' ? 'SSD steckt schräg im Slot: festschrauben (grüner Ring) oder den M.2-Kühlkörper aufsetzen.' : 'SSD steckt schräg im Slot: jetzt mit der M.2-Schraube festschrauben (grüner Ring).', 'info'); }, 900); }
  act(`${LABELS[p.id] || p.id} eingebaut${S[p.slot]?.name ? ' in ' + S[p.slot].name : ''}`);
  if (p.type === 'bat' && batOut) {
    batOut = false;
    if (faults.cmosEmpty) { faults.cmosEmpty = false; toast('Neue CR2032 eingesetzt – Messwert 3,0 V.', 'info'); act('neue CMOS-Batterie eingesetzt'); }
    if (cmosChanged()) clearCMOS('Batterie entfernt'); else cmos.dateOk = false;
  }
  if (p.type === 'ram') ramHint();
  if (p.type === 'gpu' && p.slot !== 'pcie16') toast(`Achtung: Dieser Steckplatz hat nur ${S[p.slot].lanes} – die Grafikkarte wäre stark ausgebremst.`, 'warn');
  if ((p.type === 'atx24' || p.type === 'eps8') && scenario?.def.id === 'build') {
    const missing = ['cpu', 'cooler', 'ram1', 'nvme1'].some(id => !partById[id].slot) || !partById.ram2.slot && !partById.ram3.slot;
    if (missing) toast('Tipp: Die Stromstecker kommen erst ganz zum Schluss!', 'warn');
  }
}

// ================================================================ Regeln
let powered = false;
function canRemove(p) {
  { const lk = locked('part', p.type); if (lk) return lk.msg; }
  if (powered) return 'Erst den PC ausschalten! Bauteile niemals im laufenden Betrieb ein- oder ausbauen.';
  if (boardFlying) return 'Moment …';
  if (caseMode && caseObj.st.side) return 'Erst das Seitenteil abnehmen.';
  if (p.type === 'nvme' && p.screwed) return 'Erst die M.2-Schraube lösen (anklicken).';
  if (p.type === 'gpu' && caseMode && caseObj.st.inCase && Object.values(caseObj.st.gscrew).some(Boolean)) return 'Erst die Schrauben am Slotblech der Grafikkarte lösen.';
  if (p.id === 'cpu' && partById.cooler.slot) return 'Erst den CPU-Kühler abnehmen.';
  if (p.type === 'nvme' && hsOn(p.slot)) return 'Erst den M.2-Kühlkörper abschrauben.';
  return null;
}
function canInsert(p, slotKey) {
  { const lk = locked('part', p.type); if (lk) return lk.msg; }
  const s = S[slotKey];
  if (!s || s.type !== p.type) return 'Passt hier nicht.';
  if (s.occupant && s.occupant !== p.id) return 'Steckplatz ist schon belegt.';
  if (powered) return 'Erst den PC ausschalten!';
  if (boardFlying) return 'Moment …';
  if (caseMode) {
    const st = caseObj.st;
    if (st.side) return 'Erst das Seitenteil abnehmen.';
    if ((p.type === 'atx24' || p.type === 'eps8') && !(st.psu && st.inCase)) return 'Die Stromkabel kommen vom Netzteil im Gehäuse: erst Netzteil einbauen und das Mainboard ins Gehäuse setzen.';
    if (p.type === 'gpu' && !st.inCase) return 'Im Gehäuse-Modus kommt die Grafikkarte erst ins Board, wenn das Board im Gehäuse sitzt.';
    if (p.type === 'gpu' && gpuCoverIdx(slotKey).some(i => st.cover[i])) return 'Erst die zwei Slotblenden an der Rückwand entfernen (anklicken) – die Grafikkarte belegt zwei Slots.';
  }
  if (p.type === 'cooler' && !partById.cpu.slot) return 'Erst die CPU einsetzen (und Wärmeleitpaste auftragen).';
  if (p.type === 'cpu' && partById.cooler.slot) return 'Der Kühler sitzt im Weg.';
  if (p.type === 'nvme' && hsOn(slotKey)) return 'Erst den M.2-Kühlkörper abschrauben.';
  return null;
}
// Reihenfolge = Empfehlung laut Handbuch (RAM: A2, B2, dann A1, B1 · SSD: zuerst M2A_CPU · Grafik: x16)
const SLOT_PREF = { ram: ['dimmA2', 'dimmB2', 'dimmA1', 'dimmB1'], nvme: ['m2a', 'm2p'], gpu: ['pcie16'], m2hs: ['m2hs', 'm2hs2'] };
function compatibleSlots(p) {
  const ks = Object.keys(S).filter(k => S[k].type === p.type), pref = SLOT_PREF[p.type] || [];
  const rank = k => { const i = pref.indexOf(k); return i < 0 ? 99 : i; };
  return ks.sort((a, b) => rank(a) - rank(b));
}
// Empfohlener freier Steckplatz (oder null)
function bestSlot(p) {
  const keys = compatibleSlots(p);
  if (p.type === 'm2hs') { const k = keys.find(k => !S[k].occupant && S[k === 'm2hs2' ? 'm2p' : 'm2a']?.occupant && !canInsert(p, k)); if (k) return k; }
  return keys.find(k => !S[k].occupant && !canInsert(p, k)) || keys.find(k => !S[k].occupant) || null;
}
const slotName = (k) => S[k]?.name || ({ socket: 'CPU-Sockel', cooler: 'auf der CPU', eps8: '8-Pin ATX_12V', atx24: '24-Pin ATX', bat: 'Batteriehalter', m2hs: 'über M2A_CPU', m2hs2: 'über M2P_SB', pcie16: 'PCIEX16' })[k] || k;

function removePart(p, toPos, toQuat) {
  const why = canRemove(p); if (why) { toast(why, 'warn'); return false; }
  if (p.moving) return false; p.moving = true;
  S[p.slot].occupant = null; p.slot = null; onRemoved(p);
  const go = () => movePart(p, toPos || p.tray.pos, toQuat || p.tray.quat, 0.8, 3, () => { p.moving = false; if (p.type === 'cpu') socketTo(0); refresh(); });
  if (p.type === 'cpu') socketTo(1, go); else go();
  refresh();
  return true;
}
function insertPart(p, slotKey) {
  const why = canInsert(p, slotKey); if (why) { toast(why, 'warn'); return false; }
  if (p.moving) return false; p.moving = true;
  S[slotKey].occupant = p.id; p.slot = slotKey;
  taskEvent('insert', { type2: p.type, slot: slotKey });
  if (p.type === 'm2hs') { const m = slotKey === 'm2hs2' ? 'm2p' : 'm2a'; if (S[m].occupant) taskEvent('secure', { slot: m }); }
  const go = () => movePart(p, S[slotKey].pos, new THREE.Quaternion(), 0.8, 3, () => { p.moving = false; if (p.type === 'cpu') socketTo(0); refresh(); });
  if (p.type === 'cpu') socketTo(1, go); else go();
  onInserted(p);
  refresh();
  return true;
}
// Warum kein Steckplatz frei ist (z. B. Kühler ohne CPU) – statt pauschal „Kein freier Steckplatz“
function whyNoSlot(p) {
  const k = compatibleSlots(p).find(k => !S[k].occupant);
  return (k && canInsert(p, k)) || 'Kein freier Steckplatz.';
}
function toggle(p) {
  if (p.slot) return removePart(p);
  const free = bestSlot(p);
  if (!free) { toast(whyNoSlot(p), 'warn'); return false; }
  return insertPart(p, free);
}
function ramHint() {
  const used = ['A1', 'A2', 'B1', 'B2'].filter(n => S['dimm' + n].occupant);
  if (used.length === 2 && !(used.includes('A2') && used.includes('B2')))
    toast(`Tipp: Zwei Module gehören laut Handbuch in ${S.dimmA2.name} und ${S.dimmB2.name}.`, 'info');
}
/** Bestückung sofort setzen (für Szenarien und Reset) */
function applyLayout(layout) {
  if (caseMode) {
    const st = caseObj.st; layout = { ...layout };
    if (!(st.psu && st.inCase)) { layout.atx24 = null; layout.eps8 = null; }
    if (!st.inCase || gpuCoverIdx(layout.gpu).some(i => st.cover[i])) layout.gpu = null;
  }
  for (const k of Object.keys(S)) S[k].occupant = null;
  for (const p of parts) {
    const sl = layout[p.id] && S[layout[p.id]] ? layout[p.id] : null;
    p.slot = sl; p.moving = false;
    if (sl) { S[sl].occupant = p.id; p.base.pos.copy(S[sl].pos); p.base.quat.identity(); }
    else { p.base.pos.copy(p.tray.pos); p.base.quat.copy(p.tray.quat); }
    p.screwed = !!sl;
  }
  setSocketOpen(0); batOut = false; refresh();
}
function setCPU(key) {
  cpuModelKey = key; partById.cpu.obj.userData.setModel(DATA.cpuModels[key]); refresh();
}

// ================================================================ Netzteil-Messung
function psuMeasure() {
  if (!S.atx24.occupant) return '<b class="bad">Der 24-Pin-Stecker steckt nicht – am Board lässt sich nichts messen.</b>';
  const row = (n, v, ok) => `<tr><td>${n}</td><td><b class="${ok ? 'good' : 'bad'}">${v}</b></td><td>${ok ? '✓' : '✕'}</td></tr>`;
  const bad = faults.psuBad;
  const tester = `<b>Netzteiltester (Netzteil allein)</b><table class="mtab">${row('+12 V (gelb)', bad ? '10,31 V' : '12,08 V', !bad)}${row('+5 V (rot)', bad ? '4,71 V' : '5,03 V', !bad)}${row('+3,3 V (orange)', bad ? '3,29 V' : '3,34 V', true)}${row('+5 V Standby (lila)', '5,02 V', true)}${row('Power Good (grau)', bad ? 'fehlt' : 'OK', !bad)}</table>`;
  let board;
  if (faults.shortBolt) board = '<b class="bad">Am Board beim Einschalten: Alle Spannungen brechen nach weniger als 0,1 s auf 0 V ein – das Netzteil schaltet sich selbst ab.</b>';
  else if (faults.fpanelWrong) board = '<b>Am Board: +5 V Standby liegt an (5,02 V).</b><small>Beim Drücken des Einschalters schaltet das Netzteil gar nicht erst ein.</small>';
  else if (bad) board = '<b class="bad">Am Board beim Einschalten: gleiche Werte wie am Tester, dann schaltet das Board ab.</b>';
  else board = '<b>Am Board beim Einschalten: alle Spannungen stabil.</b>';
  return tester + '<small>Erlaubt sind ±5 % (z. B. +12 V: 11,40–12,60 V).</small>' + board;
}
const badBolt = new THREE.Group(); const badBoltHome = new THREE.Vector3();
{
  const p = L(392, 705);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.04, 6), M.brass); m.position.y = -0.68; m.castShadow = true; m.userData.id = 'badbolt'; badBolt.add(m);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.08, 8, 32), new THREE.MeshBasicMaterial({ color: 0xff3030 })); ring.rotation.x = Math.PI / 2; ring.position.y = -1.12; ring.visible = false; badBolt.add(ring);
  badBolt.userData.ring = ring; badBolt.userData.mesh = m;
  badBolt.position.set(p.x, 0, p.z); badBolt.visible = false; scene.add(badBolt); badBoltHome.set(p.x, 0, p.z);
}
// Ein/Aus-Taster auf der Werkbank: kleiner Taster am Kabel an den PW-Pins von F_PANEL (nur ohne Gehäuse)
const benchSw = new THREE.Group(); scene.add(benchSw);
{
  const fl = board.labels.find(l => l.id === 'fpanel'), f = fl ? fl.pos.clone() : L(672, 893);
  const pin = new THREE.Vector3(f.x + 0.3, 0.55, f.z - 0.13), sw = new THREE.Vector3(f.x + 2.2, -0.05, BOARD.h / 2 + 3.2);
  const wire = (dz, col) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(pin.x + dz, pin.y + 0.2, pin.z), new THREE.Vector3(pin.x + dz, 1.4, pin.z + 0.6), new THREE.Vector3(pin.x + 0.8 + dz, 0.6, BOARD.h / 2 + 0.6), new THREE.Vector3(sw.x - 0.6 + dz, 0.1, sw.z - 1.2), new THREE.Vector3(sw.x + dz * 0.5, 0.25, sw.z - 0.4)]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.07, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })); benchSw.add(m); };
  wire(0, 0xf5f5f5); wire(0.25, 0x151515);
  const plugH = box(0.6, 0.45, 0.3, M.plastic); plugH.position.set(pin.x + 0.12, pin.y + 0.15, pin.z); benchSw.add(plugH);
  const base = box(1.6, 0.6, 1.1, M.plastic); base.position.set(sw.x, 0.25, sw.z); benchSw.add(base);
  const cap = cyl(0.36, 0.3, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }), 20); cap.position.set(sw.x, 0.65, sw.z); benchSw.add(cap);
  benchSw.userData.cap = cap;
  benchSw.traverse(m => { if (m.isMesh) { m.userData.id = 'pwrsw'; board.pick.push(m); } });
}
function syncBenchSw() { const on = !(caseMode && caseObj.st.inCase); if (benchSw.visible === on) return; benchSw.visible = on; benchSw.traverse(m => m.layers.set(on ? 0 : 1)); }   // Ebene 1: wird weder gezeichnet noch getroffen
function pressCap(m) { const y0 = m.position.y; tween(0.25, k => { m.position.y = y0 - Math.sin(k * Math.PI) * 0.15; }, () => { m.position.y = y0; }); }
// Taster: Ein/Aus (kurz drücken) bzw. Reset (Neustart nur bei laufendem PC)
function pressPower(src) {
  if (src === 'bench' && !benchSw.visible) return;
  if (src === 'case') {
    caseObj.press('power');
    if (!caseObj.st.fp) return toast('Der Gehäuse-Taster ist noch nicht mit dem Mainboard verbunden – Front-Panel-Kabel an F_PANEL anschließen.', 'warn');
  } else pressCap(benchSw.userData.cap);
  act(powered ? 'Ein/Aus-Taster gedrückt (PC aus)' : 'Ein/Aus-Taster gedrückt');
  powerOn();
}
function pressReset() {
  caseObj.press('reset');
  if (!caseObj.st.fp) return toast('Der Reset-Taster ist noch nicht verbunden – Front-Panel-Kabel an F_PANEL anschließen.', 'warn');
  if (!powered) return toast('Reset startet nur einen laufenden PC neu – der PC ist aus.', 'info');
  act('Reset-Taster gedrückt: Neustart'); toast('Reset: Der PC startet neu.', 'info');
  powerOff(); setTimeout(() => powerOn(), 600);
}
// Klick auf ein Gehäuse-Teil (Maus, Finger oder Blick im Cardboard)
function caseClick(c) {
  if (c === 'pwrbtn') return pressPower('case');
  if (c === 'rstbtn') return pressReset();
  if (c.startsWith('m2screw:')) return screwM2(c.split(':')[1]);
  if (!caseObj.click(c)) select(c.split(':')[0] === 'cover' ? 'slotcover' : c.split(':')[0], false);
}
const CASE_NAMES = { case: 'Gehäuse', psu: 'Netzteil', ioshield: 'I/O-Blende', pwrbtn: 'Power-Taster', rstbtn: 'Reset-Taster', gpupow: 'PCIe-Stromkabel (Grafikkarte)', hole: 'Abstandsbolzen', bscrew: 'Mainboard-Schraube', cover: 'Slotblende', gscrew: 'Schraube Slotblech', fp: 'Front-Panel-Kabel', side: 'Seitenteil' };
function caseName(c) {
  const [k, a] = c.split(':');
  if (k === 'fan') return `Lüfter ${caseObj.FAN_SLOTS[a]?.name || ''}${caseObj.st.fans[a] ? (caseObj.st.fans[a] === 'in' ? ' (Zuluft)' : ' (Abluft)') : ' – einbauen'}`;
  if (k === 'cable') return 'Kabel: ' + (caseObj.CABLE_NAME[a] || a);
  if (k === 'm2screw') return `M.2-Schraube (${S[a]?.name || ''})`;
  return CASE_NAMES[k] || k;
}
function setBadBolt(on) {
  badBolt.visible = on; badBolt.userData.ring.visible = false;
  const i = board.pick.indexOf(badBolt.userData.mesh);
  if (on && i < 0) board.pick.push(badBolt.userData.mesh);
  if (!on && i >= 0) board.pick.splice(i, 1);
}


// ================================================================ Gehäuse-Modus
const COVER_OF = { pcie16: 1, pcie1_1: 2, pcie1_3: 4, pcie1_4: 5, pcie1_5: 6 };
const gpuCoverIdx = (slot) => slot && COVER_OF[slot] != null ? [COVER_OF[slot], COVER_OF[slot] + 1].filter(i => i < 7) : [];
let caseMode = false, boardFlying = false;
const caseObj = createCase(scene, {
  toast: (m, k) => toast(m, k), act: (t) => act(t), onChange: () => { hwChanged(); refresh(); { const a = caseObj.info().air; if (caseObj.st.inCase) taskEvent('case-air', { level: a.level, tidy: a.tidy, cables: a.cables }); } if (selected && ['case', 'psu', 'ioshield', 'fpanel'].includes(selected)) select(selected, false); },
  isPowered: () => powered, sound: () => soundOn, gpuCovers: () => gpuCoverIdx(partById.gpu.slot),
  cablesIn: () => !!(S.atx24.occupant || S.eps8.occupant),
  slotPos: (k) => k === 'fpanel' ? L(672, 893) : null,
  plugPos: (k) => S[k].occupant ? S[k].pos : null,
  gpuPlug: () => { const p = partById.gpu; if (!p.slot || !caseMode || !caseObj.st.inCase || p.moving) return null; p.obj.updateMatrixWorld(true); return p.obj.localToWorld(p.obj.userData.plug.clone()); },
  // Anschlüsse der Rück-I/O (Weltkoordinaten bei eingebautem Board) → Öffnungen der I/O-Blende
  ioPorts: () => { const out = []; board.root.updateMatrixWorld(true); board.root.traverse(m => { if (m.isMesh && m.userData.id === 'io') { const b = new THREE.Box3().setFromObject(m); out.push({ z0: b.min.z, z1: b.max.z, y0: b.min.y, y1: b.max.y }); } }); return out; },
  fanHeader: () => L(738, 430),
});
const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.16));
const secured = (p) => p.screwed || hsOn(p.slot);
// Klickpunkte für die M.2-Schrauben
const m2Hot = {};
for (const k of ['m2a', 'm2p']) {
  const pos = S[k].pos.clone().add(new THREE.Vector3(-7.45, 0.25, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.09, 8, 28), new THREE.MeshBasicMaterial({ color: 0x22c55e, depthTest: false, transparent: true }));
  ring.rotation.x = Math.PI / 2; ring.position.copy(pos); ring.renderOrder = 10; ring.visible = false; scene.add(ring);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.8, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.copy(pos); hit.visible = false; scene.add(hit);
  hit.userData.cid = 'm2screw:' + k;
  // größere Trefferfläche nur für die Blicksteuerung (Cardboard)
  const vr = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.2, 12), new THREE.MeshBasicMaterial({ visible: false })); vr.position.copy(pos); vr.userData.cid = 'm2screw:' + k; scene.add(vr);
  m2Hot[k] = { ring, hit, vr, home: pos };
}
function syncM2() {
  for (const k of ['m2a', 'm2p']) {
    const p = S[k].occupant ? partById[S[k].occupant] : null;
    const show = !!p && !p.moving && !secured(p) && !powered;
    m2Hot[k].ring.visible = show; m2Hot[k].hit.visible = !!p && !p.moving && !hsOn(k);
    m2Hot[k].ring.position.copy(m2Hot[k].home).add(asm); m2Hot[k].hit.position.copy(m2Hot[k].home).add(asm); m2Hot[k].vr.position.copy(m2Hot[k].hit.position);
  }
  for (const id of ['nvme1', 'nvme2']) {
    const p = partById[id];
    p.obj.userData.screw && (p.obj.userData.screw.visible = !!p.slot && p.screwed);
    if (p.slot && !p.moving) p.base.quat.copy(secured(p) ? new THREE.Quaternion() : tilt);
  }
}
function screwM2(slotKey) {
  const p = S[slotKey].occupant ? partById[S[slotKey].occupant] : null; if (!p) return;
  if (powered) return toast('Erst den PC ausschalten!', 'warn');
  if (caseMode && caseObj.st.side) return toast('Erst das Seitenteil abnehmen.', 'warn');
  if (hsOn(slotKey)) return toast('Der M.2-Kühlkörper hält die SSD fest – erst den Kühlkörper abnehmen.', 'warn');
  p.screwed = !p.screwed;
  const sc = p.obj.userData.screw; if (sc) { sc.visible = true; const y0 = 0.1; tween(0.6, k => { const e = p.screwed ? k : 1 - k; sc.position.y = y0 + (1 - e) * 0.5; sc.rotation.y = e * Math.PI * 6; }, () => { sc.position.y = y0; syncM2(); }); }
  caseObj.sound('screw');
  act(`M.2-Schraube ${p.screwed ? 'festgezogen' : 'gelöst'} (${S[slotKey].name})`);
  if (p.screwed) taskEvent('secure', { slot: slotKey });
  toast(p.screwed ? `SSD in ${S[slotKey].name} festgeschraubt.` : 'Schraube gelöst – die SSD federt schräg nach oben.', 'info');
  syncM2(); refresh();
}
let casePlugs = null;
function setCaseMode(on, cfg) {
  if (on && activeComp()?.kind === 'exam' && !scenario?.def.caseMode) return;
  powerOff();
  caseMode = on; asm.set(0, 0, 0); boardFlying = false;
  caseObj.reset(cfg || {}); caseObj.setOn(on);
  // Für den Einbau ins Gehäuse müssen die Stromstecker ab – beim Verlassen wieder anstecken, wenn das Board draußen liegt
  if (on && !cfg?.inCase) {
    casePlugs = [];
    for (const id of ['atx24', 'eps8']) { const p = partById[id]; if (p.slot) { casePlugs.push([id, p.slot]); S[p.slot].occupant = null; p.slot = null; p.base.pos.copy(p.tray.pos); p.base.quat.copy(p.tray.quat); } }
    if (casePlugs.length) toast('Die Stromstecker (24-Pin und 8-Pin) wurden abgezogen, damit das Mainboard ins Gehäuse kann. Beim Verlassen des Gehäuse-Modus werden sie wieder angesteckt.', 'info');
  }
  if (!on) {
    deselect();
    for (const [id, sl] of casePlugs || []) { const p = partById[id]; if (!p.slot && !S[sl].occupant) { S[sl].occupant = id; p.slot = sl; p.base.pos.copy(S[sl].pos); p.base.quat.identity(); } }
    casePlugs = null;
  }
  $('#btn-case').classList.toggle('active', on);
  if (on && cfg?.inCase) flyTo(new THREE.Vector3(8, 60, 52), new THREE.Vector3(2, 4, 3), 1.2);
  else if (on) flyTo(new THREE.Vector3(-22, 64, 58), new THREE.Vector3(-18, 0, 6), 1.2); else flyTo(HOME.pos, HOME.target, 1);
  refresh();
}
function boardFly(into) {
  const st = caseObj.st;
  if (boardFlying) return;
  if (powered) return toast('Erst den PC ausschalten!', 'warn');
  if (st.side) return toast('Erst das Seitenteil abnehmen.', 'warn');
  if (S.atx24.occupant || S.eps8.occupant) return toast('Erst die Stromstecker (24-Pin und 8-Pin) abziehen.', 'warn');
  if (partById.gpu.slot) return toast(into ? 'Die Grafikkarte kommt erst nach dem Mainboard ins Gehäuse – vorher ausbauen.' : 'Erst die Grafikkarte ausbauen (Slotblech-Schrauben lösen).', 'warn');
  if (into && !st.io) return toast('Erst die I/O-Blende in die Rückwand drücken – sonst muss das Board später wieder raus.', 'warn');
  if (!into && st.bscrew.some(Boolean)) return toast('Erst alle Mainboard-Schrauben lösen.', 'warn');
  if (!into && st.fp) return toast('Erst die Front-Panel-Kabel abziehen.', 'warn');
  if (parts.some(p => p.moving)) return;
  deselect(); boardFlying = true;
  const P = CASE_PARK.clone(), up = new THREE.Vector3(0, 16, 0);
  const pts = into ? [new THREE.Vector3(), up.clone(), P.clone().add(up), P.clone()] : [P.clone(), P.clone().add(up), up.clone(), new THREE.Vector3()];
  if (!into) { st.inCase = false; caseObj.group.position.copy(P); asm.copy(P); camera.position.add(P); controls.target.add(P); caseObj.sync(); }
  const legs = [0.6, 1.1, 0.7]; let leg = 0;
  const run = () => {
    if (leg >= 3) {
      if (into) { caseObj.group.position.set(0, 0, 0); asm.set(0, 0, 0); camera.position.sub(P); controls.target.sub(P); st.inCase = true; }
      boardFlying = false; caseObj.sync(); syncM2(); refresh();
      act(into ? 'Mainboard ins Gehäuse gesetzt' : 'Mainboard aus dem Gehäuse genommen');
      toast(into ? 'Mainboard liegt im Gehäuse. Jetzt mit den 6 Schrauben befestigen (grüne Ringe anklicken).' : 'Mainboard liegt wieder auf der ESD-Matte.', 'info');
      return;
    }
    const a = pts[leg], b = pts[leg + 1], last = asm.clone();
    tween(legs[leg], k => { const e = k * k * (3 - 2 * k); asm.lerpVectors(a, b, e); const d = asm.clone().sub(last); camera.position.add(d); controls.target.add(d); last.copy(asm); }, () => { leg++; run(); });
  };
  run();
}
function caseInfoHTML() {
  const st = caseObj.st, i = caseObj.info();
  const row = (ok, t, warn) => `<li class="${ok ? 'ok' : warn ? 'warn' : ''}"><span>${ok ? '✓' : warn ? '!' : '○'}</span>${t}</li>`;
  return `<ul class="case-check">
    ${row(i.standoffsOk && !i.wrongStandoff, `Abstandsbolzen: ${st.standoff.filter(Boolean).length} gesetzt`, i.wrongStandoff)}
    ${row(st.io, 'I/O-Blende')}${row(i.psuReady, `Netzteil ${st.psu ? `eingebaut, ${st.psuScrews}/4 Schrauben` : 'nicht eingebaut'}`)}
    ${row(st.inCase && i.boardScrews === i.boardScrewsMax, st.inCase ? `Mainboard im Gehäuse, ${i.boardScrews}/${i.boardScrewsMax} Schrauben` : 'Mainboard nicht im Gehäuse')}
    ${row(!partById.gpu.slot || i.gpuScrewed, partById.gpu.slot ? `Grafikkarte ${i.gpuScrewed ? 'festgeschraubt' : 'nicht festgeschraubt'}` : 'keine Grafikkarte')}
    ${row(!partById.gpu.slot || st.gpuPower, partById.gpu.slot ? `PCIe-Strom zur Grafikkarte ${st.gpuPower ? 'angeschlossen' : 'fehlt'}` : 'PCIe-Strom: keine Grafikkarte')}
    ${row(st.fp, 'Front-Panel-Kabel')}${row(st.side, 'Seitenteil')}
    ${row(i.air.level === 'gut', `Luftstrom: ${i.air.level} (${i.air.fans} Lüfter)`, i.air.level === 'schlecht')}
    ${row(i.air.tidy, i.air.cables ? `Kabel: ${i.air.cables - i.air.messy}/${i.air.cables} hinter dem Mainboard-Träger verlegt` : 'Kabel: noch keine angeschlossen')}</ul>
    <p class="mini-note" style="font-family:inherit">${esc(i.air.text)}<br>Unter Last ca. <b>CPU ${i.air.cpu} °C</b>${i.air.gpu != null ? ` · <b>GPU ${i.air.gpu} °C</b>` : ''}${i.air.throttle ? ' – <b class="bad">drosselt!</b>' : ''}</p>
    <p class="mini-note" style="font-family:inherit">Lüfter anklicken: einsetzen (saugt rein) → umdrehen (bläst raus) → ausbauen. Kabel anklicken: hinter den Mainboard-Träger verlegen oder wieder direkt.</p>`;
}
function caseActions(id, action, extra) {
  const st = caseObj.st;
  if (id === 'case') {
    const d = document.createElement('div'); d.innerHTML = caseInfoHTML(); extra.appendChild(d);
    action(st.inCase ? '⬆ Mainboard aus dem Gehäuse nehmen' : '⬇ Mainboard ins Gehäuse setzen', () => boardFly(!st.inCase));
    if (st.inCase) action(st.fp ? '🔌 Front-Panel-Kabel abziehen' : '🔌 Front-Panel-Kabel an F_PANEL anschließen', () => caseObj.setFP(!st.fp));
    action(st.side ? '🪟 Seitenteil abnehmen' : '🪟 Seitenteil montieren', () => caseObj.setSide(!st.side));
    action(st.air ? '💨 Luftstrom ausblenden' : '💨 Luftstrom anzeigen', () => { caseObj.setAir(!st.air); if (!st.air) return; stats.airView = true; taskEvent('airview'); refresh(); });
    if (st.inCase && partById.gpu.slot && st.psu) action(st.gpuPower ? '🔌 PCIe-Strom von der Grafikkarte abziehen' : '🔌 PCIe-Stromkabel (8-Pin) an die Grafikkarte', () => caseObj.click('gpupow'));
    action('🔦 Abstandsbolzen mit dem Board vergleichen', () => {
      act('Abstandsbolzen mit Montagelöchern verglichen');
      toast(`Das Board hat 6 Montagelöcher. ${caseObj.info().wrongStandoff ? 'Mindestens ein Bolzen sitzt an einer Stelle OHNE Loch im Board → Kurzschlussgefahr!' : 'Alle gesetzten Bolzen liegen unter Montagelöchern.'} ${caseObj.info().standoffsOk ? '' : 'Es fehlen noch Bolzen unter Montagelöchern.'}`, caseObj.info().wrongStandoff ? 'warn' : 'info');
    });
  }
  if (id === 'psu') {
    action(st.psu ? '⬆ Netzteil ausbauen' : '⬇ Netzteil ins Gehäuse setzen', () => caseObj.installPSU(!st.psu));
    action('🔌 Netzteil-Werkbank öffnen (messen, testen, Effizienz)', () => psuBench.open());
    if (st.psu) action(st.psuScrews === 4 ? '🪛 4 Schrauben lösen' : '🪛 Mit 4 Schrauben an der Rückwand befestigen', () => caseObj.screwPSU(st.psuScrews !== 4));
  }
  if (id === 'ioshield') action(st.io ? '⬆ I/O-Blende entfernen' : '⬇ I/O-Blende in die Rückwand drücken', () => caseObj.setIO(!st.io));
  if (id === 'fpanel' && caseMode && st.inCase) action(st.fp ? '🔌 Front-Panel-Kabel abziehen' : '🔌 Front-Panel-Kabel vom Gehäuse anschließen', () => caseObj.setFP(!st.fp));
}
// ---------------- Gehäuse-Modus: „Nächster Schritt“-Führung
function caseNext() {
  const st = caseObj.st, i = caseObj.info(), gpu = !!partById.gpu.slot;
  if (powered) return null;
  if (st.side && !st.inCase) return { t: 'Seitenteil abnehmen, damit du ins Gehäuse kommst.', b: '🪟 Seitenteil abnehmen', go: () => caseObj.setSide(false) };
  if (!st.psu) return { t: 'Das Netzteil kommt zuerst ins Gehäuse (unten hinten) – mit der Maus/dem Finger hineinziehen oder den Knopf nutzen.', b: '⬇ Netzteil einsetzen', go: () => caseObj.installPSU(true), sel: 'psu' };
  if (st.psuScrews < 4) return { t: 'Netzteil mit 4 Schrauben an der Rückwand befestigen.', b: '🪛 Festschrauben', go: () => caseObj.screwPSU(true), sel: 'psu' };
  if (!st.io) return { t: 'I/O-Blende von innen in die Rückwand drücken (hineinziehen) – vor dem Mainboard!', b: '⬇ I/O-Blende einsetzen', go: () => caseObj.setIO(true), sel: 'ioshield' };
  if (!st.inCase && (!i.standoffsOk || i.wrongStandoff)) return { t: i.wrongStandoff ? 'Ein Abstandsbolzen sitzt an einer Stelle OHNE Montageloch im Board – wieder entfernen (anklicken)!' : 'Abstandsbolzen setzen: auf die gelben Ringe klicken – aber nur dort, wo das Mainboard ein Montageloch hat (6 Stück).', b: '🔦 Mit dem Board vergleichen', go: () => toast(`Das Board hat 6 Montagelöcher. ${i.wrongStandoff ? 'Mindestens ein Bolzen sitzt an einer Stelle OHNE Loch → Kurzschlussgefahr!' : `${st.standoff.filter(Boolean).length} Bolzen gesetzt.`}`, i.wrongStandoff ? 'warn' : 'info') };
  if (!st.inCase && (S.atx24.occupant || S.eps8.occupant)) return { t: 'Stromstecker vom Mainboard abziehen, bevor es ins Gehäuse kommt.', b: null };
  if (!st.inCase && gpu) return { t: 'Grafikkarte erst nach dem Mainboard einbauen – jetzt herausnehmen.', b: null };
  if (!st.inCase) return { t: 'Mainboard ins Gehäuse setzen.', b: '⬇ Mainboard einsetzen', go: () => boardFly(true) };
  if (i.boardScrews < i.boardScrewsMax) return { t: `Mainboard festschrauben: grüne Ringe anklicken (${i.boardScrews}/${i.boardScrewsMax}).`, b: null };
  if (!S.atx24.occupant || !S.eps8.occupant) return { t: '24-Pin- und 8-Pin-Stecker vom Netzteil am Mainboard anstecken (Stecker antippen → Steckplatz antippen).', b: null };
  if (!st.fp) return { t: 'Front-Panel-Kabel (Power-/Reset-Taster, LEDs) an F_PANEL anschließen – dann funktionieren die Taster vorne am Gehäuse.', b: '🔌 Anschließen', go: () => caseObj.setFP(true) };
  if (gpu && !i.gpuScrewed) return { t: 'Grafikkarte am Slotblech festschrauben (grüne Ringe an der Rückwand).', b: null };
  if (gpu && !st.gpuPower) return { t: 'PCIe-Stromkabel an die Grafikkarte anschließen.', b: '🔌 PCIe-Strom anschließen', go: () => caseObj.click('gpupow') };
  if (!i.air.tidy) return { t: 'Kabel hinter den Mainboard-Träger verlegen: Kabel anklicken.', b: null };
  if (i.air.level !== 'gut') return { t: 'Lüfter einsetzen und ausrichten: vorne rein, hinten/oben raus (Lüfter anklicken).', b: st.air ? null : '💨 Luftstrom anzeigen', go: () => { caseObj.setAir(true); stats.airView = true; taskEvent('airview'); refresh(); } };
  if (!st.side) return { t: 'Seitenteil wieder montieren – dann kann der PC starten.', b: '🪟 Seitenteil montieren', go: () => caseObj.setSide(true) };
  return { t: 'Fertig eingebaut! Jetzt den PC einschalten – mit dem Taster vorne am Gehäuse.', b: '⏻ PC einschalten', go: () => powerOn(), done: true };
}
function renderCaseGuide() {
  let g = $('#case-guide');
  if (!g) { g = document.createElement('div'); g.id = 'case-guide'; g.className = 'glass'; document.body.appendChild(g); }
  const n = caseMode && !scenario && !activeComp() ? caseNext() : null;   // in Szenarien keine Lösungshilfe
  g.hidden = !n; if (!n) return;
  g.classList.toggle('done', !!n.done);
  g.innerHTML = `<span class="cg-k">${n.done ? '✅' : '👉'} Nächster Schritt</span><span class="cg-t">${esc(n.t)}</span>${n.b ? `<button class="cg-b">${esc(n.b)}</button>` : ''}`;
  const b = g.querySelector('.cg-b'); if (b) b.onclick = () => { n.go(); if (n.sel) select(n.sel, false); setTimeout(() => { refresh(); renderCaseGuide(); }, 1300); };
}

function hitCase() {
  const list = [...(caseMode ? caseObj.pick : []), ...Object.values(m2Hot).map(h => h.hit)].filter(m => { let o = m; while (o) { if (!o.visible) return false; o = o.parent; } return true; });
  return ray.intersectObjects(list, false)[0] || null;
}

// ================================================================ Auswahl & Inspector
let selected = null;
const selBox = new THREE.Box3Helper(new THREE.Box3(), 0x38bdf8);
selBox.visible = false; scene.add(selBox);
function boxOf(id, installed = false) {
  const bx = new THREE.Box3();
  if (id === 'board') return bx.setFromCenterAndSize(new THREE.Vector3(0, 1, 0), new THREE.Vector3(24.4, 2, 30.5));
  if (['case', 'psu', 'ioshield'].includes(id)) { caseObj.pick.filter(m => m.userData.cid === id).forEach(m => bx.expandByObject(m)); return bx; }
  [...board.pick, ...pickParts].filter(m => m.userData.id === id && (!installed || !m.userData.part || partById[m.userData.part].slot)).forEach(m => bx.expandByObject(m));
  return bx;
}
function select(id, focus = true) {
  if (target && target.p.info !== id) clearTargets();
  selected = id; taskEvent('select', { id });
  const it = DATA.items[id];
  if (!it) return;
  if (id === 'cpu') stats.cpuChecked = true;
  if (id === 'qflash' || id === 'bios') stats.qflashSeen = true;
  const cat = DATA.categories[it.cat];
  $('#inspector').style.setProperty('--accent', cat.color);
  $('#inspector-tag').textContent = cat.name.toUpperCase();
  $('#inspector-title').textContent = it.title;
  $('#inspector-subtitle').textContent = it.subtitle || '';
  $('#inspector-desc').textContent = it.desc;
  $('#inspector-tip').textContent = it.tip || '';
  $('#inspector-tip').hidden = !it.tip;
  let specs = it.specs || [];
  const extra = $('#inspector-extra'); extra.innerHTML = '';
  const acts = $('#inspector-actions'); acts.innerHTML = '';
  const action = (label, fn, cls = '') => { const b = document.createElement('button'); b.className = 'act-btn ' + cls; b.textContent = label; b.onclick = fn; acts.appendChild(b); };
  if (id === 'cpu') {
    const m = DATA.cpuModels[cpuModelKey];
    specs = [
      ['Modell', `${m.family} ${m.name}`], ['Generation', m.code],
      ['Kerne', m.socket === 'AM4' ? `${m.pCores} Kerne (alle gleich, mit SMT)` : m.eCores ? `${m.pCores + m.eCores} (${m.pCores} P-Cores + ${m.eCores} E-Cores)` : `${m.pCores} P-Cores`],
      ['Threads', m.threads], [m.socket === 'AM4' ? 'Takt' : 'Takt P-Cores', `${m.pBase} GHz Basis / bis ${m.pTurbo} GHz Turbo`],
      ...(m.socket === 'AM4' ? [] : [['Takt E-Cores', m.eCores ? `${m.eBase} GHz Basis / bis ${m.eTurbo} GHz Turbo` : '–']]),
      ['L1-Cache', m.socket === 'AM4' ? 'je Kern 64 KB' : 'je P-Core 80 KB, je E-Core 96 KB'], ['L2-Cache', m.l2], ['L3-Cache', `${m.l3} (gemeinsam)`],
      [m.socket === 'AM4' ? 'TDP / PPT (max.)' : 'Leistung (Basis / max.)', `${m.pbp} / ${m.mtp}`], ['Integrierte Grafik', m.igpu || (m.socket === 'AM4' ? 'keine – Grafikkarte nötig' : 'keine (F-Modell)')],
      ['RAM offiziell', m.mem], ['Sockel', m.socket || 'LGA1700'], ...(m.pcie ? [['PCIe der CPU', `PCIe ${m.pcie} (x16-Slot und M2A_CPU)`]] : []),
    ];
    if (!scenario || scenario.def.id === 'build') {
      const sel = document.createElement('select');
      sel.innerHTML = Object.keys(DATA.cpuModels).map(k => `<option value="${k}" ${k === cpuModelKey ? 'selected' : ''}>${DATA.cpuModels[k].family} ${DATA.cpuModels[k].name}</option>`).join('');
      sel.onchange = () => { setCPU(sel.value); select('cpu', false); };
      const lab = document.createElement('label'); lab.className = 'cpu-pick'; lab.textContent = 'CPU wechseln: '; lab.appendChild(sel); extra.appendChild(lab);
    }
  }
  if (id === 'ram' || id === 'ramslots') {
    const used = ['A1', 'A2', 'B1', 'B2'].map(n => `${n}: ${S['dimm' + n].occupant ? '●' : '○'}`).join('  ');
    const d = document.createElement('div'); d.className = 'mini-note'; d.textContent = 'Belegung – ' + used; extra.appendChild(d);
  }
  if (id === 'cmos') {
    const out = document.createElement('div'); out.className = 'meter'; out.hidden = true; extra.appendChild(out);
    action('🔋 Spannung messen (Multimeter)', () => {
      stats.measured = true; refresh();
      const v = faults.cmosEmpty ? 2.1 : 3.05;
      out.hidden = false; out.className = 'meter ' + (v < 2.5 ? 'bad' : 'good');
      out.innerHTML = `<span>Multimeter</span><b>${v.toFixed(2).replace('.', ',')} V</b><small>${v < 2.5 ? 'zu niedrig – Batterie ist leer (Soll: ca. 3 V)' : 'in Ordnung (Soll: ca. 3 V)'}</small>`;
    });
  }
  if (id === 'qflash') action('⚡ Q-Flash Plus drücken (BIOS vom USB-Stick)', qflash);
  if (id === 'bios') {
    const d = document.createElement('div'); d.className = 'mini-note'; d.textContent = 'Installierte BIOS-Version: ' + (faults.biosOld ? 'F2 (alt)' : 'F9 (aktuell)'); extra.appendChild(d);
    action('⚙ BIOS-Setup öffnen (Neustart + Entf)', () => requestSetup(true));
  }
  if (id === 'atx24') {
    action('🔌 Netzteil-Werkbank öffnen (Pins messen, Tester, Effizienz)', () => psuBench.open());
    const out = document.createElement('div'); out.className = 'tool-box'; out.hidden = true; extra.appendChild(out);
    action('📏 Netzteil messen (Multimeter + Netzteiltester)', () => { stats.measuredPsu = true; taskEvent('measure', { what: 'psu' }); act('Netzteil gemessen'); out.hidden = false; out.innerHTML = psuMeasure(); refresh(); });
    action('🔁 Netzteil gegen Ersatznetzteil tauschen', () => {
      if (powered) return toast('Erst den PC ausschalten!', 'warn');
      faults.psuBad = false; hwChanged(); act('Netzteil getauscht');
      toast('Ersatznetzteil eingebaut und angeschlossen.', 'info'); refresh();
    });
  }
  if (id === 'fpanel') {
    const out = document.createElement('div'); out.className = 'tool-box'; out.hidden = true; extra.appendChild(out);
    action('🔍 Belegung am F_PANEL prüfen', () => {
      stats.fpanelChecked = true; act('F_PANEL-Belegung geprüft'); out.hidden = false;
      out.innerHTML = faults.fpanelWrong ? '<b class="bad">Stecker „POWER SW“ steckt auf RES+/RES−, Stecker „RESET SW“ steckt auf PW+/PW−.</b><small>Laut Handbuch gehört POWER SW auf PW.</small>' : '<b>Alle Stecker sitzen richtig:</b><small>POWER SW → PW, RESET SW → RES, POWER LED → PLED, HDD LED → HD</small>';
      if (faults.fpanelWrong) select('fpanel', false), setTimeout(() => { const o = document.querySelector('#inspector-extra .tool-box'); if (o) { o.hidden = false; o.innerHTML = out.innerHTML; } }, 0);
      refresh();
    });
    if (faults.fpanelWrong && stats.fpanelChecked) action('🔧 Stecker richtig umstecken', () => { hwChanged(); if (powered) return toast('Erst den PC ausschalten!', 'warn'); faults.fpanelWrong = false; act('F_PANEL-Stecker richtig umgesteckt'); toast('POWER SW steckt jetzt auf PW+/PW−.', 'info'); select('fpanel', false); refresh(); });
    action('🪛 PW-Kontakte mit Schraubendreher überbrücken (Test)', () => { if (powered) return toast('Der PC läuft schon.', 'warn'); toast('Kontakte PW+ und PW− kurz überbrückt …', 'info'); powerOn({ bypass: true }); });
  }
  if (id === 'board') action('🔦 Board ausbauen und Unterseite prüfen', () => {
    if (powered) return toast('Erst den PC ausschalten!', 'warn');
    act('Board-Unterseite geprüft');
    if (faults.shortBolt) { badBolt.userData.ring.visible = true; select('badbolt', false); const p = badBolt.position; flyTo(new THREE.Vector3(p.x + 14, 4, p.z + 18), new THREE.Vector3(p.x, -0.8, p.z), 1.2); toast('Unter dem Board steckt ein Abstandsbolzen an einer Stelle ohne Montageloch!', 'warn'); }
    else toast('Unterseite in Ordnung: Alle Abstandsbolzen sitzen unter Montagelöchern.', 'info');
  });
  if (id === 'badbolt') action('🔧 Abstandsbolzen entfernen', () => {
    if (powered) return toast('Erst den PC ausschalten!', 'warn');
    faults.shortBolt = false; hwChanged(); setBadBolt(false); act('falschen Abstandsbolzen entfernt'); deselect(); toast('Bolzen entfernt, Board wieder eingebaut.', 'info'); refresh();
  });
  if (id === 'socket') {
    const out = document.createElement('div'); out.className = 'tool-box'; out.hidden = true; extra.appendChild(out);
    action('🔍 Kontakte mit der Lupe prüfen', () => {
      if (S.socket.occupant) return toast('Dafür erst Kühler und CPU ausbauen.', 'warn');
      stats.pinsChecked = true; act('Sockel-Kontakte geprüft'); refresh();
      select('socket', false);
      const o = document.querySelector('#inspector-extra .tool-box'); o.hidden = false;
      o.innerHTML = faults.bentPins ? '<b class="bad">Im unteren Bereich sind mehrere Kontakte verbogen!</b><small>Sie berühren die CPU nicht mehr richtig.</small>' : '<b>Alle Kontakte sind gerade.</b>';
    });
    if (faults.bentPins && stats.pinsChecked && !S.socket.occupant) action('🔧 Kontakte vorsichtig ausrichten (Lupe + Pinzette)', () => { faults.bentPins = false; hwChanged(); act('Sockel-Kontakte ausgerichtet'); toast('Kontakte ausgerichtet. Jetzt CPU und Kühler wieder einbauen.', 'info'); select('socket', false); refresh(); });
  }
  if (id === 'cooler' && partById.cooler.slot) {
    const out = document.createElement('div'); out.className = 'tool-box'; out.hidden = true; extra.appendChild(out);
    action('👀 Lüfterkabel prüfen', () => {
      act('Lüfterkabel geprüft'); out.hidden = false;
      out.innerHTML = faults.fanUnplugged ? '<b class="bad">Das Lüfterkabel hängt lose – es ist nirgends angeschlossen.</b>' : '<b>Das Lüfterkabel steckt an CPU_FAN.</b>';
    });
    if (faults.fanUnplugged) action('🔌 Lüfterkabel an CPU_FAN anschließen', () => { hwChanged(); if (powered) return toast('Erst den PC ausschalten!', 'warn'); faults.fanUnplugged = false; act('Lüfterkabel an CPU_FAN angeschlossen'); toast('Lüfterkabel steckt jetzt an CPU_FAN.', 'info'); select('cooler', false); refresh(); });
  }
  if (id === 'clrcmos') action('🪛 Jumper kurz überbrücken (Clear CMOS)', () => {
    if (powered) return toast('Erst den PC ausschalten!', 'warn');
    if (S.atx24.occupant) return toast('Vorher den Netzstecker ziehen! (Hier: 24-Pin-Stecker abziehen.)', 'warn');
    clearCMOS('Jumper CLR_CMOS');
  });
  caseActions(id, action, extra);
  $('#specs-grid').innerHTML = specs.map(([k, v]) => `<div class="spec"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  if (PAGE_OF[id]) action('📖 Mehr erfahren – ' + PAGES.find(p => p.id === PAGE_OF[id]).title, () => openDetail(PAGE_OF[id], id), 'more');
  if (MANUAL[id]) action(`📘 Handbuch S. ${MANUAL[id][0]} – ${MANUAL[id][1]}`, () => window.open(manualLink(MANUAL[id][0]), '_blank', 'noopener'), 'more');
  const ps = parts.filter(p => p.info === id);
  ps.forEach(p => {
    if (noPart(p)) return;
    const name = ps.length > 1 ? p.label : '';
    if (p.slot) return action(`⬆ Entnehmen${name ? ' (' + name + ' aus ' + slotName(p.slot) + ')' : ' (aus ' + slotName(p.slot) + ')'}`, () => { toggle(p); setTimeout(() => select(id, false), 50); });
    const bs = bestSlot(p);
    action(`⬇ Einsetzen${name ? ' (' + name : ' ('}${bs ? ' → ' + slotName(bs) : ''})`, () => { clearTargets(); toggle(p); setTimeout(() => select(id, false), 50); });
    if (compatibleSlots(p).filter(k => !S[k].occupant).length > 1) action(`🎯 ${name || 'Steckplatz'}: anderen Steckplatz wählen`, () => { showTargets(p); toast('Tippe auf dem Mainboard auf einen leuchtenden Steckplatz (grün = empfohlen).', 'info'); });
  });
  $('#inspector').classList.add('open');
  showBox(id, cat.color, focus);
  document.querySelectorAll('.dock-item').forEach(d => d.classList.toggle('active', d.dataset.id === id));
}
function showBox(id, color, focus, installed = false) {
  const bx = boxOf(id, installed);
  if (bx.isEmpty()) { selBox.visible = false; return; }
  selBox.box.copy(bx).expandByScalar(0.15); selBox.material.color.set(color); selBox.visible = true; selBox.userData.id = id; selBox.userData.installed = installed;
  if (focus) focusOn(bx);
}
function deselect() { clearTargets(); selected = null; selBox.visible = false; $('#inspector').classList.remove('open'); document.querySelectorAll('.dock-item').forEach(d => d.classList.remove('active')); }
function flyTo(pos, target, dur = 0.9) {
  const fT = controls.target.clone(), fP = camera.position.clone();
  tween(dur, k => { const e = 1 - Math.pow(1 - k, 3); controls.target.lerpVectors(fT, target, e); camera.position.lerpVectors(fP, pos, e); });
}
function focusOn(bx, minD = 20) {
  const c = bx.getCenter(new THREE.Vector3()); const size = bx.getSize(new THREE.Vector3()).length();
  const dist = THREE.MathUtils.clamp(size * 2.2, minD, 55);
  const dir = camera.position.clone().sub(controls.target).normalize();
  if (dir.y < 0.55) { dir.y = 0.55; dir.normalize(); }
  flyTo(c.clone().add(dir.multiplyScalar(dist)), c);
}
$('#btn-close').onclick = deselect;
$('#btn-overview').onclick = () => { deselect(); flyTo(HOME.pos, HOME.target, 1); };

// Bauteil-Leiste unten
{
  const ids = ['board', 'cpu', 'cooler', 'socket', 'ram', 'ramslots', 'vrm', 'chipset', 'gpu', 'pcie16', 'nvme', 'm2a', 'sata', 'bios', 'cmos', 'crystal', 'debugled', 'qflash', 'io', 'atx24', 'eps8', 'superio', 'fpanel'];
  const dock = $('#bottom-dock');
  ids.forEach(id => {
    const it = DATA.items[id]; const cat = DATA.categories[it.cat];
    const b = document.createElement('button'); b.className = 'dock-item'; b.dataset.id = id; b.style.setProperty('--c', cat.color);
    b.innerHTML = `<span class="dot"></span>${esc(it.title.replace(/ \(.*\)$/, '').split(' – ')[0])}`;
    b.onclick = () => select(id);
    dock.appendChild(b);
  });
}

// ================================================================ Maus: Klicken, Ziehen, Doppelklick
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const LIFT = 5;
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -LIFT);
let drag = null, downAt = null, downCase = null, caseDrag = null;
const caseFloor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const snapMarker = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 1), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, depthWrite: false }));
snapMarker.visible = false; scene.add(snapMarker);
const SNAP_SIZE = { cpu: [4.2, 5], cooler: [9, 9], ram: [0.9, 14], gpu: [9.5, 1.1], nvme: [8.2, 2.4], m2hs: [11.2, 2.6], bat: [2.4, 2.4], atx24: [1.4, 4.6], eps8: [2.1, 1.5] };
const snapOffX = (type) => type === 'nvme' ? -3.6 : type === 'm2hs' ? -4 : 0;

// ---------------- Info-Fenster rechts: Bild nach links verschieben, damit Ablage und Board sichtbar bleiben
let viewShift = 0, viewShiftTarget = 0;
function updateViewShift() {
  const insp = $('#inspector'), open = insp.classList.contains('open');
  // Info-Fenster nicht unter die breite Knopfleiste schieben
  // … und nicht unter die Bereichs-Tabs oben (#areas)
  const ctr = document.querySelector('.controls');
  insp.style.top = '';
  const left = innerWidth - insp.offsetWidth - 16, top0 = parseFloat(getComputedStyle(insp).top) || 16;
  let top = top0;
  if (ctr && !document.body.classList.contains('ui-compact')) { const c = ctr.getBoundingClientRect(); if (c.right > left - 4) top = Math.max(top, c.bottom + 8); }
  const an = document.getElementById('areas');
  if (an && !an.hidden && an.offsetHeight) { const a = an.getBoundingClientRect(); if (a.right > left - 4 && a.bottom > top - 4) top = Math.max(top, a.bottom + 8); }
  if (top !== top0) insp.style.top = Math.round(top) + 'px';
  const narrow = document.body.classList.contains('ui-narrow') || document.body.classList.contains('ui-phone') || innerWidth < 900;
  viewShiftTarget = open && !narrow ? Math.round((innerWidth - insp.getBoundingClientRect().left) / 2 - 40) : 0;
}
new MutationObserver(updateViewShift).observe($('#inspector'), { attributes: true, attributeFilter: ['class'] });
addEventListener('resize', updateViewShift);
function applyViewShift(dt) {
  if (Math.abs(viewShift - viewShiftTarget) < 0.5 && (viewShift === viewShiftTarget)) return;
  viewShift += (viewShiftTarget - viewShift) * Math.min(1, dt * 8); if (Math.abs(viewShift - viewShiftTarget) < 0.5) viewShift = viewShiftTarget;
  const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
  if (viewShift) camera.setViewOffset(w, h, viewShift, 0, w, h); else camera.clearViewOffset();
}

// ---------------- Start-Ablauf-Fenster in den freien Bereich zwischen Seitenleiste, Info-Fenster und Leiste setzen
function placeBanner() {
  const b = $('#seq-banner'); if (!b) return;
  if (innerWidth < 700) { b.style.left = ''; b.style.width = ''; b.style.transform = ''; return; }
  const side = $('#side'), insp = $('#inspector'), ctr = document.querySelector('.controls');
  let L = 16, R = innerWidth - 16;
  if (side.classList.contains('open')) L = side.getBoundingClientRect().right + 12;
  if (insp.classList.contains('open')) R = Math.min(R, insp.getBoundingClientRect().left - 12);
  if (document.body.classList.contains('ui-compact') && ctr) R = Math.min(R, ctr.getBoundingClientRect().left - 12);
  const w = Math.max(320, Math.min(640, R - L));
  b.style.width = w + 'px'; b.style.left = Math.max(8, L + (R - L - w) / 2) + 'px'; b.style.transform = 'none';
}
for (const el of [$('#side'), $('#inspector')]) new MutationObserver(placeBanner).observe(el, { attributes: true, attributeFilter: ['class'] });
addEventListener('resize', placeBanner);

// ---------------- Rechte Leiste (Tablet-Ansicht): Scroll-Hinweis
{
  const c = document.querySelector('.controls'); const hint = document.createElement('div'); hint.className = 'ctl-more'; hint.textContent = '▼ mehr'; document.body.appendChild(hint);
  const upd = () => { const down = c.scrollTop + c.clientHeight < c.scrollHeight - 4; c.classList.toggle('more-down', down); c.classList.toggle('more-up', c.scrollTop > 4); hint.hidden = !down || !document.body.classList.contains('ui-compact'); };
  c.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); setTimeout(upd, 500); setInterval(upd, 2000);
}

// ---------------- Klick-und-Ziel: Bauteil antippen → passende Steckplätze leuchten → Steckplatz antippen
let selectedPart = null;
let target = null;            // { p, marks: [{ mesh, label, key }] }
function clearTargets() {
  if (!target) return;
  for (const m of target.marks) { scene.remove(m.mesh); m.mesh.material.dispose(); m.label.parent?.remove(m.label); }
  target = null;
}
function showTargets(p) {
  clearTargets();
  if (p.slot || p.moving || !SNAP_SIZE[p.type] || noPart(p)) return;
  const best = bestSlot(p);
  const keys = compatibleSlots(p).filter(k => !S[k].occupant);
  if (!keys.length) return;
  target = { p, marks: [] };
  for (const k of keys) {
    const why = canInsert(p, k), sz = SNAP_SIZE[p.type], sp = S[k].pos;
    const col = why ? 0xef4444 : k === best ? 0x22c55e : 0x38bdf8;
    const mesh = new THREE.Mesh(snapMarker.geometry, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: why ? 0.25 : 0.5, depthWrite: false }));
    mesh.scale.set(sz[0], 1, sz[1]); mesh.position.set(sp.x + snapOffX(p.type) + asm.x, 1.35 + asm.y, sp.z + asm.z); mesh.userData.targetKey = k; mesh.renderOrder = 5;
    scene.add(mesh);
    const el = document.createElement('button'); el.className = 'slot-target ' + (why ? 'bad' : k === best ? 'best' : '');
    el.textContent = slotName(k) + (why ? ' ✕' : k === best ? ' · empfohlen' : '');
    el.title = why || `${p.label} hier einsetzen`;
    el.onpointerdown = (e) => e.stopPropagation();
    el.onclick = (e) => { e.stopPropagation(); placeInto(k); };
    // nebeneinanderliegende RAM-Slots: Beschriftungen entlang des Slots versetzen (Kind erbt die Skalierung → durch sz teilen)
    const zOff = p.type === 'ram' ? (-1.5 + target.marks.length * 2.6) / sz[1] : 0;
    const label = new CSS2DObject(el); label.position.set(0, 0.6, zOff); mesh.add(label);
    target.marks.push({ mesh, label, key: k });
  }
}
function placeInto(k) {
  if (!target) return;
  const p = target.p, why = canInsert(p, k);
  if (why) return toast(why, 'warn');
  clearTargets();
  if (insertPart(p, k)) { if (p.type === 'ram') setTimeout(ramHint, 900); setTimeout(() => select(p.info, false), 60); }
}
function hitTarget() { if (!target) return null; const h = ray.intersectObjects(target.marks.map(m => m.mesh), false)[0]; return h?.object.userData.targetKey || null; }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && target) clearTargets(); });

function setNDC(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function hitPartFull() { const h = ray.intersectObjects(pickParts, false)[0]; return h ? { p: partById[h.object.userData.part], point: h.point } : null; }
function hitPart() { return hitPartFull()?.p || null; }
function hitAny() { const h = ray.intersectObjects([...pickParts, ...board.pick], false)[0]; return h?.object.userData.id; }

renderer.domElement.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  setNDC(e); downAt = { x: e.clientX, y: e.clientY }; downCase = null;
  if (boardFlying) return;
  const hit = hitPartFull(); const ch = hitCase();
  if (ch && (!hit || ch.distance < ray.ray.origin.distanceTo(hit.point) - 0.05)) {
    downCase = ch.object.userData.cid;
    if (downCase === 'psu' || downCase === 'ioshield' || downCase.startsWith('fan:')) { caseDrag = { id: downCase, started: false }; controls.enabled = false; }
    return;
  }
  const p = hit?.p;
  if (p && !p.moving) {
    const why = p.slot ? canRemove(p) : null;
    if (why) { toast(why, 'warn'); return; }
    const local = hit.point.clone().sub(p.obj.position).applyQuaternion(p.base.quat.clone().invert());
    drag = { p, started: false, local };
    controls.enabled = false;
  }
});
renderer.domElement.addEventListener('pointermove', e => {
  setNDC(e);
  if (caseDrag) {   // Netzteil / I/O-Blende schieben
    if (!caseDrag.started) {
      if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6) return;
      caseDrag.started = caseObj.dragStart(caseDrag.id);
      if (!caseDrag.started) { caseDrag = null; downCase = null; controls.enabled = true; return; }
    }
    caseFloor.constant = -(caseObj.group.position.y + caseObj.YT);
    const pt = new THREE.Vector3(); if (ray.ray.intersectPlane(caseFloor, pt)) caseObj.dragMove(pt.sub(caseObj.group.position));
    return;
  }
  if (!drag) { container.classList.toggle('pointer-hover', !!hitPart() || !!hitCase()); return; }
  if (!drag.started && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6) return;
  const p = drag.p;
  if (!drag.started) {
    drag.started = true;
    if (p.slot) { S[p.slot].occupant = null; p.slot = null; onRemoved(p); if (p.type === 'cpu') socketTo(1); refresh(); }
  }
  const pt = new THREE.Vector3();
  if (!ray.ray.intersectPlane(dragPlane, pt)) return;
  p.base.quat.slerp(new THREE.Quaternion(), 0.25);
  const target = pt.sub(drag.local.clone().applyQuaternion(p.base.quat));
  p.base.pos.lerp(new THREE.Vector3(target.x, LIFT - (p.type === 'gpu' ? 2 : 0), target.z), 0.6);
  drag.snap = null; let best = 3.2;
  for (const k of compatibleSlots(p)) {
    if (S[k].occupant) continue;
    const d = Math.hypot(S[k].pos.x - p.base.pos.x, S[k].pos.z - p.base.pos.z);
    if (d < best) { best = d; drag.snap = k; }
  }
  if (drag.snap) {
    const s = S[drag.snap], sz = SNAP_SIZE[p.type];
    snapMarker.material.color.set(!canInsert(p, drag.snap) ? 0x22c55e : 0xef4444);
    snapMarker.scale.set(sz[0], 1, sz[1]);
    snapMarker.position.set(s.pos.x + (p.type === 'nvme' ? -3.6 : p.type === 'm2hs' ? -4 : 0), 1.3, s.pos.z);
    snapMarker.visible = true;
  } else snapMarker.visible = false;
});
window.addEventListener('pointerup', e => {
  snapMarker.visible = false;
  if (caseDrag) { const cdr = caseDrag; caseDrag = null; controls.enabled = true; if (cdr.started) { caseObj.dragEnd(); downCase = null; downAt = null; return; } }
  if (!drag) {
    if (downCase && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5) {
      const c = downCase; downCase = null; downAt = null;
      caseClick(c); return;
    }
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5 && e.target === renderer.domElement) {
      setNDC(e); const tk = hitTarget(); if (tk) { placeInto(tk); downAt = null; return; }
      clearTargets(); const id = hitAny(); if (id === 'pwrsw') { pressPower('bench'); downAt = null; return; } if (id) select(id, false);
    }
    downAt = null; return;
  }
  const { p, started, snap } = drag; drag = null; controls.enabled = true;
  if (!started) { select(p.info, false); if (!p.slot) { selectedPart = p; showTargets(p); } else clearTargets(); return; }
  if (snap && !canInsert(p, snap)) insertPart(p, snap);
  else {
    if (snap) toast(canInsert(p, snap), 'warn');
    p.moving = true;
    movePart(p, p.tray.pos, p.tray.quat, 0.6, 0.5, () => { p.moving = false; refresh(); });
    if (p.type === 'cpu') socketTo(0);
  }
  refresh();
});
function quickToggle(e) { setNDC(e); const p = hitPart(); if (p && !p.moving) { toggle(p); setTimeout(() => select(p.info, false), 50); } }
let lastTouch = false;
renderer.domElement.addEventListener('pointerdown', e => { lastTouch = e.pointerType === 'touch'; });
renderer.domElement.addEventListener('dblclick', e => { if (!lastTouch) quickToggle(e); });

// ================================================================ Zustand & Systemcheck
function state() {
  const ram = ['A1', 'A2', 'B1', 'B2'].filter(n => S['dimm' + n].occupant);
  const ramDefect = !!faults.ramDefect && !!partById[faults.ramDefect].slot?.startsWith('dimm');
  return {
    ram, ramDefect, m: DATA.cpuModels[cpuModelKey], gpuSlot: partById.gpu.slot,
    boot: ['m2a', 'm2p'].filter(k => S[k].occupant && secured(partById[S[k].occupant])),
    atx: !!S.atx24.occupant, eps: !!S.eps8.occupant, cpu: !!S.socket.occupant, cooler: !!S.cooler.occupant,
    bat: !!S.bat.occupant, hs: !!S.m2hs?.occupant, cmosEmpty: faults.cmosEmpty, biosOld: faults.biosOld,
    psuBad: faults.psuBad, fpanel: faults.fpanelWrong || (caseMode && !caseObj.st.fp), short: faults.shortBolt || (caseMode && caseObj.st.inCase && caseObj.info().wrongStandoff), bent: faults.bentPins, fan: faults.fanUnplugged,
    bypass, ...bootInfo(), b: cmos, caseMode, case: { ...caseObj.st, ...caseObj.info() },
    looseM2: ['nvme1', 'nvme2'].filter(id => partById[id].slot && !secured(partById[id])).length, use: useCase, temp: cpuTemp(), memMT: memInfo(cmos).mt, memFail: memInfo(cmos).fail,
  };
}
const DISK = { nvme1: { name: 'Windows Boot Manager (NVMe-SSD 1 TB)', os: true }, nvme2: { name: 'NVMe-SSD 512 GB (leer)', os: false } };
function bootDevices() {
  const list = [];
  for (const id of ['nvme1', 'nvme2']) if (partById[id].slot && secured(partById[id])) list.push({ id, slot: partById[id].slot, ...DISK[id], ...(diskInfo[id] || {}) });
  if (usbStick && (!usbStick.legacy || cmos.csm)) list.push({ id: 'usb', slot: 'usb', os: true, ...usbStick });
  return list;
}
function bootInfo() {
  const devs = bootDevices(), ids = devs.map(d => d.id);
  const order = [...cmos.bootOrder.filter(i => ids.includes(i)), ...ids.filter(i => !cmos.bootOrder.includes(i))];
  const d = devs.find(x => x.id === (bootOnce && ids.includes(bootOnce) ? bootOnce : order[0]));
  return { bootPart: d?.id || null, bootSlot: d?.slot || null, bootNoOS: d ? !d.os : false, bootName: d?.name || null };
}
function cpuTemp() { return S.cooler.occupant ? (faults.fanUnplugged ? 58 : cmos.fanMode === 'silent' ? 41 : 36) : 99; }

function checks() {
  const s = state(); const out = [];
  out.push(['Hauptstrom (24-Pin)', s.atx ? 'ok' : 'err', s.atx ? 'angeschlossen' : 'fehlt – Board bekommt keinen Strom']);
  out.push(['CPU-Strom (8-Pin)', s.eps ? 'ok' : 'err', s.eps ? 'angeschlossen' : 'fehlt – CPU bekommt keine Spannung']);
  out.push(['Prozessor', s.cpu ? 'ok' : 'err', s.cpu ? `${s.m.family} ${s.m.name}` : 'fehlt']);
  out.push(['CPU-Kühler', s.cooler ? 'ok' : 'err', s.cooler ? 'montiert' : 'fehlt – Überhitzung!']);
  let ramT = 'kein Modul', ramS = 'err';
  if (s.ram.length) {
    const chans = new Set(s.ram.map(n => n[0]));
    ramS = 'ok'; ramT = `${s.ram.length} × 16 GB = ${s.ram.length * 16} GB, ${chans.size === 2 ? 'Dual-Channel' : 'Single-Channel'}`;
    if (chans.size === 1) ramS = 'warn';
    if (s.ram.length === 2 && !(s.ram.includes('A2') && s.ram.includes('B2'))) { ramS = 'warn'; ramT += ' – besser A2 + B2'; }
  }
  out.push(['Arbeitsspeicher', ramS, ramT]);
  let vS = 'ok', vT = '';
  if (s.gpuSlot) { vT = 'Grafikkarte in ' + S[s.gpuSlot].name; if (s.gpuSlot !== 'pcie16') { vS = 'warn'; vT += IS_B550 ? ' (nur x2!)' : ' (nur x1!)'; } }
  else if (s.cpu && s.m.igpu) vT = 'integrierte Grafik (' + s.m.igpu + ')';
  else { vS = 'err'; vT = s.cpu ? (IS_B550 ? 'keine – CPU ohne integrierte Grafik' : 'keine – F-CPU ohne Grafik') : 'keine Grafikausgabe'; }
  out.push(['Grafikausgabe', vS, vT]);
  let bS = s.boot.length ? 'ok' : 'err', bT = s.boot.length ? s.boot.map(k => S[k].name).join(' + ') : 'kein Startlaufwerk';
  if (s.boot.includes('m2a') && !s.hs && !IS_B550) { bS = 'warn'; bT += ' – ohne Kühler (Drosselung)'; }
  out.push(['Startlaufwerk', bS, bT]);
  out.push(['CMOS-Batterie', s.bat ? 'ok' : 'warn', s.bat ? 'eingesetzt' : 'fehlt – Uhrzeit und Einstellungen gehen verloren']);
  return out;
}
// ---------------- Datenraten: Geschwindigkeit der Busse hängt von den verbauten Teilen ab
const GB = v => v.toLocaleString('de-DE', { maximumFractionDigits: v < 10 ? 1 : 0 });
function busRates() {
  const set = (id, gb, text) => {
    const b = flow.buses[id]; if (!b) return;
    b.speed = gb > 0 ? Math.max(0.06, 0.1 * Math.pow(gb, 0.4)) : 0.015;   // sichtbar langsamer bei geringer Bandbreite
    b.bw = text; const sp = b.labelEl.querySelector('span'); if (sp) sp.textContent = text;
  };
  if (IS_B550) return busRatesB550(set);
  const mem = memInfo(cmos), ch = mem.mt * 8 / 1000;
  const mods = c => ['1', '2'].filter(n => S['dimm' + c + n]?.occupant).length;
  const dual = mods('A') && mods('B');
  for (const c of ['A', 'B']) {
    const n = mods(c);
    set('ddr' + c, n ? ch : 0, n ? `ca. ${GB(ch)} GB/s · DDR5-${mem.mt}${cmos.xmp ? ' (XMP)' : ' (ohne XMP)'}${dual ? ' · Dual-Channel' : ' · Single-Channel'}` : 'leer – kein Modul in Kanal ' + c);
  }
  const gpu = partById.gpu;
  if (gpu.slot === 'pcie16') set('pcie16', 32, 'ca. 32 GB/s · Karte kann PCIe 4.0 x16 (Slot könnte 5.0 = 64 GB/s)');
  else set('pcie16', 64, 'ca. 64 GB/s (PCIe 5.0 x16) · kein Gerät');
  const x1gpu = gpu.slot && gpu.slot.startsWith('pcie1');
  set('pcie1', 1, x1gpu ? 'ca. 1 GB/s · Grafikkarte im x1-Slot: stark ausgebremst!' : 'ca. 1 GB/s (PCIe 3.0 x1)');
  const nv = k => S[k]?.occupant;
  set('m2a', nv('m2a') ? 7 : 8, nv('m2a') ? 'ca. 7 GB/s lesen · SSD PCIe 4.0 x4 direkt an der CPU' : 'ca. 8 GB/s (PCIe 4.0 x4) · kein Gerät');
  set('m2p', nv('m2p') ? 7 : 8, nv('m2p') ? 'ca. 7 GB/s lesen · SSD über den Chipsatz (teilt sich DMI)' : 'ca. 8 GB/s (PCIe 4.0 x4) · kein Gerät');
  set('dmi', 8, nv('m2p') ? 'ca. 8 GB/s · geteilt: SSD 2, USB, LAN, SATA …' : 'ca. 8 GB/s (DMI 4.0 x4)');
  set('sata', 0.55, 'ca. 0,55 GB/s (SATA 6 Gb/s)');
  set('spi', 0.05, 'ca. 50 MB/s');
  set('usb', 1.2, '0,48–20 Gbit/s (bis ca. 2,4 GB/s)');
  set('lan', 0.125, '1 Gbit/s ≈ 0,125 GB/s');
}
function refresh() {
  busRates(); syncM2(); if (caseMode) caseObj.sync(); syncBenchSw();
  // Im Gehäuse kommen 24-Pin/8-Pin-Adern vom Netzteilkabel – die losen Adern am Stecker ausblenden
  for (const id of ['atx24', 'eps8']) { const p = partById[id], hide = caseMode && caseObj.st.psu && !!p.slot; p.obj.traverse(m => { if (m.userData.wire) m.visible = !hide; }); }
  renderCaseGuide(); fixHint();
  // Im Szenario zeigt der Systemcheck nur, was man sehen kann – versteckte Defekte nicht
  $('#check-list').innerHTML = checks().map(([n, st, t]) => `<li class="${st}"><span class="ico">${st === 'ok' ? '✓' : st === 'warn' ? '!' : '✕'}</span><div><b>${esc(n)}</b><small>${esc(t)}</small></div></li>`).join('');
  renderScenario();
}

// B550: Datenraten hängen zusätzlich von der CPU ab (G-CPU = PCIe 3.0)
function busRatesB550(set) {
  const m = DATA.cpuModels[cpuModelKey] || {}, g4 = m.pcie === '4.0' && !!S.socket.occupant;
  const ch = 3200 * 8 / 1000;
  const mods = c => ['1', '2'].filter(n => S['dimm' + c + n]?.occupant).length;
  const dual = mods('A') && mods('B');
  for (const c of ['A', 'B']) { const n = mods(c); set('ddr' + c, n ? ch : 0, n ? `ca. ${GB(ch)} GB/s · DDR4-3200${dual ? ' · Dual-Channel' : ' · Single-Channel'}` : 'leer – kein Modul in Kanal ' + c); }
  const gpu = partById.gpu, x16 = g4 ? 32 : 16;
  if (gpu.slot === 'pcie16') set('pcie16', x16, `ca. ${x16} GB/s · PCIe ${g4 ? '4.0' : '3.0'} x16${g4 ? '' : ' (G-CPU: nur PCIe 3.0)'}`);
  else set('pcie16', x16, `ca. ${x16} GB/s (PCIe ${g4 ? '4.0' : '3.0'} x16) · kein Gerät`);
  set('pcie1', gpu.slot === 'pcie1_4' ? 2 : 1, gpu.slot === 'pcie1_4' ? 'ca. 2 GB/s · Grafikkarte in PCIEX2: stark ausgebremst!' : 'ca. 1 GB/s (x1) bzw. 2 GB/s (PCIEX2)');
  const nv = k => S[k]?.occupant, ma = g4 ? 7 : 3.5;
  set('m2a', nv('m2a') ? ma : (g4 ? 8 : 4), nv('m2a') ? `ca. ${GB(ma)} GB/s lesen · PCIe ${g4 ? '4.0' : '3.0'} x4 direkt an der CPU${g4 ? '' : ' (G-CPU)'}` : `ca. ${g4 ? 8 : 4} GB/s (PCIe ${g4 ? '4.0' : '3.0'} x4) · kein Gerät`);
  set('m2p', nv('m2p') ? 3.5 : 4, nv('m2p') ? 'ca. 3,5 GB/s lesen · PCIe 3.0 x4 über den Chipsatz' : 'ca. 4 GB/s (PCIe 3.0 x4) · kein Gerät');
  set('dmi', 4, nv('m2p') ? 'ca. 4 GB/s · geteilt: SSD 2, USB, LAN, SATA …' : 'ca. 4 GB/s (PCIe 3.0 x4)');
  set('sata', 0.55, 'ca. 0,55 GB/s (SATA 6 Gb/s)');
  set('spi', 0.05, 'ca. 50 MB/s');
  set('usb', 1.2, '0,48–10 Gbit/s (bis ca. 1,2 GB/s)');
  set('lan', 0.125, '1 Gbit/s ≈ 0,125 GB/s');
}
// B550: Texte der Startsimulation an AMD/AM4 anpassen (keine Debug-LEDs, kein DMI, Takt und SPI an der CPU)
function adaptSteps(steps) {
  if (!IS_B550) return steps;
  const tx = (t) => t && t
    .replace(/(CPU|DRAM|VGA|BOOT)-LED bleibt an: /g, 'Keine Debug-LEDs auf diesem Board. ')
    .replace('Die 8+2+1 Phasen arbeiten abwechselnd', 'Die 10+3 Phasen arbeiten abwechselnd')
    .replace('Der Chipsatz erzeugt daraus den Basistakt BCLK = 100 MHz.', 'Daraus entsteht der Referenztakt von 100 MHz (bei AMD im SoC der CPU).')
    .replace('100 MHz × 46 = 4,6 GHz', '100 MHz × 44 = 4,4 GHz')
    .replace('über den Chipsatz und den DMI-Link', 'direkt über SPI an der CPU')
    .replace('Der Super-I/O-Chip liest', 'Der Super-I/O-Chip (iTE) liest')
    .replace('Grafik, SSDs, SATA', 'Grafik, SSDs (M2A_CPU, M2B_SB), SATA')
    .replace('Es wurde keine Grafikausgabe gefunden.', 'Es wurde keine Grafikausgabe gefunden – die CPU hat keine integrierte Grafik und es steckt keine Grafikkarte.')
    .replace('in einem x1-Steckplatz am Chipsatz – sie läuft nur mit ca. 1 GB/s statt 64 GB/s', 'in PCIEX2 am Chipsatz – sie läuft nur mit ca. 2 GB/s statt bis zu 32 GB/s');
  return steps.map(st => ({ ...st, desc: tx(st.desc), err: tx(st.err), warn: st.id === 'boot' && /Kühlkörper/.test(st.warn || '') ? null : tx(st.warn), note: tx(st.note), led: undefined, title: st.id === 'firmware' ? 'CPU holt die Firmware aus dem BIOS-Chip (SPI)' : st.title,
    buses: (st.buses || []).filter(b => !(st.id === 'firmware' && b === 'dmi')) }));
}
// ================================================================ Debug-LEDs
const LEDS = board.debugLeds;
function led(name, on, color = 0xff2a2a) {
  const m = LEDS[name]; m.emissive.set(on ? color : 0x000000); m.emissiveIntensity = on ? 3 : 0;
  $(`#dbg-${name}`)?.classList.toggle('on', on);
}
let blinkTimer = null;
function blink(name, color) { let on = true; clearInterval(blinkTimer); blinkTimer = setInterval(() => { on = !on; led(name, on, color); }, 350); }
function ledsOff() { clearInterval(blinkTimer); ['CPU', 'DRAM', 'VGA', 'BOOT'].forEach(n => led(n, false)); }

// ================================================================ Pieptöne (PC-Lautsprecher)
let actx = null;
let soundOn = true;
try { soundOn = localStorage.getItem('mb3d-sound') !== 'off'; } catch (e) { }
const beepWords = (p) => [...p].map(c => c === 'L' ? 'lang' : 'kurz').join(' · ');
function playBeep(pattern, repeat = 1) {
  if (!soundOn || !pattern) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    let t = actx.currentTime + 0.08;
    for (let r = 0; r < repeat; r++) {
      for (const c of pattern) {
        const d = c === 'L' ? 0.55 : 0.16;
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'square'; o.frequency.value = 1000;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.01);
        g.gain.setValueAtTime(0.06, t + d - 0.02); g.gain.linearRampToValueAtTime(0, t + d);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.02);
        t += d + 0.2;
      }
      t += 0.7;
    }
  } catch (e) { }
}

// ================================================================ Abspieler (Boot-Ablauf & Datenwege)
const player = { frames: [], i: -1, playing: false, t: 0, speed: 1, kind: null, stopped: false, onEnd: null };
const camFollow = () => $('#opt-follow').checked;
const stepMode = () => $('#opt-step').checked;
function playSeq(kind, frames, opts = {}) {
  setTimeout(placeBanner, 0);
  player.kind = kind; player.frames = frames; player.i = -1; player.t = 0; player.stopped = false;
  player.playing = !(kind === 'boot' && stepMode());
  player.onEnd = opts.onEnd; player.title = opts.title; player.note = opts.note;
  $('#seq-banner').classList.add('open'); $('#seq-banner').classList.remove('min'); $('#seq-banner').dataset.kind = kind;
  $('#seq-off').hidden = kind !== 'boot'; $('#seq-close').title = kind === 'boot' ? 'Fenster ausblenden – der PC bleibt an' : 'Datenweg beenden';
  renderStepList();
  gotoFrame(0);
}
function gotoFrame(i) {
  const f = player.frames[i]; if (!f) return;
  if (player.kind === 'boot' && wantSetup && f.id === 'boot') { enterSetup(); return; }
  player.i = i; player.t = 0;
  const route = player.kind === 'route';
  // Busse
  const errB = f.err ? (f.errBuses?.length ? f.errBuses : f.buses) : f.softErr ? f.errBuses : [];
  if (route) {
    const done = player.frames.slice(0, i).flatMap(x => x.buses);
    flow.set([...new Set([...done, ...f.buses])], { dir: f.dir, labels: f.buses });
    for (const id of done) if (!f.buses.includes(id)) { flow.buses[id].target = 0.25; }
  } else flow.set(f.buses, { error: errB, dir: f.dir, labels: ['devices', 'run'].includes(f.id) ? [] : f.buses });
  // LEDs
  if (player.kind === 'boot') {
    clearInterval(blinkTimer); ['CPU', 'DRAM', 'VGA', 'BOOT'].forEach(n => led(n, n === f.led));
    if (f.beep) playBeep(f.beep, f.err ? 2 : 1);
    if (f.err) { if (f.led) blink(f.led); player.stopped = true; player.playing = false; bootFailed(f); }
    if (f.id === 'run') bootSucceeded();
  }
  if (camFollow() && f.focus) {
    const bx = f.focus === 'board' ? null : boxOf(f.focus, true);
    if (!bx || bx.isEmpty()) { selBox.visible = false; flyTo(HOME.pos, HOME.target, 1.2); }
    else { showBox(f.focus, f.err ? '#ef4444' : '#38bdf8', false, true); focusOn(bx, 34); }
  }
  renderBanner(); renderStepList();
}
function renderBanner() {
  const f = player.frames[player.i]; if (!f) return;
  const n = player.frames.length;
  $('#seq-kind').textContent = player.kind === 'boot' ? 'START-ABLAUF' : 'DATENWEG · ' + (player.title || '');
  $('#seq-count').textContent = player.kind === 'boot' && f.id === 'run' ? 'fertig' : `Schritt ${player.i + 1} / ${n}`;
  $('#seq-title').textContent = f.title;
  $('#seq-desc').textContent = f.desc;
  const box = $('#seq-msg');
  const isLast = player.i === n - 1;
  if (f.err) { box.className = 'seq-msg err'; box.textContent = f.err; }
  else if (f.warn) { box.className = 'seq-msg warn'; box.textContent = f.warn; }
  else if (f.note) { box.className = 'seq-msg info'; box.textContent = f.note; }
  else if (player.kind === 'route' && isLast && player.note) { box.className = 'seq-msg info'; box.textContent = player.note; }
  else { box.className = 'seq-msg'; box.textContent = ''; }
  const bp = $('#seq-beep');
  if (player.kind === 'boot' && f.beep) { bp.hidden = false; bp.innerHTML = `<span>🔊 Piepton:</span> <b>${beepWords(f.beep)}</b>${f.err ? ' <small>(wiederholt sich)</small>' : ''}${soundOn ? '' : ' <small>(Ton ist aus)</small>'}`; bp.onclick = () => playBeep(f.beep); }
  else bp.hidden = true;
  const del = $('#seq-del'); const bi = player.frames.findIndex(x => x.id === 'boot');
  del.hidden = !(player.kind === 'boot' && !player.stopped && player.i < bi);
  del.classList.toggle('on', wantSetup); del.textContent = wantSetup ? '⌨ Entf gedrückt – BIOS-Setup wird geöffnet …' : (f.warn && f.id === 'thermal' ? '⌨ F1 / Entf: BIOS-Setup' : '⌨ Entf: BIOS-Setup öffnen');
  $('#seq-play').textContent = player.playing ? '⏸' : '▶';
  $('#seq-bar').style.width = ((player.i + 1) / n * 100) + '%';
  // Bus-Legende für aktuellen Schritt
  $('#seq-buses').innerHTML = f.buses.map(id => { const b = BUSES.find(x => x.id === id); return b ? `<span style="--c:${BUS_TYPES[b.type].color}"><i></i>${esc(b.name)} <em>${esc(flow.buses[id]?.bw || b.bw)}</em></span>` : ''; }).join('');
}
function renderStepList() {
  const ol = $('#boot-steps');
  if (player.kind !== 'boot') { ol.innerHTML = ''; return; }
  ol.innerHTML = player.frames.map((f, i) => {
    let st = i < player.i ? (f.warn ? 'warn' : 'ok') : i === player.i ? (f.err ? 'err' : f.warn ? 'warn act' : 'act') : '';
    return `<li class="${st}" data-i="${i}"><span>${i + 1}</span>${esc(f.title)}</li>`;
  }).join('');
  ol.querySelectorAll('li').forEach(li => li.onclick = () => { const i = +li.dataset.i; if (i <= player.i && !player.stopped) gotoFrame(i); });
}
function nextFrame() {
  if (player.stopped) return;
  if (player.i < player.frames.length - 1) gotoFrame(player.i + 1);
  else { player.playing = false; renderBanner(); player.onEnd && player.onEnd(); }
}
function prevFrame() { if (player.i > 0 && !player.stopped) gotoFrame(player.i - 1); }
function stopSeq() {
  selBox.visible = false;
  $('#seq-banner').classList.remove('open'); player.kind = null; player.playing = false; flow.off();
  if (allBuses) showAllBuses(true);
}
$('#seq-next').onclick = nextFrame;
$('#seq-del').onclick = () => requestSetup(false);
$('#seq-prev').onclick = prevFrame;
$('#seq-play').onclick = () => { if (player.stopped) return; player.playing = !player.playing; renderBanner(); };
$('#seq-speed').onchange = e => player.speed = +e.target.value;
$('#seq-close').onclick = () => { if (player.kind === 'boot') hideBootPanel(); else stopSeq(); };
$('#seq-off').onclick = () => { if (player.kind === 'boot') powerOff(); else stopSeq(); };
$('#status-box').onclick = () => { if (player.kind && !$('#seq-banner').classList.contains('open')) { $('#seq-banner').classList.add('open'); $('#seq-banner').classList.remove('min'); } };
// Start-Fenster nur ausblenden – der PC bleibt an. Über „⏻ PC ausschalten“ oder den Status wieder einblenden.
function hideBootPanel() { $('#seq-banner').classList.remove('open'); $('#seq-banner').classList.add('min'); toast('Fenster ausgeblendet – der PC bleibt an. Wieder einblenden: oben auf den Status klicken. Ausschalten: „⏻ PC ausschalten“.', 'info'); }

// ================================================================ Einschalten / Ausschalten
function powerOn(opts = {}) {
  if (powered) { powerOff(); return; }
  if (boardFlying) return;
  bypass = !!opts.bypass;
  act(bypass ? 'PC über Überbrücken der PW-Kontakte gestartet' : 'PC eingeschaltet');
  if (allBuses) showAllBuses(false);
  if (!cardboard?.on) deselect();   // im Cardboard bleibt die Info-Tafel offen
  powered = true; stats.boots++; if (scenario && !scenario.solved) scenarioEvent('boot');
  setStatus('START LÄUFT …', 'busy');
  $('#btn-power').textContent = '⏻ PC ausschalten';
  playSeq('boot', adaptSteps(bootSteps(state())));
  refresh();
}
function bootFailed(f) {
  act('Start abgebrochen: ' + f.title);
  setStatus('START FEHLGESCHLAGEN', 'err');
  stats.lastOk = false; refresh();
}
function bootSucceeded() {
  setTimeout(() => taskEvent('boot'), 0);
  const s = state();
  setStatus('SYSTEM AN · BCLK 100 MHz', 'on');
  const run = player.frames.find(x => x.id === 'run');
  stats.lastOk = true; stats.lastWarnCmos = !s.bat || s.cmosEmpty; stats.lastWarnFan = s.fan && cmos.fanWarn; stats.lastBypass = bypass; stats.lastWarnOs = !!run?.warn;
  act('Start erfolgreich' + (s.bootName ? ' von ' + s.bootName : '') + (stats.lastWarnCmos ? ' (CMOS-Warnung)' : '') + (stats.lastWarnFan ? ' (CPU Fan Error)' : '') + (run?.warn ? ' (Meldung: ' + run.warn.slice(0, 60) + '…)' : ''));
  refresh();
  checkScenario(true);
}
function powerOff() {
  ledsOff(); powered = false; stopSeq(); wantSetup = false; bootOnce = null; if (bios.isOpen()) bios.close();
  setStatus('SYSTEM AUS', ''); $('#btn-power').textContent = '⏻ PC einschalten';
  refresh();
}
function setStatus(t, cls) { $('#system-status-text').textContent = t; $('#power-led').className = 'status-led ' + cls; }
$('#btn-power').onclick = powerOn;
$('#opt-sound').checked = soundOn;
$('#opt-sound').onchange = (e) => { soundOn = e.target.checked; try { localStorage.setItem('mb3d-sound', soundOn ? 'on' : 'off'); } catch (er) { } if (soundOn) playBeep('K'); };

// ================================================================ BIOS-Setup
let osReturn = null;   // Installations-Auftrag, der nach dem BIOS wieder geöffnet wird
const bios = createBios({
  onEvent: (t) => act('BIOS: ' + t),
  onClose: ({ saved, changes, override }) => {
    if (saved) setTimeout(() => taskEvent('bios-save'), 0);
    if (saved) {
      cmos = saved; if (cmos.dateOk === undefined) cmos.dateOk = true; hwChanged();
      act(changes.length ? 'BIOS gespeichert: ' + changes.map(([n, a, b]) => `${n} ${a} → ${b}`).join(', ') : 'BIOS ohne Änderungen gespeichert');
      toast(changes.length ? `Gespeichert (${changes.length} Änderung${changes.length > 1 ? 'en' : ''}). Neustart …` : 'Setup beendet. Neustart …', 'info');
    } else { act('BIOS-Setup ohne Speichern verlassen'); toast('Änderungen verworfen. Neustart …', 'info'); }
    powerOff(); bootOnce = override;
    if (osReturn) { const id = osReturn; osReturn = null; setTimeout(() => { toast('Neustart vom USB-Stick – das Setup startet wieder.', 'info'); osInstall.openOrder(id); }, 700); return; }
    setTimeout(() => powerOn(), 700);
  },
});
function requestSetup(restart) {
  if (IS_B550) return toast('Die BIOS-Simulation gibt es nur für das B760. Beim B550: Entf drückt man genauso, das Menü heißt aber z. B. „SVM Mode“ statt „Intel Virtualization Technology“ und „AMD CPU fTPM“ statt „Intel PTT“ (Handbuch S. 24 und 30).', 'warn');
  { const lk = locked('feat', 'bios'); if (lk) return toast(lk.msg, 'warn'); }
  if (player.kind === 'boot' && !player.stopped && powered) {
    const bi = player.frames.findIndex(x => x.id === 'boot');
    if (player.i >= bi) { if (!restart) return toast('Zu spät – das Betriebssystem startet schon. Neu starten und früher Entf drücken.', 'warn'); }
    else { wantSetup = true; player.playing = true; renderBanner(); return; }
  }
  if (powered && player.stopped && !restart) return toast('Der Start ist abgebrochen – ins BIOS-Setup kommt man so nicht. Erst den Fehler beheben (oder Clear CMOS).', 'warn');
  if (powered) powerOff();
  powerOn(); wantSetup = true; player.playing = true; renderBanner(); toast('Neustart – Entf wird gedrückt …', 'info');
}
function enterSetup() {
  document.activeElement?.blur?.();   // Fokus nicht im Hintergrund lassen (z. B. Tempo-Auswahl)
  taskEvent('bios-open');
  wantSetup = false; player.playing = false;
  stats.biosSeen = true; act('BIOS-Setup geöffnet'); refresh();
  const s = state();
  const m = DATA.cpuModels[cpuModelKey];
  bios.open({
    biosOld: faults.biosOld, cpu: s.cpu ? `Intel(R) Core(TM) ${m.name}` : null, cpuMHz: s.cpu ? Math.round(parseFloat(String(m.pBase).replace(',', '.')) * 1000) : 0,
    ramGB: s.ram.length * 16 - (s.bent ? s.ram.filter(n => n[0] === 'B').length * 16 : 0), temp: cpuTemp(), fanOk: S.cooler.occupant && !faults.fanUnplugged,
    today: new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }), time: new Date().toLocaleTimeString('en-GB'),
    devs: bootDevices(),
  }, { ...cmos, dateOk: cmos.dateOk && !faults.cmosEmpty && s.bat });
}

// Q-Flash Plus
function qflash() {
  if (powered) return toast('Q-Flash Plus funktioniert nur bei ausgeschaltetem PC.', 'warn');
  if (!S.atx24.occupant) return toast('Nichts passiert: Q-Flash Plus braucht 5 V Standby – der 24-Pin-Stecker muss angeschlossen sein.', 'warn');
  if (!faults.biosOld) { toast('Das BIOS ist bereits aktuell (F9).', 'info'); }
  flow.set(['5vsb', 'usb', 'spi'], { dir: { usb: -1, spi: -1 } });
  let on = false; const iv = setInterval(() => { on = !on; led('QFLED', on, 0x22ff55); }, 250);
  toast('Q-Flash Plus läuft: BIOS-Datei wird vom USB-Stick in den BIOS-Chip geschrieben …', 'info');
  setTimeout(() => {
    clearInterval(iv); led('QFLED', false); flow.off(); if (allBuses) showAllBuses(true);
    faults.biosOld = false; hwChanged(); toast('BIOS-Update fertig: Version F9. Jetzt neu starten.', 'info');
    if (selected === 'bios' || selected === 'qflash') select(selected, false);
    refresh();
  }, 5500);
}

// ================================================================ Datenfluss-Reiter
let allBuses = false;
function showAllBuses(v) {
  if (v) taskEvent('flow');
  allBuses = v; $('#btn-allbus').classList.toggle('active', v); document.querySelector('[data-toggle="flow"]')?.classList.toggle('active', v);
  if (v) flow.set(BUSES.map(b => b.id), { labels: [] }); else flow.off();
  renderLegend();
}
let soloBus = null;
function renderLegend() {
  const groups = {};
  BUSES.forEach(b => (groups[b.type] ||= []).push(b));
  $('#bus-legend').innerHTML = Object.entries(groups).map(([t, list]) => `
    <div class="lg-group"><h4 style="--c:${BUS_TYPES[t].color}"><i></i>${esc(BUS_TYPES[t].name)}</h4>
    ${list.map(b => `<button class="lg-item ${soloBus === b.id ? 'active' : ''}" data-bus="${b.id}"><b>${esc(b.name)}</b><span>${esc(b.bw)}</span></button>`).join('')}</div>`).join('');
  $('#bus-legend').querySelectorAll('.lg-item').forEach(el => el.onclick = () => {
    if (player.kind === 'boot') return toast('Erst die Start-Simulation beenden.', 'warn');
    stopSeq();
    soloBus = soloBus === el.dataset.bus ? null : el.dataset.bus;
    if (soloBus) { allBuses = false; $('#btn-allbus').classList.remove('active'); flow.set([soloBus]); }
    else flow.off();
    renderLegend();
  });
}
$('#btn-allbus').onclick = () => { if (player.kind === 'boot') return toast('Erst die Start-Simulation beenden.', 'warn'); soloBus = null; stopSeq(); showAllBuses(!allBuses); };
$('#route-list').innerHTML = ROUTES.map(r => `<button class="route-btn" data-r="${r.id}"><span>${r.icon}</span>${esc(r.title)}</button>`).join('');
$('#route-list').querySelectorAll('.route-btn').forEach(b => b.onclick = () => {
  if (player.kind === 'boot') return toast('Erst die Start-Simulation beenden.', 'warn');
  const r = ROUTES.find(x => x.id === b.dataset.r);
  soloBus = null; allBuses = false; $('#btn-allbus').classList.remove('active'); renderLegend();
  playSeq('route', r.segs.map(sg => ({ ...sg, dur: 4.5 })), { title: r.title, note: r.note });
  taskEvent('route', { id: r.id });
});
renderLegend();

// ================================================================ Bereichs-Tabs oben (Paket C)
const AREAS = [
  ['case', '🖥', 'Gehäuse', 'Mainboard ins Gehäuse einbauen, Luftstrom', 'btn-case'],
  ['psu', '🔌', 'Netzteil', 'Netzteil-Werkbank: messen, testen, Effizienz', 'btn-psu'],
  ['os', '💿', 'Installation', 'Windows 11 / Ubuntu Server installieren', 'btn-os'],
  ['konfig', '🛒', 'Konfigurator', 'PC für einen Kundenauftrag zusammenstellen', 'btn-konfig'],
  ['lex', '📖', 'Lexikon', 'Erklärseiten zu allen Bauteilen', 'btn-lexikon'],
  ['quiz', '🧠', 'Quiz', 'Wissensquiz', 'btn-quiz'],
];
const areaNav = document.createElement('nav'); areaNav.id = 'areas'; areaNav.className = 'glass';
areaNav.innerHTML = `<button id="area-power" class="area-power" title="PC ein- oder ausschalten (Taste P)"><span class="ic no-tl">⏻</span><span class="lb">Einschalten</span></button><span class="area-sep"></span>` + AREAS.map(([id, ic, name, tip]) => `<button data-area="${id}" title="${tip}"><span class="ic no-tl">${ic}</span><span class="lb">${name}</span></button>`).join('');
document.body.appendChild(areaNav);
for (const a of AREAS) if (a[4]) $('#' + a[4]).classList.add('area-moved');   // alte Knöpfe in der Leiste ausblenden (Funktion bleibt)
function closeOverlays(except) {
  if (except !== 'lex' && !$('#detail').hidden) closeDetail();
  if (except !== 'quiz') $('#quiz').hidden = true;
  if (except !== 'psu' && !$('#psubench').hidden) psuBench.close();
  if (except !== 'konfig' && !$('#konfig').hidden) konfig.close();
  if (except !== 'os' && osInstall.open_) osInstall.close();
}
let areaPick = 'board';
function currentArea() {
  if (bios.isOpen()) return 'system';
  if (osInstall.open_) return 'os';
  if (!$('#konfig').hidden) return 'konfig';
  if (!$('#psubench').hidden) return 'psu';
  if (!$('#detail').hidden) return 'lex';
  if (!$('#quiz').hidden) return 'quiz';
  if (caseMode) return 'case';
  if (player.kind === 'boot' || areaPick === 'system') return 'system';
  return 'board';
}
function renderAreas() {
  const cur = currentArea();
  const pw = $('#area-power'); if (pw) { pw.classList.toggle('on', powered); pw.querySelector('.lb').textContent = powered ? 'Ausschalten' : 'Einschalten'; }
  areaNav.querySelectorAll('[data-area]').forEach(b => {
    const a = AREAS.find(x => x[0] === b.dataset.area), orig = a[4] && $('#' + a[4]);
    b.classList.toggle('on', b.dataset.area === cur);
    b.classList.toggle('locked', !!orig?.classList.contains('locked')); if (orig?.dataset.lock) b.dataset.lock = orig.dataset.lock; else delete b.dataset.lock;
    b.classList.toggle('dim', IS_B550 && ['case', 'os', 'konfig'].includes(b.dataset.area));
  });
}
areaNav.addEventListener('click', (e) => {
  if (e.target.closest('#area-power')) { $('#btn-power').click(); setTimeout(renderAreas, 50); return; }
  const b = e.target.closest('[data-area]'); if (!b) return;
  const id = b.dataset.area, a = AREAS.find(x => x[0] === id);
  if (b.classList.contains('locked')) return;   // Schloss-Hinweis kommt über den Klick-Abfang
  // nochmal auf den aktiven Bereich = zurück zum Mainboard (z. B. Gehäuse-Modus verlassen)
  if (id === currentArea()) { closeOverlays(); if (id === 'case') setCaseMode(false); areaPick = 'board'; setTimeout(renderAreas, 50); return; }
  closeOverlays(id); areaPick = id;
  if (id === 'board') { if (caseMode) setCaseMode(false); flyTo(HOME.pos, HOME.target, 0.8); }
  else if (id === 'system') { if (caseMode && !caseObj.st.inCase) setCaseMode(false); $('#side').classList.add('open'); document.querySelector('[data-toggle="side"]')?.classList.add('active'); setTab('sys'); if (!powered) toast('Mit „⏻ PC einschalten“ startest du den PC. Entf beim Start öffnet das BIOS-Setup.', 'info'); }
  else if (id === 'case') { if (!caseMode) $('#btn-case').click(); }
  else $('#' + a[4]).click();
  setTimeout(renderAreas, 50);
});
// Leiste zwischen Kopfbereich und rechter Werkzeugleiste einpassen
function placeAreas() {
  const top = document.querySelector('header.top'), ctr = document.querySelector('.controls');
  if (!top) return;
  const phoneP = document.body.classList.contains('ui-phone') && document.body.classList.contains('ui-portrait');
  const t = top.getBoundingClientRect(), R = phoneP ? innerWidth - 6 : (ctr?.getBoundingClientRect().left || innerWidth) - 10;
  const L = t.right + 10, need = Math.min(areaNav.scrollWidth, 900);
  document.body.classList.toggle('areas-below', R - L < Math.min(need, 520));
  if (R - L >= Math.min(need, 520)) { areaNav.style.left = L + 'px'; areaNav.style.right = (innerWidth - R) + 'px'; areaNav.style.top = '10px'; }
  else { areaNav.style.left = '10px'; areaNav.style.right = (innerWidth - R) + 'px'; areaNav.style.top = (t.bottom + 8) + 'px'; }
  document.documentElement.style.setProperty('--areas-h', document.body.classList.contains('areas-below') ? (areaNav.offsetHeight + 8) + 'px' : '0px');
  // Handy hochkant: rechte Leiste erst unter Kopf und Tabs beginnen lassen, damit nichts verdeckt wird
  if (ctr) {
    const below = document.body.classList.contains('areas-below') && document.body.classList.contains('ui-phone');
    ctr.style.top = below ? Math.round(areaNav.getBoundingClientRect().bottom + 6) + 'px' : '';
  }
  window.__fitSide?.(); updateViewShift();
  areaNav.classList.remove('tight'); if (areaNav.scrollWidth > areaNav.clientWidth + 2) areaNav.classList.add('tight');
}
addEventListener('resize', placeAreas); setTimeout(placeAreas, 300); setInterval(() => { renderAreas(); }, 500);
new ResizeObserver(placeAreas).observe(document.querySelector('header.top') || document.body);

// ================================================================ Sprung-Ziele (Knöpfe „→“ in Aufträgen)
function goTo(kind, arg) {
  const lk = (k, id) => { const l = locked(k, id); if (l) { toast(l.msg, 'warn'); return true; } return false; };
  if (document.body.classList.contains('ui-narrow') || document.body.classList.contains('ui-phone')) $('#side').classList.remove('open');
  switch (kind) {
    case 'page': return openDetail(arg);
    case 'select': return arg && select(arg);
    case 'quiz': return openQuizTopic(arg);
    case 'scen': { const d = SCENARIOS.find(x => x.id === arg); return d ? startScenario(d) : null; }
    case 'route': { const b = document.querySelector(`.route-btn[data-r="${arg}"]`); if (b) b.click(); return; }
    case 'bench': if (lk('feat', 'psu')) return; return psuBench.open(arg || 'meter');
    case 'boot': if (powered) return toast('Der PC läuft schon.', 'info'); return powerOn();
    case 'flow': if (!allBuses) document.querySelector('[data-toggle="flow"]')?.click(); return;
    case 'bios': return requestSetup(true);
    case 'case': if (!caseMode) $('#btn-case').click(); return;
    case 'os': return $('#btn-os').click();
    case 'konfig': return $('#btn-konfig').click();
  }
}

// Sprung-Knopf für eine Szenario-Aufgabe (nur wo es eindeutig ist)
function scenGo(t) {
  if (/BIOS|UEFI|XMP|Secure Boot|Boot-Reihenfolge|Bootreihenfolge/i.test(t)) return ['bios', '⚙ BIOS →'];
  if (/Gehäuse|Luftstrom|Lüfter/i.test(t) && !caseMode) return ['case', '🖥 →'];
  if (/starten|einschalten|bootet|hochfahren/i.test(t) && !powered) return ['boot', '⏻ →'];
  if (/Netzteil.*(mess|prüf)/i.test(t)) return ['bench', '🔌 →'];
  return null;
}
// ================================================================ Lernszenarien
let scenario = null; // { def, shown hints }
function startScenario(def, mystery = false, comp = null) {
  if (IS_B550) { toast(B760_ONLY, 'warn'); return; }
  if (!comp && activeComp()?.kind === 'exam') { toast('Während der Prüfung kannst du keine anderen Szenarien starten.', 'warn'); return; }
  if (!comp && activeComp() && scenario?.comp && !scenario.solved) { toast('Gerade läuft ein Wettkampf – erst den Fehler finden!', 'warn'); return; }
  powerOff();
  if (def.mystery) { const pick = def.mystery[Math.floor(Math.random() * def.mystery.length)]; return startScenario(SCENARIOS.find(s => s.id === pick), true, comp); }
  Object.assign(faults, FAULTS0, def.faults || {});
  cmos = { ...structuredClone(CMOS_DEFAULTS), ...structuredClone(def.bios || {}) };
  if (def.caseMode || caseMode) setCaseMode(!!def.caseMode, def.caseCfg);
  usbStick = def.usb || null; useCase = def.use || null; diskInfo = def.disks || {};
  faults.ramDefect = def.faults?.ramDefect === 'random' ? (Math.random() < 0.5 ? 'ram1' : 'ram2') : null;
  stats = { ...STATS0 };
  setBadBolt(faults.shortBolt);
  scenario = { def, mystery, hints: 0, solved: false, showSolution: false, result: null, tracked: false, comp };
  (def.local ? Promise.resolve(null) : scenarioStart(mystery ? 'mystery' : def.id, mystery ? def.id : null, comp?.id)).then(a => { if (scenario && scenario.def === def) { scenario.tracked = !!a; renderScenario(); } });
  setCPU(def.cpu || DEF_CPU);
  applyLayout(def.layout);
  deselect(); if (def.caseMode) flyTo(new THREE.Vector3(-22, 64, 58), new THREE.Vector3(-18, 0, 6), 1.2); else flyTo(HOME.pos, HOME.target, 1);
  setTab('scen');
  refresh();
}
function endScenario() {
  if (scenario?.comp && activeComp() && (!scenario.solved || scenario.comp.kind === 'exam')) { toast(scenario.comp.kind === 'exam' ? 'Während der Prüfung kannst du nicht aussteigen.' : 'Während des Wettkampfs kannst du nicht aussteigen.', 'warn'); return; }
  scenario = null; Object.assign(faults, FAULTS0); setBadBolt(false);
  cmos = structuredClone(CMOS_DEFAULTS); usbStick = null; useCase = null; diskInfo = {};
  if (caseMode) setCaseMode(false);
  powerOff(); refresh();
}
// Letzte Aufgabe „PC startet …“ gilt erst, wenn der Fehler behoben UND danach neu gestartet wurde
function scenTasks(d) {
  const raw = scenario.mystery ? [['Fehler finden und beheben', (st, ok) => d.goal(st, true, stats)], ['PC startet ohne Fehler', (st, ok) => ok]] : d.tasks;
  return raw.map(([t, fn], i) => i === raw.length - 1 && /=>\s*ok\s*$/.test(String(fn)) ? [t, (st, ok) => d.goal(st, ok, stats)] : [t, fn]);
}
// Nach jeder Änderung an der Hardware oder im BIOS zählt der letzte Start nicht mehr
function hwChanged() { stats.lastOk = false; }
function fixHint() {
  if (!scenario || scenario.solved || powered || stats.lastOk) return;
  const ts = scenTasks(scenario.def), s = state();
  const ready = ts.slice(0, -1).every(([, fn]) => fn(s, true, stats)) && scenario.def.goal(s, true, stats);
  if (ready && !scenario.fixHinted) { scenario.fixHinted = true; toast('Sieht gut aus – jetzt den PC starten, um die Reparatur zu prüfen.', 'info'); }
  if (!ready) scenario.fixHinted = false;
}
function checkScenario(afterBoot) {
  if (!scenario || scenario.solved) return;
  const s = state();
  if (scenario.def.goal(s, stats.lastOk, stats)) {
    scenario.solved = true; scenario.showSolution = true; scenario.solvedAt = Date.now();
    renderScenario(); setTab('scen');
    toast('Auftrag erfüllt! 🎉', 'info');
    const sc = scenario;
    taskEvent('scen', { id: sc.def.id });
    scenarioSolved().then(r => {
      sc.result = r; sc.attemptId = currentAttempt()?.id; if (scenario === sc) renderScenario();
      if (r && sc.comp?.kind === 'exam') openReport({ attemptId: sc.attemptId, mandatory: true, title: sc.mystery ? 'Überraschungsfehler' : sc.def.title }).then(() => { sc.reported = true; renderScenario(); });
    });
  } else if (afterBoot) {
    toast('Der PC startet – aber der Auftrag ist noch nicht ganz erledigt. Schau in die Aufgabenliste.', 'info');
  }
}
function renderScenario() {
  const list = $('#scen-list'), act = $('#scen-active');
  if (!scenario) {
    act.hidden = true; list.hidden = false;
    return;
  }
  list.hidden = true; act.hidden = false;
  const d = scenario.def, s = state();
  const title = scenario.mystery ? 'Überraschungsfehler' : d.title;
  const tasks = scenTasks(d);
  const stars = 'Stufe ' + '●'.repeat(d.level) + '○'.repeat(3 - d.level);
  act.innerHTML = `
    <div class="scen-head"><span class="lvl">${scenario.mystery ? 'Stufe ●●●' : stars}</span><h3>${esc(title)}</h3></div>
    ${scenario.comp && scenario.comp.kind !== 'exam' ? `<div class="scen-comp">🏁 Wettkampf: <b>${esc(scenario.comp.title)}</b></div>` : ''}
    <div class="scen-track">${d.local ? '<span class="off">Übungsaufbau – ohne Wertung</span>' : scenario.tracked ? `<span class="live">● wird gewertet</span> <span id="sc-timer">${scenario.result ? fmtTime(scenario.result.duration) : ''}</span>` : isOnline() ? '<span class="off">nicht angemeldet – wird nicht gewertet</span>' : '<span class="off">Gastmodus – ohne Wertung</span>'}</div>
    <p class="story">${esc(scenario.mystery ? SCENARIOS.find(x => x.id === 'mystery').story : d.story)}</p>
    <h4>Aufgaben</h4>
    <ul class="tasks">${tasks.map(([t, fn]) => { const ok = fn(s, stats.lastOk, stats), g = ok ? null : scenGo(t); return `<li class="${ok ? 'done' : ''}"><span></span><div style="flex:1">${esc(t)}</div>${g ? `<button class="tk-go" data-go="${g[0]}" title="Direkt dorthin">${g[1]}</button>` : ''}</li>`; }).join('')}</ul>
    <div class="hints">${d.hints.slice(0, scenario.hints).map((h, i) => `<p><b>Hinweis ${i + 1}:</b> ${esc(h)}</p>`).join('')}</div>
    ${scenario.comp?.kind === 'exam' ? `<div class="scen-comp">📝 Prüfung: <b>${esc(scenario.comp.title)}</b> · Aufgabe ${(scenario.comp.examTask?.idx ?? 0) + 1} von ${scenario.comp.tasks}</div>` : ''}
    ${scenario.solved ? `<div class="solved"><b>Auftrag erfüllt!</b><small>Starts: ${stats.boots} · Hinweise genutzt: ${scenario.hints}</small>${scenario.tracked ? (scenario.result ? resultHTML(scenario.result) : '<div class="res-note">Ergebnis wird gespeichert …</div>') : resultHTML(null)}</div>` : ''}
    ${scenario.showSolution ? `<div class="solution"><b>${scenario.mystery ? 'Es war: ' + esc(d.title) : 'Lösung'}</b><p>${esc(d.solution)}</p></div>` : ''}
    <div class="scen-btns">
      ${!scenario.comp || scenario.comp.hints ? `<button id="sc-hint" ${scenario.hints >= d.hints.length ? 'disabled' : ''}>💡 Hinweis (${d.hints.length - scenario.hints})</button>` : '<button disabled>💡 Hinweise aus</button>'}
      ${(!scenario.comp && true) || (scenario.solved && scenario.comp?.kind !== 'exam') ? `<button id="sc-solution">${scenario.showSolution ? 'Lösung ausblenden' : 'Lösung zeigen'}</button>` : ''}
      ${scenario.comp?.kind === 'exam' && !scenario.solved && !scenario.skipped ? '<button id="sc-skip">⏭ Aufgabe überspringen</button>' : ''}
      ${scenario.solved && scenario.tracked && scenario.result && !scenario.comp ? `<button id="sc-report">📝 ${scenario.reported ? 'Bericht bearbeiten' : 'Reparaturbericht schreiben'}</button>` : ''}
      ${!scenario.comp ? '<button id="sc-restart">↺ Neu starten</button>' : ''}
      <button id="sc-end">✕ ${scenario.comp ? 'Schließen' : 'Beenden'}</button>
    </div>`;
  $('#sc-hint') && ($('#sc-hint').onclick = () => { scenario.hints++; scenarioEvent('hint'); renderScenario(); });
  $('#scen-active')?.querySelectorAll('[data-go]').forEach(b => b.onclick = () => goTo(b.dataset.go));
  $('#sc-solution') && ($('#sc-solution').onclick = () => {
    if (!scenario.showSolution && !scenario.solved && scenario.tracked && !confirm('Wenn du dir die Lösung ansiehst, gibt es für diesen Versuch keine Sterne. Trotzdem anzeigen?')) return;
    if (!scenario.showSolution && !scenario.solved) scenarioEvent('solution');
    scenario.showSolution = !scenario.showSolution; renderScenario();
  });
  $('#sc-skip') && ($('#sc-skip').onclick = async () => {
    if (!confirm('Diese Aufgabe wirklich überspringen? Sie zählt dann als nicht gelöst.')) return;
    const sc = scenario; await examSkip(); sc.skipped = true; powerOff(); renderScenario();
    openReport({ attemptId: currentAttempt()?.id, mandatory: true, skipped: true, title: sc.mystery ? 'Überraschungsfehler' : sc.def.title });
  });
  $('#sc-report') && ($('#sc-report').onclick = () => openReport({ attemptId: scenario.attemptId, mandatory: false, title: scenario.mystery ? 'Überraschungsfehler' : scenario.def.title }).then(ok => { if (ok) { scenario.reported = true; renderScenario(); } }));
  $('#sc-restart') && ($('#sc-restart').onclick = () => startScenario(scenario.mystery ? SCENARIOS.find(x => x.id === 'mystery') : d));
  if (d.local) $('#sc-solution')?.remove();
  $('#sc-end').onclick = endScenario;
}
function renderScenList() {
  if (IS_B550) { $('#scen-list').innerHTML = '<p class="mini-note">Die Fehler-Szenarien gibt es nur für das B760 DS3H GEN5. Mit „🔁 Board“ in der Leiste wechselst du zurück. Beim B550 kannst du frei bauen, starten und den Datenfluss vergleichen.</p>'; return; }
  $('#scen-list').innerHTML = SCENARIOS.map(d => {
    const best = bestFor(d.id);
    const lk = locked('scen', d.id);
    return `<button class="scen-card ${lk ? 'locked' : ''}" data-s="${d.id}" ${lk ? `data-lock="${esc(lk.msg)}"` : ''}>
    <span class="lvl">Stufe ${'●'.repeat(d.level || 3)}${'○'.repeat(3 - (d.level || 3))}</span>
    ${best ? `<span class="my-best" title="Dein bestes Ergebnis">${'★'.repeat(best.stars)}${'☆'.repeat(3 - best.stars)}${best.best ? ' · ' + fmtTime(best.best) : ''}</span>` : ''}
    <b>${esc(d.title)}</b><small>${esc(d.story.slice(0, 92))}…</small>
  </button>`; }).join('');
  $('#scen-list').querySelectorAll('.scen-card').forEach(b => b.onclick = () => startScenario(SCENARIOS.find(x => x.id === b.dataset.s)));
}
renderScenList();
document.addEventListener('mb3d-user', () => { renderScenList(); if (scenario) renderScenario(); });
setInterval(() => { const t = $('#sc-timer'); const st = attemptStarted(); if (t && st && scenario && !scenario.solved) t.textContent = fmtTime(Date.now() - st); }, 1000);


// ================================================================ Lexikon / Detailseiten
let detailMode = 'simple';
try { detailMode = localStorage.getItem('mb3d-mode') || 'simple'; } catch (e) { }
let detailFrom = null;
const fmt = (n, d = 1) => n.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
$('#d-nav').innerHTML = `<h4>Themen</h4>` + PAGES.map(p => `<button data-p="${p.id}" style="--c:${DATA.categories[p.cat]?.color || '#38bdf8'}"><i></i>${esc(p.title)}</button>`).join('');
$('#d-nav').querySelectorAll('button').forEach(b => b.onclick = () => openDetail(b.dataset.p));
function openDetail(pid, fromId) {
  { const lk = locked('topic', PAGE_OF?.[pid] || pid); if (lk) return toast(lk.msg, 'warn'); }
  taskEvent('page', { page: pid });
  const pg = PAGES.find(p => p.id === pid) || PAGES[0];
  if (fromId !== undefined) detailFrom = fromId;
  const col = DATA.categories[pg.cat]?.color || '#38bdf8';
  const el = $('#detail'); el.hidden = false; el.style.setProperty('--accent', col);
  document.querySelectorAll('#d-nav button').forEach(b => b.classList.toggle('active', b.dataset.p === pg.id));
  const art = $('#d-article');
  art.innerHTML = `
    <div class="d-cat">${esc(DATA.categories[pg.cat]?.name || '')}</div>
    <h1>${esc(pg.title)}</h1>
    <p class="d-lead">${pg.lead}</p>
    ${IS_B550 && pg.id !== 'compare' ? `<div class="note warn d-b550">Du arbeitest gerade mit dem <b>B550 GAMING X V2</b>. Die Texte auf dieser Seite beschreiben das B760 – die Unterschiede stehen auf der Seite <a href="#" data-goto="compare">„Vergleich: B760 und B550“</a>. Die Handbuch-Links führen ins B550-Handbuch.</div>` : ''}
    ${(IS_B550 ? PAGE_MANUAL_B550[pg.id] : pg.manual)?.length ? `<div class="d-manual"><b>📖 Im Handbuch${IS_B550 ? ' (B550)' : ''}:</b> ${(IS_B550 ? PAGE_MANUAL_B550[pg.id] : pg.manual).map(([n, t]) => `<a href="${manualLink(n)}" target="_blank" rel="noopener">S. ${n} – ${esc(t)}</a>`).join('')}</div>` : ''}
    <div class="d-toc">${pg.sections.map((s, i) => `<a href="#" data-s="${i}" class="${s.expert ? 'expert' : ''}">${esc(s.h)}</a>`).join('')}<a href="#" data-s="quiz">Kontrollfragen</a></div>
    ${pg.sections.map((s, i) => `<section id="d-s${i}" class="${s.expert ? 'expert' : ''}"><h2>${esc(s.h)}${s.expert ? ' <span class="xp">Experte</span>' : ''}</h2>${s.html}</section>`).join('')}
    <section id="d-squiz" class="quiz"><h2>Kontrollfragen</h2>${pg.quiz.map((q, i) => `<details><summary><b>${i + 1}.</b> ${esc(q[0])}</summary><p>${esc(q[1])}</p></details>`).join('')}</section>
    <div class="d-foot">
      <button class="d-btn" id="d-show3d">🔍 Im 3D-Modell zeigen</button>
      ${PAGES.indexOf(pg) < PAGES.length - 1 ? `<button class="d-btn" id="d-next">Nächstes Thema: ${esc(PAGES[PAGES.indexOf(pg) + 1].title)} →</button>` : ''}
    </div>`;
  art.scrollTop = 0;
  art.querySelectorAll('.d-toc a').forEach(a => a.onclick = (e) => { e.preventDefault(); art.querySelector('#d-s' + a.dataset.s)?.scrollIntoView({ behavior: 'smooth' }); });
  $('#d-show3d').hidden = !pg.items.length;
  $('#d-show3d').onclick = () => { closeDetail(); const id = detailFrom && PAGE_OF[detailFrom] === pg.id ? detailFrom : pg.items[0]; if (id === 'case' || id === 'psu' || id === 'ioshield' || id === 'slotcover' || id === 'badbolt') { if (!caseMode) $('#btn-case').click(); } else select(id); };
  art.querySelectorAll('[data-goto]').forEach(a => a.onclick = (e) => { e.preventDefault(); openDetail(a.dataset.goto); });
  art.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
    const [what, tab] = b.dataset.open.split(':');
    if (what === 'board') { if (tab !== BOARD_ID) switchBoard(tab); else closeDetail(); return; }
    closeDetail();
    if (what === 'bench') { if (locked('feat', 'psu')) return toast(locked('feat', 'psu').msg, 'warn'); psuBench.open(tab || 'meter'); }
    else if (what === 'os') $('#btn-os').click();
    else if (what === 'case') { if (!caseMode) $('#btn-case').click(); }
  });
  $('#d-next')?.addEventListener('click', () => openDetail(PAGES[PAGES.indexOf(pg) + 1].id));
  applyMode();
  initWidgets(art, pg);
  try { history.replaceState(null, '', '#lexikon-' + pg.id); } catch (e) { }
}
function closeDetail() { $('#detail').hidden = true; try { history.replaceState(null, '', location.pathname); } catch (e) { } }
function applyMode() {
  $('#detail').classList.toggle('expert-on', detailMode === 'expert');
  document.querySelectorAll('.d-mode button').forEach(b => b.classList.toggle('active', b.dataset.mode === detailMode));
}
document.querySelectorAll('.d-mode button').forEach(b => b.onclick = () => { detailMode = b.dataset.mode; try { localStorage.setItem('mb3d-mode', detailMode); } catch (e) { } applyMode(); });
$('#d-back').onclick = closeDetail;
$('#d-print').onclick = () => { try { $('#detail').classList.add('expert-on'); document.querySelectorAll('#d-article details').forEach(d => d.open = true); window.print(); } catch (e) { toast('Drucken ist in dieser Ansicht nicht möglich – bitte über Docker/Browser öffnen.', 'warn'); } setTimeout(applyMode, 500); };
$('#btn-lexikon').onclick = () => openDetail(selected && PAGE_OF[selected] ? PAGE_OF[selected] : 'board', selected);

function initWidgets(root, pg) {
  // CPU: Kernplan + Vergleichstabelle
  const sel = root.querySelector('#cpu-model');
  if (sel) {
    sel.innerHTML = Object.keys(DATA.cpuModels).map(k => `<option value="${k}" ${k === cpuModelKey ? 'selected' : ''}>${DATA.cpuModels[k].family} ${DATA.cpuModels[k].name}</option>`).join('');
    const draw = () => { root.querySelector('#cpu-map').innerHTML = coreMapHTML(DATA.cpuModels[sel.value]); };
    sel.onchange = draw; draw();
    const ms = Object.values(DATA.cpuModels);
    root.querySelector('#cpu-table').innerHTML = `<div class="tbl-wrap"><table><thead><tr><th></th>${ms.map(m => `<th>${esc(m.name)}</th>`).join('')}</tr></thead><tbody>${[
      ['Kerne (P + E)', m => m.eCores ? `${m.pCores} + ${m.eCores}` : `${m.pCores}`], ['Threads', m => m.threads], ['Basistakt P', m => m.pBase + ' GHz'], ['Turbo P', m => m.pTurbo + ' GHz'],
      ['L2-Cache', m => m.l2], ['L3-Cache', m => m.l3], ['Leistung Basis / max.', m => `${m.pbp} / ${m.mtp}`], ['iGPU', m => m.igpu ? m.igpu.replace('Intel ', '') : '<b class="bad">keine</b>'], ['übertaktbar', m => m.unlocked ? 'ja (nur Z790)' : 'nein'],
    ].map(([n, f]) => `<tr><td>${n}</td>${ms.map(m => `<td>${f(m)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  // Taktrechner
  root.querySelectorAll('#clock-calc, #clock-calc2').forEach(c => {
    c.innerHTML = `<div class="calc-h">Rechner: CPU-Takt</div>
      <label>Basistakt <input type="number" min="90" max="110" step="1" value="100" data-k="b"> MHz</label>
      <label>Multiplikator <input type="range" min="8" max="60" value="46" data-k="m"><output data-o="m">46</output></label>
      <div class="calc-out"><b data-o="f"></b><span data-o="t"></span></div>`;
    const upd = () => {
      const b = +c.querySelector('[data-k=b]').value || 100, m = +c.querySelector('[data-k=m]').value;
      c.querySelector('[data-o=m]').textContent = m;
      const mhz = b * m;
      c.querySelector('[data-o=f]').textContent = `${b} MHz × ${m} = ${fmt(mhz / 1000, 2)} GHz`;
      c.querySelector('[data-o=t]').textContent = `= ${fmt(mhz / 1000, 2)} Milliarden Takte pro Sekunde · ein Takt dauert ${fmt(1000 / mhz, 3)} ns`;
    };
    c.querySelectorAll('input').forEach(i => i.oninput = upd); upd();
  });
  // RAM-Rechner
  const rc = root.querySelector('#ram-calc');
  if (rc) {
    rc.innerHTML = `<div class="calc-h">Rechner: Speicherbandbreite und Latenz</div>
      <label>Datenrate <select data-k="r">${[3200, 4800, 5600, 6000, 6400, 7200].map(v => `<option ${v === 5600 ? 'selected' : ''}>${v}</option>`).join('')}</select> MT/s</label>
      <label>Kanäle <select data-k="c"><option value="1">1 (Single)</option><option value="2" selected>2 (Dual)</option></select></label>
      <label>CL <input type="number" min="10" max="60" value="40" data-k="l"></label>
      <div class="calc-out"><b data-o="bw"></b><span data-o="lat"></span></div>`;
    const upd = () => {
      const r = +rc.querySelector('[data-k=r]').value, ch = +rc.querySelector('[data-k=c]').value, cl = +rc.querySelector('[data-k=l]').value || 40;
      rc.querySelector('[data-o=bw]').textContent = `${r} MT/s × 8 Byte × ${ch} = ${fmt(r * 8 * ch / 1000)} GB/s`;
      rc.querySelector('[data-o=lat]').textContent = `Takt ${r / 2} MHz · Latenz: ${cl} × 2000 ÷ ${r} = ${fmt(cl * 2000 / r)} ns`;
    };
    rc.querySelectorAll('input,select').forEach(i => i.oninput = upd); upd();
  }
  // Strom-Rechner
  const pc = root.querySelector('#power-calc');
  if (pc) {
    pc.innerHTML = `<div class="calc-h">Rechner: Wie viel Strom fließt zur CPU?</div>
      <label>Leistung <input type="range" min="10" max="253" value="148" data-k="p"><output data-o="p"></output></label>
      <label>Kernspannung <input type="range" min="0.7" max="1.5" step="0.05" value="1.2" data-k="u"><output data-o="u"></output></label>
      <div class="calc-out"><b data-o="i"></b><span data-o="ph"></span></div>`;
    const upd = () => {
      const P = +pc.querySelector('[data-k=p]').value, U = +pc.querySelector('[data-k=u]').value;
      pc.querySelector('[data-o=p]').textContent = P + ' W'; pc.querySelector('[data-o=u]').textContent = fmt(U, 2) + ' V';
      pc.querySelector('[data-o=i]').textContent = `I = P ÷ U = ${P} W ÷ ${fmt(U, 2)} V = ${fmt(P / U, 0)} A`;
      pc.querySelector('[data-o=ph]').textContent = `Bei 8 Phasen für die Kerne: ca. ${fmt(P / U / 8, 0)} A pro Phase. Vom Netzteil (12 V) kommen nur ca. ${fmt(P / 12, 1)} A.`;
    };
    pc.querySelectorAll('input').forEach(i => i.oninput = upd); upd();
  }
  // PCIe-Rechner
  const qc = root.querySelector('#pcie-calc');
  if (qc) {
    const per = { 3: 0.985, 4: 1.969, 5: 3.938, 6: 7.563 };
    qc.innerHTML = `<div class="calc-h">Rechner: PCIe-Bandbreite</div>
      <label>Generation <select data-k="g">${[3, 4, 5, 6].map(v => `<option ${v === 5 ? 'selected' : ''} value="${v}">PCIe ${v}.0</option>`).join('')}</select></label>
      <label>Lanes <select data-k="l">${[1, 4, 8, 16].map(v => `<option ${v === 16 ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <div class="calc-out"><b data-o="bw"></b><span data-o="ex"></span></div>`;
    const upd = () => {
      const g = +qc.querySelector('[data-k=g]').value, l = +qc.querySelector('[data-k=l]').value, bw = per[g] * l;
      qc.querySelector('[data-o=bw]').textContent = `PCIe ${g}.0 x${l} ≈ ${fmt(bw)} GB/s pro Richtung`;
      qc.querySelector('[data-o=ex]').textContent = `Ein 50-GB-Spiel ließe sich theoretisch in ${fmt(50 / bw)} s übertragen.`;
    };
    qc.querySelectorAll('select').forEach(i => i.oninput = upd); upd();
  }
}
function coreMapHTML(m) {
  const eClusters = Math.ceil(m.eCores / 4);
  const p = Array.from({ length: m.pCores }, (_, i) => `<div class="core p"><b>P${i + 1}</b><small>2 Threads</small><em>L2 ${m.l2p}</em></div>`).join('');
  const e = Array.from({ length: eClusters }, (_, i) => `<div class="core e"><div class="ecs">${'<i></i>'.repeat(Math.min(4, m.eCores - i * 4))}</div><b>E-Cluster ${i + 1}</b><small>4 × 1 Thread</small><em>L2 ${m.l2e}</em></div>`).join('');
  return `<div class="coremap"><div class="cm-title">${esc(m.family)} ${esc(m.name)} · ${m.pCores + m.eCores} Kerne · ${m.threads} Threads</div><div class="cores">${p}${e}</div><div class="l3">L3-Cache ${m.l3} – gemeinsam für alle Kerne</div>
    <div class="cm-row"><div class="igpu ${m.igpu ? '' : 'off'}">${m.igpu ? 'Integrierte Grafik: ' + m.igpu : 'keine integrierte Grafik (F-Modell)'}</div><div class="mc">Speicher-Controller · PCIe 5.0 x16 · PCIe 4.0 x4 · DMI</div></div></div>`;
}

// ================================================================ Reiter, Bedienleiste, Tastatur
function setTab(t) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  document.querySelectorAll('.tab-page').forEach(p => p.hidden = p.dataset.page !== t);
  $('#side').classList.add('open'); document.querySelector('[data-toggle="side"]').classList.add('active');
}
document.querySelectorAll('.tab').forEach(b => b.onclick = () => setTab(b.dataset.tab));

let explode = 0, explodeTarget = 0;
const toggles = {
  explode: () => { explodeTarget = explodeTarget ? 0 : 1; return !!explodeTarget; },
  labels: () => labelRenderer.domElement.classList.toggle('hidden') === false,
  rotate: () => (controls.autoRotate = !controls.autoRotate),
  side: () => $('#side').classList.toggle('open'),
  flow: () => { if (player.kind === 'boot') { toast('Erst die Start-Simulation beenden.', 'warn'); return false; } stopSeq(); soloBus = null; showAllBuses(!allBuses); return allBuses; },
};
document.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => b.classList.toggle('active', toggles[b.dataset.toggle]()));
$('#btn-reset').onclick = () => {
  if (powered) return toast('Erst den PC ausschalten!', 'warn');
  if (scenario && !scenario.solved) return toast('Im Szenario baust du selbst – „⬇ Einbauen“ ist gesperrt. Setze die Teile einzeln ein.', 'warn');
  applyLayout(scenario ? { ...DEFAULT_LAYOUT, gpu: partById.gpu.slot } : DEFAULT_LAYOUT); toast('Standard-Bestückung wiederhergestellt.', 'info');
};
$('#btn-strip').onclick = () => {
  if (powered) return toast('Erst den PC ausschalten!', 'warn');
  const out = {}; parts.forEach(p => { if (p.slot) onRemoved(p); out[p.id] = null; }); applyLayout(out); toast('Alle Teile liegen auf der Ablage.', 'info');
};
addEventListener('keydown', e => {
  if (['SELECT', 'INPUT'].includes(e.target.tagName)) return;
  if (!$('#detail').hidden && e.key !== 'Escape') return;
  if (['auth', 'quiz', 'scores'].some(id => !$('#' + id).hidden)) { if (e.key === 'Escape') ['auth', 'quiz', 'scores'].forEach(id => $('#' + id).hidden = true); return; }
  const k = e.key.toLowerCase();
  const map = { e: 'explode', l: 'labels', r: 'rotate', d: 'flow' };
  if (map[k]) document.querySelector(`[data-toggle="${map[k]}"]`).click();
  if (k === 'escape') { if (!$('#detail').hidden) closeDetail(); else deselect(); }
  if (k === 'p') powerOn();
  if ((k === 'delete' || k === 'f2' || k === 'f1') && player.kind === 'boot') { e.preventDefault(); requestSetup(false); return; }
  if (player.kind) {
    if (k === ' ') { e.preventDefault(); $('#seq-play').click(); }
    if (k === 'arrowright') nextFrame();
    if (k === 'arrowleft') prevFrame();
  }
});

// ================================================================ Hinweise
let toastTimer;
function toast(msg, kind = 'info') { if (window.__qxr?.active) window.__qxr.say(String(msg)); if (cardboard?.on) cardboard.say(kind === 'warn' ? '⚠ Hinweis' : 'ℹ Hinweis', String(msg)); 
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show ' + kind;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 4200);
}

// ================================================================ Render-Schleife
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.fov = fitFov(); camera.updateProjectionMatrix(); if (viewShift) camera.setViewOffset(innerWidth, innerHeight, viewShift, 0, innerWidth, innerHeight);
  renderer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight);
});
const timer = new THREE.Timer();
const tmpV = new THREE.Vector3();
let cardboard = null, questXR = null, osUI = null;
function loop() {
  timer.update(); const rdt = Math.min(timer.getDelta(), 0.5), dt = Math.min(rdt, 0.05);
  if (osUI && !osUI.hidden) return;   // Installation läuft im Vollbild – 3D-Szene pausieren
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.update(k);
    if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
  explode += (explodeTarget - explode) * Math.min(1, dt * 6);
  board.root.position.copy(asm); flowRoot.position.copy(asm); benchSw.position.copy(asm); badBolt.position.set(badBoltHome.x + asm.x, asm.y, badBoltHome.z + asm.z);
  caseObj.update(dt);
  for (const p of parts) {
    tmpV.copy(p.base.pos); if (p.slot) { tmpV.y += p.off * explode; tmpV.add(asm); }
    p.obj.position.copy(tmpV); p.obj.quaternion.copy(p.base.quat);
  }
  if (powered && player.frames[player.i]?.id && ['thermal', 'ram', 'devices', 'cmos', 'boot', 'os', 'run'].includes(player.frames[player.i].id) && !player.stopped) {
    if (partById.cooler.slot && !faults.fanUnplugged) partById.cooler.obj.userData.rotor.rotation.y += dt * (cmos.fanMode === 'full' ? 40 : cmos.fanMode === 'silent' ? 12 : 18);
    if (partById.gpu.slot) partById.gpu.obj.userData.fans.forEach(f => f.rotation.z += dt * 8);
  }
  if (player.kind && player.playing && !player.stopped) {
    player.t += rdt * player.speed;   // Echtzeit: läuft auch auf langsamen Geräten im richtigen Tempo
    const f = player.frames[player.i];
    if (f && player.t > (wantSetup ? 0.6 : f.dur)) nextFrame();
  }
  flow.update(dt);
  applyViewShift(rdt);
  if (selBox.visible && selBox.userData.id) {
    const bx = new THREE.Box3(); pickParts.filter(m => m.userData.id === selBox.userData.id && (!selBox.userData.installed || partById[m.userData.part].slot)).forEach(m => bx.expandByObject(m));
    if (!bx.isEmpty()) selBox.box.copy(bx).expandByScalar(0.15);
  }
  if (cardboard?.update(dt)) return;
  if (questXR?.active) { questXR.update(dt); renderer.render(scene, camera); return; }
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}
applyLayout(DEFAULT_LAYOUT);
setStatus('SYSTEM AUS', '');
setTab('sys');
$('#loader').classList.add('done');
renderer.setAnimationLoop(loop);
initOnline({
  toast,
  onCompStart: (c) => {
    deselect(); closeDetail(); ['auth', 'quiz', 'scores'].forEach(id => $('#' + id).hidden = true);
    const def = SCENARIOS.find(x => x.id === (c.actual || c.scenario));
    if (!def) return;
    if (scenario) scenario.comp = null; // laufendes Übungsszenario darf ersetzt werden
    startScenario(def, !!c.mystery, c);
    toast('🏁 Los geht\'s! Finde den Fehler so schnell wie möglich.', 'info');
  },
  onCompEnd: () => { if (scenario?.comp && !scenario.solved) { powerOff(); toast('Die Zeit ist um.', 'warn'); } },
  onExamTask: (c, task) => {
    deselect(); closeDetail(); ['auth', 'quiz', 'scores'].forEach(id => $('#' + id).hidden = true);
    const def = SCENARIOS.find(x => x.id === (task.actual || task.scenario)); if (!def) return;
    if (scenario) scenario.comp = null;
    startScenario(def, task.scenario === 'mystery', { ...c, examTask: task });
    toast(`📝 Aufgabe ${task.idx + 1} von ${c.tasks}: ${task.scenario === 'mystery' ? 'Überraschungsfehler' : def.title}`, 'info');
  },
  onExamReport: (attemptId) => {
    const sc = scenario;
    openReport({ attemptId, mandatory: true, skipped: !!sc?.skipped, title: sc ? (sc.mystery ? 'Überraschungsfehler' : sc.def.title) : '' });
  },
});
{ const hdr = document.querySelector('header.top'); const fit = () => { const below = document.body.classList.contains('areas-below'); $('#side').style.top = ((below ? areaNav.getBoundingClientRect().bottom : hdr.getBoundingClientRect().bottom) + 8) + 'px'; }; window.__fitSide = fit; new ResizeObserver(fit).observe(hdr); addEventListener('resize', fit); fit(); }
// ================================================================ PC-Konfigurator
const konfig = initKonfig({ api, getUser: () => currentUser(), toast, onBuild3D: startCustomBuild });
$('#btn-konfig').onclick = () => { if (IS_B550) return toast(B760_ONLY, 'warn'); if (activeComp()?.kind === 'exam') return toast('Während der Prüfung nicht verfügbar.', 'warn'); konfig.open(); };
function startCustomBuild(c) {
  const ramSlots = { 1: ['A2'], 2: ['A2', 'B2'], 3: ['A1', 'A2', 'B2'], 4: ['A1', 'A2', 'B1', 'B2'] }[c.ram] || ['A2', 'B2'];
  const has = (n) => ramSlots.every(x => n.includes(x)) && n.length === ramSlots.length;
  const tasks = [
    ['CPU einsetzen (' + c.cpu + ')', s => s.cpu],
    ['CPU-Kühler montieren', s => s.cooler],
    [`${c.ram} RAM-Modul${c.ram > 1 ? 'e' : ''} in ${ramSlots.map(x => 'DDR5_' + x).join(' + ')}`, s => has(s.ram)],
    ['NVMe-SSD in M2A_CPU', s => s.boot.includes('m2a')],
    ...(c.nvme > 1 ? [['2. NVMe-SSD in M2P_SB', s => s.boot.length === 2]] : []),
    ['M.2-Kühlkörper montieren', s => s.hs],
    ...(c.gpu ? [['Grafikkarte in PCIEX16', s => s.gpuSlot === 'pcie16']] : []),
    ['CMOS-Batterie, 8-Pin und 24-Pin anschließen', s => s.bat && s.eps && s.atx],
    ['PC startet ohne Fehler', (s, ok) => ok],
  ];
  const def = {
    id: 'custom', local: true, level: 1, title: 'Aufbau: ' + c.title,
    story: `Baue deine Konfiguration auf: ${c.cpu}, ${c.ram} RAM-Module (im 3D-Modell sind es immer 16-GB-Module, auch wenn du kleinere gewählt hast), ${c.nvme} NVMe-SSD${c.gpu ? ', Grafikkarte (' + c.gpuName + ')' : ', ohne Grafikkarte'}. Teile, die nicht gebraucht werden, bleiben auf der Ablage.`,
    layout: Object.fromEntries(Object.keys(DEFAULT_LAYOUT).map(k => [k, null])), cpu: c.cpu, faults: {},
    tasks, hints: ['Reihenfolge: CPU → Kühler → RAM → SSD → Kühlkörper → (Grafikkarte) → Batterie → Stromstecker.'],
    solution: 'Alle Teile in die vorgesehenen Steckplätze einbauen, Strom zuletzt anschließen und den PC starten.',
    goal: (s, ok) => tasks.every(([, f]) => f(s, ok)),
  };
  startScenario(def);
  toast('Konfiguration übernommen – jetzt zusammenbauen!', 'info');
}

const psuBench = createPsuBench({ toast, getLoad: () => Math.round((parseInt(DATA.cpuModels[cpuModelKey]?.mtp) || 120) + (partById.gpu.slot ? 170 : 0) + 45) });
$('#btn-psu').onclick = () => psuBench.open();
// ---------------- LF2 05: Betriebssysteme installieren
const OS_DISKS = {
  nvme1: () => ({ id: 'nvme1', label: `NVMe-SSD 1 TB (${S[partById.nvme1.slot].name})`, size: 931.5, parts: [{ type: 'System', label: 'EFI', size: 0.1 }, { type: 'MSR (reserviert)', label: '', size: 0.016 }, { type: 'Primär', label: 'altes Windows (C:)', size: 930.6 }, { type: 'Wiederherstellung', label: '', size: 0.8 }] }),
  nvme2: () => ({ id: 'nvme2', label: `NVMe-SSD 512 GB (${S[partById.nvme2.slot].name})`, size: 476.9, parts: [{ type: 'Primär', label: 'Daten (D:) – Marios Speisekarten & Fotos', size: 476.9, data: true }] }),
};
osUI = null;
const osInstall = createOsInstall({
  getEnv: () => ({
    disks: ['nvme1', 'nvme2'].filter(id => partById[id].slot && secured(partById[id])).map(id => OS_DISKS[id]()),
    ramGB: state().ram.length * 16, threads: DATA.cpuModels[cpuModelKey]?.threads || 16, cpuName: 'Intel Core ' + (DATA.cpuModels[cpuModelKey]?.name || cpuModelKey),
    tpm: !!cmos.ptt, secureBoot: !!cmos.secureBoot, csm: !!cmos.csm, vtx: !!cmos.vtx,
  }),
  onInstalled: ({ os, diskId, name, label }) => { diskInfo[diskId] = { name: `${name} (${label})`, os: true }; refresh(); },
  toast,
  submit: (d) => isOnline() && currentUser() ? api('osinstall/submit', d) : Promise.resolve({ offline: true }),
  onBios: (orderId) => { osReturn = orderId; toast('Neustart – Entf wird gedrückt. Nach „Save & Exit“ startet das Setup wieder.', 'info'); requestSetup(true); },
});
osUI = document.getElementById('osui');
$('#btn-os').onclick = () => { if (IS_B550) return toast(B760_ONLY, 'warn'); if (powered) return toast('Erst den PC ausschalten – die Installation startet vom USB-Stick.', 'warn'); if (!state().ram.length || !S.socket.occupant) return toast('Der PC ist nicht vollständig bestückt (CPU, RAM).', 'warn'); osInstall.open(); };
$('#btn-case').onclick = () => {
  if (IS_B550) return toast(B760_ONLY, 'warn');
  if (scenario?.def.caseMode) return toast('Im Szenario „Einbau ins Gehäuse“ bleibt das Gehäuse da.', 'warn');
  if (activeComp()?.kind === 'exam') return toast('Während der Prüfung nicht verfügbar.', 'warn');
  setCaseMode(!caseMode);
};
// Handbuch: lokale PDF (Docker), sonst das offizielle Handbuch bei GIGABYTE
const MANUAL_WEB = 'https://download.gigabyte.com/FileList/Manual/mb_manual_b760-ds3h-wifi6e-gen5_1002_e.pdf';
let manualUrl = IS_B550 ? 'https://download.gigabyte.com/FileList/Manual/mb_manual_b550-gaming-x-v2_e_1301.pdf' : MANUAL_WEB;
manualUrl = BD.manual;   // Handbücher liegen im Image (Ordner handbuch/)
$('#btn-manual').onclick = () => window.open(manualUrl, '_blank', 'noopener');
{
  const b = document.createElement('button'); b.id = 'btn-board'; b.title = 'Board wechseln: B760 DS3H GEN5 (Intel) oder B550 GAMING X V2 (AMD)';
  b.textContent = '🔁 Board: ' + BD.short; $('#btn-manual').after(b);
  b.onclick = () => { if (activeComp()) return toast('Während eines Wettkampfs oder einer Prüfung nicht möglich.', 'warn'); const to = IS_B550 ? 'b760' : 'b550'; toast('Wechsle zu ' + BOARDS[to].name + ' …', 'info'); setTimeout(() => switchBoard(to), 300); };
  if (IS_B550) setTimeout(() => toast('Vergleichsboard B550 GAMING X V2 (AMD AM4, DDR4). Szenarien, BIOS, Konfigurator, Gehäuse und Installation gibt es nur beim B760.', 'info'), 1500);
}
function manualLink(page) { return manualUrl + '#page=' + page; }
if (location.hash.startsWith('#lexikon-')) openDetail(location.hash.slice(9));

// ---------------- AR (Quick Look) und Cardboard
const titleOf = id => DATA.items[id]?.title || '';
const ar = createAR({ getRoots: () => [board.root, ...parts.filter(p => p.slot).map(p => p.obj), ...(caseMode ? [caseObj.group] : [])], toast });
// Inhalte der Blick-Tafeln im Cardboard: dieselben Knöpfe wie in der normalen Ansicht (nur 3D-taugliche Funktionen)
const vrText = el => (el?.innerText || el?.textContent || '').replace(/\s+/g, ' ').trim();
function vrModels() {
  const menu = [], boot = [], ctx = [];
  const btn = (sel, label) => { const el = $(sel); if (!el || el.hidden) return null; return { label: label || vrText(el), run: () => el.click(), active: el.classList.contains('active'), dis: el.disabled || el.classList.contains('locked') }; };
  const caseB = areaNav.querySelector('[data-area="case"]');
  menu.push({ title: 'Menü', buttons: [
    ...(caseB && !IS_B550 ? [{ label: caseMode ? '🖥 Gehäuse aus' : '🖥 Gehäuse', run: () => caseB.click(), active: caseMode }] : []),
    ...['[data-toggle="flow"]', '[data-toggle="explode"]', '[data-toggle="labels"]', '#btn-strip', '#btn-reset'].map(x => btn(x)).filter(Boolean),
  ] });
  const bn = $('#seq-banner');
  if (bn.classList.contains('open')) {
    const sp = $('#seq-speed'), playing = vrText($('#seq-play')).includes('⏸');
    boot.push({ title: `${vrText($('#seq-kind'))}  ${vrText($('#seq-count'))}`, head: vrText($('#seq-title')), text: [vrText($('#seq-desc')), vrText($('#seq-msg'))].filter(Boolean).join(' – '), maxLines: 4, buttons: [
      { label: '⏮ Zurück', run: () => $('#seq-prev').click() },
      { label: playing ? '❚❚ Pause' : '▶ Weiter', run: () => $('#seq-play').click(), active: playing },
      { label: '⏭ Nächster', run: () => $('#seq-next').click() },
      { label: 'Tempo ' + sp.options[sp.selectedIndex].text, run: () => { sp.selectedIndex = (sp.selectedIndex + 1) % sp.options.length; sp.dispatchEvent(new Event('change')); } },
      { label: '⏻ Ausschalten', run: () => $('#seq-off').click() },
      { label: '✕ Ausblenden', run: () => $('#seq-close').click() },
    ] });
  } else if (player.kind) boot.push({ title: 'Start-Ablauf', buttons: [{ label: '▶ Start-Ablauf einblenden', run: () => $('#status-box').click() }] });
  const cg = $('#case-guide'), cs = [];
  if (cg && !cg.hidden) { const b = cg.querySelector('.cg-b'); cs.push({ title: vrText(cg.querySelector('.cg-k')), text: vrText(cg.querySelector('.cg-t')), maxLines: 5, buttons: b ? [{ label: vrText(b), run: () => b.click() }] : [] }); }
  if ($('#inspector').classList.contains('open')) {
    const acts = [...document.querySelectorAll('#inspector-actions button')].filter(b => !b.hidden && !/^(📖|📘|🎯)/.test(vrText(b))) /* Lexikon/Handbuch öffnen Fenster – im Cardboard nicht sichtbar */.map(b => ({ label: vrText(b), run: () => b.click(), dis: b.disabled }));
    ctx.push({ title: vrText($('#inspector-tag')), head: vrText($('#inspector-title')), text: vrText($('#inspector-subtitle')), maxLines: 2, buttons: [...acts, { label: '✕ Schließen', run: () => $('#btn-close').click() }] });
  }
  return { menu, boot, ctx, case: cs };
}
// Beschriftungen als Liste für die 3D-Schilder im Cardboard (nur wenn „Namen“ an ist)
function vrLabels() {
  if (labelRenderer.domElement.classList.contains('hidden')) return null;
  const out = [];
  scene.traverse(o => { if (o.isCSS2DObject && o.element?.classList.contains('pin-label') && o.visible) { let p = o.parent, vis = true; while (p) { if (!p.visible) { vis = false; break; } p = p.parent; } if (vis) out.push({ key: o.uuid, text: (o.element.textContent || '').trim(), obj: o }); } });
  return out.filter(l => l.text);
}
cardboard = createCardboard({
  renderer, scene, camera, controls, labelEl: labelRenderer.domElement, vrModels, labels3d: vrLabels,
  anchors: () => ({ case: caseMode && !caseObj.st.inCase ? caseObj.group.getWorldPosition(new THREE.Vector3()) : null }),
  // im Gehäuse-Modus auch die sichtbaren Gehäuse-Teile (Lüfter, Netzteil, Schrauben, Kabel …)
  pick: () => [...pickParts, ...board.pick, ...(caseMode ? caseObj.pick.filter(m => { let o = m; while (o) { if (!o.visible) return false; o = o.parent; } return true; }) : [])],
  // M.2-Schrauben haben Vorrang: wer auf das Schraubenende schaut, schraubt – und baut die SSD nicht versehentlich aus
  priority: () => [...['m2a', 'm2p'].filter(k => m2Hot[k].hit.visible).map(k => m2Hot[k].vr),
    // Gehäuse: Mainboard-Schrauben, Abstandsbolzen, Slotblech-Schrauben liegen auf/unter der Platine → vor ihr prüfen
    ...(caseMode ? caseObj.pick.filter(m => /^(bscrew|hole|gscrew):/.test(m.userData.cid || '') && (() => { let o = m; while (o) { if (!o.visible) return false; o = o.parent; } return true; })()) : [])],
  nameOf: g => g === 'id:pwrsw' ? 'Ein/Aus-Taster' : g.startsWith('cid:') && !g.startsWith('cid:m2screw:') ? caseName(g.slice(4)) : g.startsWith('cid:m2screw:') ? `M.2-Schraube (${S[g.split(':')[2]].name})` : g.startsWith('part:') ? titleOf(partById[g.slice(5)]?.info) : titleOf(g.slice(3)),
  // halber Fokusring: Info-Tafel zum angeschauten Bauteil/Bereich öffnen (auch bei laufendem PC)
  peek: g => {
    if (g.startsWith('part:')) { const p = partById[g.slice(5)]; if (p && !p.moving) select(p.info, false); }
    else if (g.startsWith('id:') && g !== 'id:pwrsw' && DATA.items[g.slice(3)]) select(g.slice(3), false);
  },
  act: g => {
    if (g.startsWith('cid:') && !g.startsWith('cid:m2screw:')) { const c = g.slice(4); caseClick(c); return { t: caseName(c), s: '' }; }
    if (g === 'id:pwrsw') { if (!benchSw.visible) return null; const was = powered; pressPower('bench'); return { t: 'Ein/Aus-Taster', s: was ? '⏻ PC aus' : '⏻ PC startet' }; }
    if (g.startsWith('cid:m2screw:')) {
      const k = g.split(':')[2], p = S[k].occupant ? partById[S[k].occupant] : null; if (!p) return null;
      if (powered) return { t: 'Erst den PC ausschalten!', s: '' };
      screwM2(k); return { t: `M.2-Schraube (${S[k].name})`, s: p.screwed ? '🪛 festgezogen' : '🪛 gelöst' };
    }
    if (!g.startsWith('part:')) { const id = g.slice(3), t = titleOf(id); if (t) select(id, false); return t ? { t, s: DATA.items[id]?.subtitle || '' } : null; }   // Info-Tafel öffnen
    const p = partById[g.slice(5)]; if (!p || p.moving) return null;
    if (powered) return { t: 'Erst den PC ausschalten!', s: '' };
    const was = !!p.slot; const why = was ? canRemove(p) : null;
    if (why) { select(p.info, false); return { t: titleOf(p.info), s: why }; }
    if (!was) { const k = bestSlot(p), why = k ? canInsert(p, k) : whyNoSlot(p); if (why) { select(p.info, false); return { t: titleOf(p.info), s: why }; } }
    if (toggle(p) === false) return { t: titleOf(p.info), s: 'Kein freier Steckplatz' };
    setTimeout(() => select(p.info, false), 50);   // Info-Tafel zum Bauteil bleibt offen, bis etwas anderes gewählt oder geschlossen wird
    return { t: titleOf(p.info), s: was ? '⬆ ausgebaut' : '⬇ eingebaut' };
  },
  toast,
});
$('#btn-ar').onclick = () => ar.open();
// ---------------- Meta Quest: Mixed Reality
questXR = createQuestXR({
  renderer, scene, camera, controls, labelEl: labelRenderer.domElement, parts, pickParts, boardPick: board.pick, DATA, toast, partById,
  select: id => select(id, false), selected: () => selected, powered: () => powered, powerOn: () => powerOn(),
  strip: () => $('#btn-strip').click(), reset: () => $('#btn-reset').click(),
  xrMode: on => { const f = scene.getObjectByName('floor'); if (f) f.visible = !on; document.body.classList.toggle('xr-on', on); if (on) deselect(); },
  dragBegin: p => {
    if (powered) return 'Erst den PC ausschalten!';
    const why = p.slot ? canRemove(p) : null; if (why) return why;
    if (p.slot) { S[p.slot].occupant = null; p.slot = null; onRemoved(p); if (p.type === 'cpu') socketTo(1); refresh(); }
    return null;
  },
  dragTo: (p, pos) => {
    p.base.quat.slerp(new THREE.Quaternion(), 0.25);
    p.base.pos.lerp(pos, 0.7);
    let snap = null, best = 3.2;
    if (p.base.pos.y < 9) for (const k of compatibleSlots(p)) {
      if (S[k].occupant) continue;
      const d = Math.hypot(S[k].pos.x - p.base.pos.x, S[k].pos.z - p.base.pos.z);
      if (d < best) { best = d; snap = k; }
    }
    if (snap) {
      const sl = S[snap], sz = SNAP_SIZE[p.type];
      snapMarker.material.color.set(!canInsert(p, snap) ? 0x22c55e : 0xef4444);
      snapMarker.scale.set(sz[0], 1, sz[1]);
      snapMarker.position.set(sl.pos.x + (p.type === 'nvme' ? -3.6 : p.type === 'm2hs' ? -4 : 0), 1.3, sl.pos.z);
      snapMarker.visible = true;
    } else snapMarker.visible = false;
    return snap;
  },
  dragEnd: (p, snap) => {
    snapMarker.visible = false; let msg = null;
    if (snap && !canInsert(p, snap)) insertPart(p, snap);
    else {
      if (snap) msg = canInsert(p, snap);
      p.moving = true;
      movePart(p, p.tray.pos, p.tray.quat, 0.6, 0.5, () => { p.moving = false; refresh(); });
      if (p.type === 'cpu') socketTo(0);
    }
    refresh(); return msg;
  },
});
window.__qxr = questXR;
questXR.supported().then(ok => { $('#btn-xr').hidden = !ok; if (ok) document.body.classList.add('has-xr'); });
$('#btn-xr').onclick = () => questXR.start();
if (/OculusBrowser|Quest/i.test(navigator.userAgent)) { $('#btn-ar').hidden = true; $('#btn-vr').hidden = true; }
$('#btn-vr').onclick = () => cardboard.enter();
// ---------------- Freischalten nach Unterrichtsstand
function applyLocks() {
  setStage(currentUser()?.stage ?? STAGE_ALL);
  setBypass(!!activeComp());
  const mark = (el, lk) => { if (!el) return; el.classList.toggle('locked', !!lk); if (lk) el.dataset.lock = lk.msg; else delete el.dataset.lock; };
  mark(document.querySelector('[data-toggle="flow"]'), locked('feat', 'flow'));
  mark($('#btn-konfig'), locked('feat', 'konfig'));
  mark($('#btn-case'), locked('feat', 'case'));
  mark($('#btn-psu'), locked('feat', 'psu'));
  mark($('#btn-os'), locked('feat', 'os'));
  mark(document.querySelector('.tab[data-tab="flow"]'), locked('feat', 'routes'));
  mark($('#btn-allbus'), locked('feat', 'flow'));
  document.querySelectorAll('#d-nav button[data-p]').forEach(b => mark(b, locked('topic', b.dataset.p)));
  renderScenList(); window.__tasks?.render();
}
// Klick auf etwas Gesperrtes: Hinweis statt Aktion
document.addEventListener('click', e => {
  const el = e.target.closest?.('.locked[data-lock]'); if (!el) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); toast(el.dataset.lock, 'warn');
}, true);
document.addEventListener('mb3d-user', applyLocks);
setInterval(applyLocks, 5000);
const taskBoard = createTasks({
  getState: () => ({ ram: Object.keys(S).filter(k => k.startsWith('dimm') && S[k].occupant), cpu: !!S.socket.occupant, cmos }),
  api, isOnline, currentUser, toast, esc, go: goTo,
});
taskBoard.load(); window.__tasks = taskBoard;
applyLocks();
initMobile({ onDoubleTap: quickToggle });
initI18n();
// ================================================================ Offline-Betrieb (Service Worker)
{
  const b = document.createElement('button'); b.id = 'btn-offline'; b.textContent = '📥 Offline'; b.title = 'App für den Offline-Betrieb speichern';
  $('#btn-board')?.after(b);
  let swReady = false;
  const status = () => { b.classList.toggle('on', swReady); b.textContent = navigator.onLine ? (swReady ? '✅ Offline bereit' : '📥 Offline') : '📴 Offline-Modus'; };
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      const done = () => { swReady = true; status(); };
      if (reg.active) done();
      navigator.serviceWorker.ready.then(done);
    }).catch(e => console.warn('Service Worker:', e));
    let had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Eine neue Version wurde geladen. Seite neu laden, um sie zu benutzen.', 'info'); had = true; });
    navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'manuals-cached') toast('Die Handbücher sind jetzt auch offline verfügbar.', 'ok'); });
  }
  b.onclick = async () => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return toast('Offline-Betrieb geht nur über https:// (oder localhost).', 'warn');
    if (!swReady) return toast('Die App wird gerade für den Offline-Betrieb gespeichert – einen Moment …', 'info');
    if (!navigator.onLine) return toast('Du bist offline. Bauen, Starten, Lexikon, Quiz-Übung und Werkbank funktionieren. Anmelden, Bestenliste und Aufträge abgeben gehen erst wieder mit Netz.', 'info');
    toast('Die App ist offline verfügbar. Jetzt werden noch die Handbücher (ca. 30 MB) gespeichert …', 'ok');
    (await navigator.serviceWorker.ready).active.postMessage('cache-manuals');
  };
  addEventListener('online', () => { status(); toast('Wieder online.', 'ok'); });
  addEventListener('offline', () => { status(); toast('Offline – die App läuft weiter. Anmelden, Bestenliste und Ergebnisse speichern gehen erst wieder mit Netz.', 'warn'); });
  status();
}
// Handy: Erklärung im Start-Ablauf nur auf Antippen der Überschrift
$('#seq-title').addEventListener('click', () => { if (document.body.classList.contains('ui-phone')) $('#seq-banner').classList.toggle('more'); });
window.__app = { pressPower, pressReset, benchSw, showTargets, placeInto, get target() { return target; }, goTo, renderCaseGuide, renderer, get xrHands() { return questXR.hands; }, questXR, ar, cardboard, konfig, caseObj, boardFly, screwM2, setCaseMode, get caseMode() { return caseMode; }, get cmos() { return cmos; }, bios, requestSetup, openDetail, parts: partById, slots: S, select, toggle, powerOn, camera, controls, startScenario, SCENARIOS, player, flow, faults, state };
