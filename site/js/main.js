import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { buildBoard } from './board.js';
import { buildCPU, buildCooler, buildRAM, buildGPU, buildNVMe, buildM2Heatsink, buildBattery, buildATXPlug, buildEPSPlug } from './parts.js';
import { setAniso } from './textures.js';

const DATA = await (await fetch('data/components.json')).json();
const $ = (s) => document.querySelector(s);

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
labelRenderer.domElement.id = 'labels-layer';
document.body.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 500);
camera.position.set(6, 42, 38);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(9, 0, 1.5);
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
  mat.rotation.x = -Math.PI / 2; mat.position.set(13, -1.2, 0.5); mat.receiveShadow = true; scene.add(mat);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.25; floor.receiveShadow = true; scene.add(floor);
  const ab = document.createElement('div'); ab.className = 'tray-label'; ab.textContent = 'ABLAGE (ESD-Matte)';
  const abl = new CSS2DObject(ab); abl.position.set(27, -1.1, -16.5); scene.add(abl);
}

const board = buildBoard(scene);

// ================================================================ Teile
const T = (x, y, z, rx = 0, ry = 0) => ({ pos: new THREE.Vector3(x, y, z), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')) });
let cpuModelKey = 'i5-13400';
const parts = [
  { id: 'cooler', info: 'cooler', type: 'cooler', build: buildCooler, slot: 'cooler', tray: T(19.5, -1.2, -11), label: 'CPU-Kühler', lpos: [0, 5.4, 0], off: 11 },
  { id: 'cpu', info: 'cpu', type: 'cpu', build: () => buildCPU(DATA.cpuModels[cpuModelKey]), slot: 'socket', tray: T(17, -1.2, -3.6), label: 'Prozessor (CPU)', lpos: [0, 1.2, 0], off: 5.5 },
  { id: 'ram1', info: 'ram', type: 'ram', build: () => buildRAM(0), slot: 'dimmA2', tray: T(21.5, -1.2, 10.4, 0, Math.PI / 2), label: 'RAM', lpos: [0, 3.8, -4], off: 5 },
  { id: 'ram2', info: 'ram', type: 'ram', build: () => buildRAM(1), slot: 'dimmB2', tray: T(21.5, -1.2, 11.7, 0, Math.PI / 2), label: 'RAM', lpos: [0, 3.8, -4], off: 5 },
  { id: 'ram3', info: 'ram', type: 'ram', build: () => buildRAM(2), slot: null, tray: T(21.5, -1.2, 13.0, 0, Math.PI / 2), label: 'RAM', lpos: [0, 3.8, -4], off: 5 },
  { id: 'ram4', info: 'ram', type: 'ram', build: () => buildRAM(3), slot: null, tray: T(21.5, -1.2, 14.3, 0, Math.PI / 2), label: 'RAM', lpos: [0, 3.8, -4], off: 5 },
  { id: 'gpu', info: 'gpu', type: 'gpu', build: buildGPU, slot: null, tray: T(39.5, -0.89, 0.2, -Math.PI / 2, Math.PI / 2), label: 'Grafikkarte', lpos: [2.7, 13.2, 1.5], off: 4 },
  { id: 'm2hs', info: 'm2hs', type: 'm2hs', build: buildM2Heatsink, slot: 'm2hs', tray: T(24.6, -1.64, 6.2), label: 'M.2-Kühler', lpos: [-4, 1.6, 0], off: 6 },
  { id: 'nvme1', info: 'nvme', type: 'nvme', build: () => buildNVMe(1), slot: 'm2a', tray: T(24, -1.15, 0.2), label: 'NVMe-SSD', lpos: [-4, 0.8, 0], off: 3 },
  { id: 'nvme2', info: 'nvme', type: 'nvme', build: () => buildNVMe(2), slot: null, tray: T(24, -1.15, 3.0), label: 'NVMe-SSD', lpos: [-4, 0.8, 0], off: 3 },
  { id: 'bat', info: 'cmos', type: 'bat', build: buildBattery, slot: 'bat', tray: T(22.3, -1.2, -3.6), label: 'CMOS-Batterie', lpos: [0, 0.9, 0], off: 3 },
  { id: 'atx24', info: 'atx24', type: 'atx24', build: buildATXPlug, slot: 'atx24', tray: null, label: '24-Pin-Stecker', lpos: [0.5, 3.6, 0], off: 3 },
  { id: 'eps8', info: 'eps8', type: 'eps8', build: buildEPSPlug, slot: 'eps8', tray: null, label: '8-Pin-Stecker', lpos: [0, 3.4, 0], off: 3 },
];
const S = board.slots;
const partById = {};
const pickParts = [];
for (const p of parts) {
  p.obj = p.build();
  p.obj.traverse(o => { if (o.isMesh || o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.part = p.id; o.userData.id = p.info; pickParts.push(o); } });
  if (p.type === 'atx24') p.tray = { pos: S.atx24.pos.clone().add(new THREE.Vector3(3.2, 2.4, 0)), quat: new THREE.Quaternion() };
  if (p.type === 'eps8') p.tray = { pos: S.eps8.pos.clone().add(new THREE.Vector3(0, 2.4, -3.4)), quat: new THREE.Quaternion() };
  p.base = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  if (p.slot) { S[p.slot].occupant = p.id; p.base.pos.copy(S[p.slot].pos); }
  else { p.base.pos.copy(p.tray.pos); p.base.quat.copy(p.tray.quat); }
  scene.add(p.obj);
  partById[p.id] = p;
  // Beschriftung am Teil
  const el = makePin(p.label, DATA.items[p.info].cat, p.info);
  const lo = new CSS2DObject(el); lo.position.set(...p.lpos); p.obj.add(lo); p.labelEl = el;
  if (p.type === 'ram' && p.id !== 'ram1') el.classList.add('minor');
}

// Beschriftungen fester Bauteile
for (const l of board.labels) {
  const el = makePin(l.text, l.cat, l.id);
  const o = new CSS2DObject(el); o.position.copy(l.pos); scene.add(o);
}
function makePin(text, cat, id) {
  const color = DATA.categories[cat]?.color || '#38bdf8';
  const el = document.createElement('div');
  el.className = 'pin-label'; el.style.setProperty('--pin-color', color);
  el.innerHTML = `<div class="pin-badge"><span class="pin-dot"></span>${text}</div><div class="pin-stem"></div>`;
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
function tween(dur, update, done) { tweens.push({ t: 0, dur, update, done }); }
function movePart(p, toPos, toQuat, dur = 0.7, arc = 3, done) {
  const fp = p.base.pos.clone(), fq = p.base.quat.clone();
  tween(dur, (k) => {
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    p.base.pos.lerpVectors(fp, toPos, e); p.base.pos.y += Math.sin(Math.PI * e) * arc;
    p.base.quat.slerpQuaternions(fq, toQuat, e);
  }, done);
}
function socketTo(v, done) { const f = sockAnim.open; tween(0.6, k => setSocketOpen(f + (v - f) * k), done); }

// ================================================================ Regeln
let powered = false;
function canRemove(p) {
  if (powered) return 'Erst den PC ausschalten! Bauteile niemals im laufenden Betrieb ein- oder ausbauen.';
  if (p.id === 'cpu' && partById.cooler.slot) return 'Erst den CPU-Kühler abnehmen.';
  if (p.type === 'nvme' && p.slot === 'm2a' && partById.m2hs.slot) return 'Erst den M.2-Kühlkörper abschrauben.';
  return null;
}
function canInsert(p, slotKey) {
  const s = S[slotKey];
  if (!s || s.type !== p.type) return 'Passt hier nicht.';
  if (s.occupant && s.occupant !== p.id) return 'Steckplatz ist schon belegt.';
  if (powered) return 'Erst den PC ausschalten!';
  if (p.type === 'cooler' && !partById.cpu.slot) return 'Erst die CPU einsetzen (und Wärmeleitpaste auftragen).';
  if (p.type === 'cpu' && partById.cooler.slot) return 'Der Kühler sitzt im Weg.';
  if (p.type === 'nvme' && slotKey === 'm2a' && partById.m2hs.slot) return 'Erst den M.2-Kühlkörper abschrauben.';
  return null;
}
function compatibleSlots(p) { return Object.keys(S).filter(k => S[k].type === p.type); }

function removePart(p, toPos, toQuat) {
  const why = canRemove(p); if (why) { toast(why, 'warn'); return false; }
  if (p.moving) return false; p.moving = true;
  const slot = p.slot; S[slot].occupant = null; p.slot = null;
  const tp = toPos || p.tray.pos, tq = toQuat || p.tray.quat;
  const go = () => movePart(p, tp, tq, 0.8, 3, () => { p.moving = false; if (p.type === 'cpu') socketTo(0); refresh(); });
  if (p.type === 'cpu') socketTo(1, go); else go();
  refresh();
  return true;
}
function insertPart(p, slotKey) {
  const why = canInsert(p, slotKey); if (why) { toast(why, 'warn'); return false; }
  if (p.moving) return false; p.moving = true;
  S[slotKey].occupant = p.id; p.slot = slotKey;
  const go = () => movePart(p, S[slotKey].pos, new THREE.Quaternion(), 0.8, 3, () => { p.moving = false; if (p.type === 'cpu') socketTo(0); refresh(); });
  if (p.type === 'cpu') socketTo(1, go); else go();
  if (p.type === 'gpu' && slotKey !== 'pcie16') toast('Achtung: Dieser Steckplatz hat nur PCIe 3.0 x1 – die Grafikkarte wäre stark ausgebremst.', 'warn');
  if (p.type === 'ram') ramHint();
  refresh();
  return true;
}
function toggle(p) {
  if (p.slot) return removePart(p);
  const keys = compatibleSlots(p);
  const pref = parts.find(q => q === p)?.defaultSlot;
  const free = keys.find(k => !S[k].occupant && !canInsert(p, k)) || keys.find(k => !S[k].occupant);
  if (!free) { toast('Kein freier Steckplatz.', 'warn'); return false; }
  return insertPart(p, free);
}
function ramHint() {
  const used = ['A1', 'A2', 'B1', 'B2'].filter(n => S['dimm' + n].occupant);
  if (used.length === 2 && !(used.includes('A2') && used.includes('B2')))
    toast('Tipp: Zwei Module gehören laut Handbuch in DDR5_A2 und DDR5_B2.', 'info');
}

// ================================================================ Auswahl & Inspector
let selected = null;
const selBox = new THREE.Box3Helper(new THREE.Box3(), 0x38bdf8);
selBox.visible = false; scene.add(selBox);
function select(id, focus = true) {
  selected = id;
  const it = DATA.items[id];
  if (!it) return;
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
  if (id === 'cpu') {
    const m = DATA.cpuModels[cpuModelKey];
    specs = [
      ['Modell', `${m.family} ${m.name}`], ['Generation', m.code],
      ['Kerne', m.eCores ? `${m.pCores + m.eCores} (${m.pCores} P-Cores + ${m.eCores} E-Cores)` : `${m.pCores} P-Cores`],
      ['Threads', m.threads], ['Takt P-Cores', `${m.pBase} GHz Basis / bis ${m.pTurbo} GHz Turbo`],
      ['Takt E-Cores', m.eCores ? `${m.eBase} GHz Basis / bis ${m.eTurbo} GHz Turbo` : '–'],
      ['L1-Cache', 'je P-Core 80 KB, je E-Core 96 KB'], ['L2-Cache', m.l2], ['L3-Cache', `${m.l3} (gemeinsam)`],
      ['Leistung (Basis / max.)', `${m.pbp} / ${m.mtp}`], ['Integrierte Grafik', m.igpu || 'keine (F-Modell)'],
      ['RAM offiziell', m.mem], ['Sockel', 'LGA1700'],
    ];
    const sel = document.createElement('select');
    sel.innerHTML = Object.keys(DATA.cpuModels).map(k => `<option value="${k}" ${k === cpuModelKey ? 'selected' : ''}>${DATA.cpuModels[k].family} ${DATA.cpuModels[k].name}</option>`).join('');
    sel.onchange = () => { cpuModelKey = sel.value; partById.cpu.obj.userData.setModel(DATA.cpuModels[cpuModelKey]); select('cpu', false); refresh(); };
    const lab = document.createElement('label'); lab.className = 'cpu-pick'; lab.textContent = 'CPU wechseln: '; lab.appendChild(sel); extra.appendChild(lab);
  }
  if (id === 'ram' || id === 'ramslots') {
    const used = ['A1', 'A2', 'B1', 'B2'].map(n => `${n}: ${S['dimm' + n].occupant ? '●' : '○'}`).join('  ');
    const d = document.createElement('div'); d.className = 'mini-note'; d.textContent = 'Belegung – ' + used; extra.appendChild(d);
  }
  $('#specs-grid').innerHTML = specs.map(([k, v]) => `<div class="spec"><span>${k}</span><b>${v}</b></div>`).join('');
  // Aktionen für herausnehmbare Teile
  const acts = $('#inspector-actions'); acts.innerHTML = '';
  const ps = parts.filter(p => p.info === id);
  ps.forEach(p => {
    const b = document.createElement('button'); b.className = 'act-btn';
    const nm = ps.length > 1 ? ` (${p.label} ${p.id.slice(-1)})` : '';
    b.textContent = (p.slot ? '⬆ Entnehmen' : '⬇ Einsetzen') + nm;
    b.onclick = () => { toggle(p); setTimeout(() => select(id, false), 50); };
    acts.appendChild(b);
  });
  $('#inspector').classList.add('open');
  // Markierung
  const bx = new THREE.Box3();
  const meshes = [...board.pick, ...pickParts].filter(m => m.userData.id === id);
  meshes.forEach(m => bx.expandByObject(m));
  if (!bx.isEmpty()) {
    selBox.box.copy(bx).expandByScalar(0.15); selBox.material.color.set(cat.color); selBox.visible = true;
    if (focus) focusOn(bx);
  }
  document.querySelectorAll('.dock-item').forEach(d => d.classList.toggle('active', d.dataset.id === id));
}
function deselect() { selected = null; selBox.visible = false; $('#inspector').classList.remove('open'); document.querySelectorAll('.dock-item').forEach(d => d.classList.remove('active')); }
function focusOn(bx) {
  const c = bx.getCenter(new THREE.Vector3()); const size = bx.getSize(new THREE.Vector3()).length();
  const dist = THREE.MathUtils.clamp(size * 2.2, 20, 50);
  const dir = camera.position.clone().sub(controls.target).normalize();
  if (dir.y < 0.45) { dir.y = 0.45; dir.normalize(); }
  const fromT = controls.target.clone(), fromP = camera.position.clone();
  const toP = c.clone().add(dir.multiplyScalar(dist));
  tween(0.9, k => { const e = 1 - Math.pow(1 - k, 3); controls.target.lerpVectors(fromT, c, e); camera.position.lerpVectors(fromP, toP, e); });
}
$('#btn-close').onclick = deselect;
$('#btn-overview').onclick = () => { deselect(); const fT = controls.target.clone(), fP = camera.position.clone(); tween(1, k => { const e = 1 - Math.pow(1 - k, 3); controls.target.lerpVectors(fT, new THREE.Vector3(9, 0, 1.5), e); camera.position.lerpVectors(fP, new THREE.Vector3(6, 42, 38), e); }); };

// Bauteil-Leiste unten
{
  const ids = ['board', 'cpu', 'cooler', 'socket', 'ram', 'ramslots', 'vrm', 'chipset', 'gpu', 'pcie16', 'nvme', 'm2a', 'sata', 'bios', 'cmos', 'crystal', 'debugled', 'io', 'atx24', 'eps8', 'superio', 'fpanel'];
  const dock = $('#bottom-dock');
  ids.forEach(id => {
    const it = DATA.items[id]; const cat = DATA.categories[it.cat];
    const b = document.createElement('button'); b.className = 'dock-item'; b.dataset.id = id; b.style.setProperty('--c', cat.color);
    b.innerHTML = `<span class="dot"></span>${it.title.replace(/ \(.*\)$/, '').split(' – ')[0]}`;
    b.onclick = () => select(id);
    dock.appendChild(b);
  });
}

// ================================================================ Maus: Klicken, Ziehen, Doppelklick
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -5);
const LIFT = 5;
let drag = null, downAt = null;
const snapMarker = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 1), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, depthWrite: false }));
snapMarker.visible = false; scene.add(snapMarker);
const SNAP_SIZE = { cpu: [4.2, 5], cooler: [9, 9], ram: [0.9, 14], gpu: [9.5, 1.1], nvme: [8.2, 2.4], m2hs: [11.2, 2.6], bat: [2.4, 2.4], atx24: [1.4, 4.6], eps8: [2.1, 1.5] };

function setNDC(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function hitPartFull() { const h = ray.intersectObjects(pickParts, false)[0]; return h ? { p: partById[h.object.userData.part], point: h.point } : null; }
function hitPart() { return hitPartFull()?.p || null; }
function hitAny() { const h = ray.intersectObjects([...pickParts, ...board.pick], false)[0]; return h?.object.userData.id; }

renderer.domElement.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  setNDC(e); downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  const hit = hitPartFull(); const p = hit?.p;
  if (p && !p.moving) {
    const why = p.slot ? canRemove(p) : null;
    if (why) { toast(why, 'warn'); return; }
    const local = hit.point.clone().sub(p.obj.position).applyQuaternion(p.base.quat.clone().invert());
    drag = { p, started: false, local, from: p.slot };
    controls.enabled = false;
  }
});
renderer.domElement.addEventListener('pointermove', e => {
  setNDC(e);
  if (!drag) { container.classList.toggle('pointer-hover', !!hitPart()); return; }
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  if (!drag.started && moved < 6) return;
  const p = drag.p;
  if (!drag.started) {
    drag.started = true;
    if (p.slot) { S[p.slot].occupant = null; p.slot = null; if (p.type === 'cpu') socketTo(1); refresh(); }
  }
  const pt = new THREE.Vector3();
  if (!ray.ray.intersectPlane(dragPlane, pt)) return;
  p.base.quat.slerp(new THREE.Quaternion(), 0.25);
  const off = drag.local.clone().applyQuaternion(p.base.quat);
  const target = pt.sub(off);
  p.base.pos.lerp(new THREE.Vector3(target.x, LIFT - (p.type === 'gpu' ? 2 : 0), target.z), 0.6);
  // Einrasten prüfen
  drag.snap = null; let best = 3.2;
  for (const k of compatibleSlots(p)) {
    if (S[k].occupant) continue;
    const d = Math.hypot(S[k].pos.x - p.base.pos.x, S[k].pos.z - p.base.pos.z);
    if (d < best) { best = d; drag.snap = k; }
  }
  if (drag.snap) {
    const s = S[drag.snap], sz = SNAP_SIZE[p.type];
    const ok = !canInsert(p, drag.snap);
    snapMarker.material.color.set(ok ? 0x22c55e : 0xef4444);
    snapMarker.scale.set(sz[0], 1, sz[1]);
    snapMarker.position.set(s.pos.x + (p.type === 'nvme' ? -3.6 : p.type === 'm2hs' ? -4 : 0), 1.3, s.pos.z);
    snapMarker.visible = true;
  } else snapMarker.visible = false;
});
window.addEventListener('pointerup', e => {
  snapMarker.visible = false;
  if (!drag) {
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5 && e.target === renderer.domElement) { setNDC(e); const id = hitAny(); if (id) select(id, false); }
    downAt = null; return;
  }
  const { p, started, snap } = drag; drag = null; controls.enabled = true;
  if (!started) { select(p.info, false); return; }
  if (snap && !canInsert(p, snap)) { insertPart(p, snap); }
  else {
    if (snap) toast(canInsert(p, snap), 'warn');
    p.moving = true;
    movePart(p, p.tray.pos, p.tray.quat, 0.6, 0.5, () => { p.moving = false; refresh(); });
    if (p.type === 'cpu') socketTo(0);
  }
  refresh();
});
renderer.domElement.addEventListener('dblclick', e => { setNDC(e); const p = hitPart(); if (p) { toggle(p); setTimeout(() => select(p.info, false), 50); } });

// ================================================================ Systemcheck & POST-Simulation
function state() {
  const ram = ['A1', 'A2', 'B1', 'B2'].filter(n => S['dimm' + n].occupant);
  const m = DATA.cpuModels[cpuModelKey];
  const gpuSlot = partById.gpu.slot;
  const boot = ['m2a', 'm2p'].filter(k => S[k].occupant);
  return { ram, m, gpuSlot, boot, atx: !!S.atx24.occupant, eps: !!S.eps8.occupant, cpu: !!S.socket.occupant, cooler: !!S.cooler.occupant, bat: !!S.bat.occupant, hs: !!S.m2hs.occupant };
}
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
  if (s.gpuSlot) { vT = 'Grafikkarte in ' + S[s.gpuSlot].name; if (s.gpuSlot !== 'pcie16') { vS = 'warn'; vT += ' (nur x1!)'; } }
  else if (s.cpu && s.m.igpu) vT = 'integrierte Grafik (' + s.m.igpu + ')';
  else { vS = 'err'; vT = s.cpu ? 'keine – F-CPU ohne Grafik' : 'keine Grafikausgabe'; }
  out.push(['Grafikausgabe', vS, vT]);
  let bS = s.boot.length ? 'ok' : 'err', bT = s.boot.length ? s.boot.map(k => S[k].name).join(' + ') : 'kein Startlaufwerk';
  if (s.boot.includes('m2a') && !s.hs) { bS = 'warn'; bT += ' – ohne Kühler (Drosselung)'; }
  out.push(['Startlaufwerk', bS, bT]);
  out.push(['CMOS-Batterie', s.bat ? 'ok' : 'warn', s.bat ? 'eingesetzt' : 'fehlt – Uhrzeit und Einstellungen gehen verloren']);
  return out;
}
function refresh() {
  $('#check-list').innerHTML = checks().map(([n, st, t]) => `<li class="${st}"><span class="ico">${st === 'ok' ? '✓' : st === 'warn' ? '!' : '✕'}</span><div><b>${n}</b><small>${t}</small></div></li>`).join('');
  document.querySelectorAll('.act-btn').forEach(() => {});
}
const LEDS = board.debugLeds;
function led(name, on, color = 0xff2a2a) {
  const m = LEDS[name]; m.emissive.set(on ? color : 0x000000); m.emissiveIntensity = on ? 3 : 0;
  $(`#dbg-${name}`)?.classList.toggle('on', on);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
let running = false;
async function powerOn() {
  if (running) return;
  if (powered) { powerOff(); return; }
  running = true; $('#btn-power').disabled = true;
  const s = state(); const log = $('#post-log'); log.innerHTML = '';
  const say = (t, cls = '') => { const li = document.createElement('li'); li.className = cls; li.textContent = t; log.appendChild(li); };
  setStatus('Einschalttaster gedrückt …', 'busy');
  await sleep(500);
  if (!s.atx) { say('Nichts passiert: Das Board bekommt keinen Strom (24-Pin-Stecker fehlt).', 'err'); return endPost(false); }
  say('Netzteil an (PS_ON) → Power Good', 'ok'); setStatus('POST läuft …', 'busy');
  const steps = [
    ['CPU', !s.eps ? 'CPU-LED bleibt an: Die CPU bekommt keinen Strom (8-Pin fehlt).' : !s.cpu ? 'CPU-LED bleibt an: Kein Prozessor gefunden.' : null, 'Prozessor initialisiert, Firmware aus dem BIOS-Chip geladen'],
    ['DRAM', !s.ram.length ? 'DRAM-LED bleibt an: Kein Arbeitsspeicher gefunden (Piepton-Code).' : null, `Speichertraining OK: ${s.ram.length * 16} GB DDR5`],
    ['VGA', !s.gpuSlot && !s.m.igpu ? 'VGA-LED bleibt an: Keine Grafik – die F-CPU hat keine integrierte Grafik.' : null, s.gpuSlot ? 'Grafikkarte erkannt' : 'Integrierte Grafik aktiv'],
    ['BOOT', !s.boot.length ? 'BOOT-LED bleibt an: „Reboot and Select proper Boot device“' : null, 'Startlaufwerk gefunden (NVMe)'],
  ];
  for (const [name, err, okText] of steps) {
    led(name, true, 0xff2a2a); await sleep(700);
    if (name === 'CPU' && !err && !s.cooler) { say('CPU startet – aber ohne Kühler: Temperatur steigt sofort über 100 °C → Notabschaltung (THERMTRIP)!', 'err'); blink(name); return endPost(false); }
    if (err) { say(err, 'err'); blink(name); return endPost(false); }
    led(name, false); say(okText, 'ok');
  }
  if (!s.bat) say('Warnung: CMOS-Batterie fehlt – BIOS lädt Standardwerte, Uhrzeit ist falsch.', 'warn');
  if (s.ram.length && new Set(s.ram.map(n => n[0])).size === 1) say('Hinweis: RAM läuft nur im Single-Channel-Modus.', 'warn');
  say('POST erfolgreich → UEFI übergibt an den Bootloader. Das Betriebssystem wird in den RAM geladen.', 'ok');
  powered = true; endPost(true);
}
let blinkTimer = null;
function blink(name) { let on = true; clearInterval(blinkTimer); blinkTimer = setInterval(() => { on = !on; led(name, on); }, 350); }
function endPost(ok) {
  running = false; $('#btn-power').disabled = false;
  if (ok) { setStatus('SYSTEM AN · BCLK 100 MHz', 'on'); $('#btn-power').textContent = '⏻ PC ausschalten'; }
  else { setStatus('START FEHLGESCHLAGEN', 'err'); powered = true; $('#btn-power').textContent = '⏻ Ausschalten'; }
}
function powerOff() {
  clearInterval(blinkTimer); ['CPU', 'DRAM', 'VGA', 'BOOT'].forEach(n => led(n, false));
  powered = false; setStatus('SYSTEM AUS', ''); $('#btn-power').textContent = '⏻ PC einschalten (POST)'; $('#post-log').innerHTML = '';
}
function setStatus(t, cls) { $('#system-status-text').textContent = t; $('#power-led').className = 'status-led ' + cls; }
$('#btn-power').onclick = powerOn;

// ================================================================ Bedienleiste
let explode = 0, explodeTarget = 0;
const toggles = {
  explode: () => { explodeTarget = explodeTarget ? 0 : 1; return !!explodeTarget; },
  labels: () => labelRenderer.domElement.classList.toggle('hidden') === false,
  rotate: () => (controls.autoRotate = !controls.autoRotate),
  check: () => $('#check-panel').classList.toggle('open'),
};
document.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => b.classList.toggle('active', toggles[b.dataset.toggle]()));
$('#btn-reset').onclick = () => {
  if (powered) return toast('Erst den PC ausschalten!', 'warn');
  const order = ['atx24', 'eps8', 'bat', 'cpu', 'cooler', 'ram1', 'ram2', 'gpu', 'nvme1', 'm2hs'];
  const def = { atx24: 'atx24', eps8: 'eps8', bat: 'bat', cpu: 'socket', cooler: 'cooler', ram1: 'dimmA2', ram2: 'dimmB2', gpu: 'pcie16', nvme1: 'm2a', m2hs: 'm2hs' };
  // erst alles Falsch-Platzierte raus
  for (const p of parts) if (p.slot && def[p.id] !== p.slot) { S[p.slot].occupant = null; p.slot = null; p.base.pos.copy(p.tray.pos); p.base.quat.copy(p.tray.quat); }
  for (const id of order) { const p = partById[id]; if (!p.slot) { S[def[id]].occupant = id; p.slot = def[id]; p.base.pos.copy(S[def[id]].pos); p.base.quat.identity(); } }
  setSocketOpen(0); refresh(); toast('Alle Teile wieder eingebaut.', 'info');
};
$('#btn-strip').onclick = () => {
  if (powered) return toast('Erst den PC ausschalten!', 'warn');
  for (const p of parts) if (p.slot) { S[p.slot].occupant = null; p.slot = null; p.base.pos.copy(p.tray.pos); p.base.quat.copy(p.tray.quat); }
  refresh(); toast('Alle Teile liegen auf der Ablage.', 'info');
};
addEventListener('keydown', e => {
  if (e.target.tagName === 'SELECT') return;
  const k = e.key.toLowerCase();
  const map = { e: 'explode', l: 'labels', r: 'rotate', c: 'check' };
  if (map[k]) document.querySelector(`[data-toggle="${map[k]}"]`).click();
  if (k === 'escape') deselect();
  if (k === 'p') powerOn();
});

// ================================================================ Hinweise
let toastTimer;
function toast(msg, kind = 'info') {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show ' + kind;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3800);
}

// ================================================================ Render-Schleife
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight);
});
const timer = new THREE.Timer();
const tmpV = new THREE.Vector3();
function loop() {
  timer.update(); const dt = Math.min(timer.getDelta(), 0.05);
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.update(k);
    if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
  explode += (explodeTarget - explode) * Math.min(1, dt * 6);
  for (const p of parts) {
    tmpV.copy(p.base.pos); if (p.slot) tmpV.y += p.off * explode;
    p.obj.position.copy(tmpV); p.obj.quaternion.copy(p.base.quat);
  }
  if (powered && $('#system-status-text').textContent.startsWith('SYSTEM AN')) {
    if (partById.cooler.slot) partById.cooler.obj.userData.rotor.rotation.y += dt * 18;
    if (partById.gpu.slot) partById.gpu.obj.userData.fans.forEach(f => f.rotation.z += dt * 8);
  }
  if (selBox.visible && selected) {
    const bx = new THREE.Box3(); [...pickParts].filter(m => m.userData.id === selected).forEach(m => bx.expandByObject(m));
    if (!bx.isEmpty()) selBox.box.copy(bx).expandByScalar(0.15);
  }
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  requestAnimationFrame(loop);
}
refresh();
setStatus('SYSTEM AUS', '');
$('#loader').classList.add('done');
loop();
window.__app = { parts: partById, slots: S, select, toggle, powerOn, camera, controls };
