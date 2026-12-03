// Gehäuse-Modus: ATX-Gehäuse (liegend, Seitenteil offen), Abstandsbolzen, I/O-Blende, Netzteil,
// Slotblenden, Schrauben, Front-Panel-Kabel und Seitenteil.
// Koordinaten des Gehäuses = Koordinaten des Boards, wenn das Board eingebaut ist.
import * as THREE from 'three';
import { L, M, box, cyl } from './layout.js';

export const CASE_PARK = new THREE.Vector3(-54, 0, 0);
const RX = -12.95, FX = 15.4, TZ = -20.2, BZ = 26.6, YT = -0.82, YH = 17.2;
// Montagelöcher des Boards (Layout-Pixel) und Gewinde für andere Formate (Fallen!)
export const HOLES = [
  { px: [64, 44], board: true }, { px: [291, 339], board: true }, { px: [757, 500], board: true },
  { px: [60, 484], board: true }, { px: [64, 821], board: true }, { px: [612, 520], board: true },
  { px: [392, 705], board: false }, { px: [470, 250], board: false }, { px: [700, 860], board: false },
];
const SLOT_PY = [498, 559, 620, 680, 741, 802, 862];   // 7 Slotblenden, Index 1 = PCIEX16
const coverZ = (k) => L(0, SLOT_PY[k]).z + 1.3;

function screwMesh(len = 0.6, head = 0.32) {
  const g = new THREE.Group();
  const h = cyl(head, 0.16, M.steel, 20); h.position.y = 0.08; g.add(h);
  const x1 = box(head * 1.3, 0.05, 0.07, M.steelDark); x1.position.y = 0.17; g.add(x1);
  const x2 = box(0.07, 0.05, head * 1.3, M.steelDark); x2.position.y = 0.17; g.add(x2);
  const sh = cyl(head * 0.45, len, M.steelDark, 10); sh.position.y = -len / 2; g.add(sh);
  return g;
}
function ringMesh(r = 0.55, color = 0x22c55e) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 8, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthTest: false }));
  m.renderOrder = 10; return m;
}
function hitDisc(r = 0.7) {   // unsichtbare, große Klickfläche
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 16), new THREE.MeshBasicMaterial({ visible: false }));
}
function grilleTex(w = 512, h = 512, label = '') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#16181c'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#05060a';
  for (let y = 12; y < h; y += 16) for (let x = 12 + ((y / 16) % 2) * 8; x < w; x += 16) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  if (label) { g.fillStyle = '#e5e7eb'; g.font = 'bold 34px Calibri, sans-serif'; g.fillText(label, 24, h - 30); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function psuLabelTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#1a1c20'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#e5e7eb'; g.fillRect(40, 60, 432, 300);
  g.fillStyle = '#111'; g.font = 'bold 46px Calibri, sans-serif'; g.fillText('ATX POWER SUPPLY', 64, 120);
  g.font = '30px Calibri, sans-serif';
  ['650 W · 80 PLUS Gold', 'AC In: 230 V ~ 50 Hz', '+12 V  54 A', '+5 V  20 A   +3,3 V  20 A', '+5 VSB 3 A   −12 V 0,3 A'].forEach((t, i) => g.fillText(t, 64, 170 + i * 38));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function ioShieldTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#9ca3af'; g.fillRect(0, 0, 256, 1024);
  g.fillStyle = '#111';
  [[40, 40, 70, 120], [140, 40, 70, 120], [60, 200, 140, 70], [60, 320, 140, 60], [40, 430, 80, 140], [140, 430, 80, 140], [50, 640, 150, 110], [60, 820, 140, 150]].forEach(([x, y, w, h]) => g.fillRect(x, y, w, h));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createCase(scene, deps) {
  const g = new THREE.Group(); g.position.copy(CASE_PARK); g.visible = false; scene.add(g);
  const pick = [];
  const reg = (o, id) => { o.traverse(m => { if (m.isMesh) { m.userData.cid = id; pick.push(m); } }); return o; };
  const coat = new THREE.MeshStandardMaterial({ color: 0x22252b, metalness: 0.55, roughness: 0.55 });
  const coatIn = new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.5, roughness: 0.6 });
  const W = (w, h, d, x, y, z, mat = coat) => { const m = box(w, h, d, mat); m.position.set(x, y, z); g.add(m); return m; };
  const midY = (YT + YH) / 2, hY = YH - YT;

  // ---- Gehäuse-Körper
  const body = new THREE.Group(); g.add(body);
  const tray = box(FX - RX + 0.6, 0.12, BZ - TZ + 0.6, coatIn); tray.position.set((RX + FX) / 2, YT - 0.06, (TZ + BZ) / 2); body.add(tray);
  const cut = box(7, 0.13, 7, new THREE.MeshStandardMaterial({ color: 0x0a0b0d })); const sc = L(291, 225); cut.position.set(sc.x + 2.5, YT - 0.05, sc.z); body.add(cut);
  // Rückwand mit Aussparung für I/O-Blende und Slotblenden
  const io0 = L(22, 30).z - 0.2, io1 = L(22, 480).z + 0.2;
  const rw = (y0, y1, z0, z1) => { const m = box(0.3, y1 - y0, z1 - z0, coat); m.position.set(RX - 0.15, (y0 + y1) / 2, (z0 + z1) / 2); body.add(m); };
  rw(YT, YH, TZ - 0.3, io0); rw(4.9, YH, io0, io1); rw(YT, -0.1, io0, io1);
  const slot0 = coverZ(0) - 1.05, slot1 = coverZ(6) + 1.05;
  rw(YT, YH, io1, slot0); rw(YT, 0.6, slot0, slot1); rw(13.3, YH, slot0, slot1); rw(YT, YH, slot1, BZ + 0.3);
  // Hecklüfter
  const fanT = grilleTex(512, 512); const rf = new THREE.Mesh(new THREE.BoxGeometry(0.31, 11, 11), [new THREE.MeshStandardMaterial({ map: fanT }), coat, coat, coat, coat, coat]); rf.position.set(RX - 0.1, 10.8, -7.5); body.add(rf);
  const rfan = new THREE.Group(); rfan.position.set(RX + 1.4, 10.8, -7.5); body.add(rfan);
  const fr = box(2.5, 11.6, 11.6, M.plastic); rfan.add(fr);
  const rot = new THREE.Group(); rot.position.x = 0.1; rfan.add(rot);
  for (let i = 0; i < 7; i++) { const b = box(0.2, 4.6, 1.6, M.plasticGrey); b.position.y = 2.6; const h = new THREE.Group(); h.rotation.x = i / 7 * Math.PI * 2; b.rotation.y = 0.5; h.add(b); rot.add(h); }
  fr.material = new THREE.MeshStandardMaterial({ color: 0x0c0d10, transparent: true, opacity: 0.35 });
  // Front-, Ober-, Unterwand
  W(0.3, hY, BZ - TZ + 0.6, FX + 0.15, midY, (TZ + BZ) / 2);
  W(FX - RX, hY, 0.3, (RX + FX) / 2, midY, TZ - 0.15);
  W(FX - RX, hY, 0.3, (RX + FX) / 2, midY, BZ + 0.15);
  const topFan = new THREE.Mesh(new THREE.PlaneGeometry(24, 13), new THREE.MeshStandardMaterial({ map: grilleTex(1024, 512) })); topFan.rotation.y = 0; topFan.position.set(1, 8, TZ + 0.01); g.add(topFan);
  // Frontpanel außen (Taster, USB)
  const fp = W(0.4, 9, 4, FX + 0.5, 8, -16);
  const btn = cyl(0.9, 0.3, new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.8, roughness: 0.3 }), 24); btn.rotation.z = Math.PI / 2; btn.position.set(FX + 0.8, 10.5, -16); g.add(btn);
  const pled = cyl(0.18, 0.1, new THREE.MeshStandardMaterial({ color: 0x0a2a14, emissive: 0x000000 })); pled.rotation.z = Math.PI / 2; pled.position.set(FX + 0.75, 8.6, -16); g.add(pled);
  [6.3, 5.0].forEach(y => { const u = box(0.1, 0.5, 1.3, M.plastic); u.position.set(FX + 0.75, y, -16); g.add(u); });
  // Netzteil-Abdeckung (niedrige Kante)
  W(FX - RX - 13.6, 5, 0.25, (RX + 13.6 + FX) / 2, YT + 2.5, 16.9, coatIn);
  reg(body, 'case'); [fp, btn].forEach(o => reg(o, 'case'));
  const caseLabel = new THREE.Group(); g.add(caseLabel);

  // ---- Abstandsbolzen + Board-Schrauben
  const holes = HOLES.map((h, i) => {
    const p = L(...h.px);
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 16), new THREE.MeshStandardMaterial({ color: 0x050506 })); mark.position.set(p.x, YT + 0.01, p.z); g.add(mark);
    const so = new THREE.Group(); so.position.set(p.x, YT, p.z); g.add(so);
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.64, 6), M.brass); hex.position.y = 0.32; hex.castShadow = true; so.add(hex);
    so.visible = false;
    const hitH = hitDisc(0.75); hitH.position.set(p.x, YT + 0.3, p.z); g.add(hitH); hitH.userData.cid = 'hole:' + i; pick.push(hitH);
    hex.userData.cid = 'hole:' + i; pick.push(hex);
    const ringH = ringMesh(0.6, 0xfacc15); ringH.rotation.x = Math.PI / 2; ringH.position.set(p.x, YT + 0.05, p.z); g.add(ringH);
    const sc = screwMesh(0.5, 0.36); sc.position.set(p.x, 0.0, p.z); sc.visible = false; g.add(sc); sc.traverse(m => { if (m.isMesh) { m.userData.cid = 'bscrew:' + i; pick.push(m); } });
    const hitB = hitDisc(0.75); hitB.position.set(p.x, 0.15, p.z); g.add(hitB); hitB.userData.cid = 'bscrew:' + i; pick.push(hitB);
    const ringB = ringMesh(0.55); ringB.rotation.x = Math.PI / 2; ringB.position.set(p.x, 0.12, p.z); g.add(ringB);
    return { ...h, p, so, ringH, sc, ringB, hitH, hitB };
  });

  // ---- Slotblenden
  const covers = SLOT_PY.map((py, k) => {
    const c = new THREE.Group(); c.position.set(RX - 0.05, 0, coverZ(k)); g.add(c);
    const plate = box(0.08, 12.4, 1.8, M.steel); plate.position.y = 6.9; c.add(plate);
    for (let i = 0; i < 6; i++) { const s = box(0.1, 1.2, 0.25, M.steelDark); s.position.set(0, 2.5 + i * 1.6, 0); c.add(s); }
    const sc = screwMesh(0.4, 0.3); sc.position.set(0.25, 13.1, 0); c.add(sc);
    reg(c, 'cover:' + k);
    return { k, g: c, home: c.position.clone() };
  });
  const gpuScrews = SLOT_PY.map((py, k) => {
    const sc = screwMesh(0.4, 0.3); sc.position.set(RX + 0.2, 13.1, coverZ(k)); sc.visible = false; g.add(sc);
    sc.traverse(m => { if (m.isMesh) { m.userData.cid = 'gscrew:' + k; pick.push(m); } });
    const hit = hitDisc(0.8); hit.position.set(RX + 0.2, 13.2, coverZ(k)); g.add(hit); hit.userData.cid = 'gscrew:' + k; pick.push(hit);
    const ring = ringMesh(0.55); ring.rotation.x = Math.PI / 2; ring.position.set(RX + 0.2, 13.25, coverZ(k)); g.add(ring);
    return { k, sc, ring, hit };
  });

  // ---- I/O-Blende
  const io = new THREE.Group(); g.add(io);
  const ioPlate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.6, io1 - io0 - 0.3), [new THREE.MeshStandardMaterial({ map: ioShieldTex(), metalness: 0.6, roughness: 0.4 }), M.steel, M.steel, M.steel, M.steel, M.steel]);
  io.add(ioPlate); reg(io, 'ioshield');
  const ioIn = { pos: new THREE.Vector3(RX - 0.1, 2.3, (io0 + io1) / 2), rot: new THREE.Euler(0, 0, 0) };
  const ioOut = { pos: new THREE.Vector3(RX - 9, YT - 0.35 + 0.03, -6), rot: new THREE.Euler(0, 0, Math.PI / 2) };

  // ---- Netzteil
  const psu = new THREE.Group(); g.add(psu);
  const psuBox = new THREE.Mesh(new THREE.BoxGeometry(14, 15, 8.6), [new THREE.MeshStandardMaterial({ map: grilleTex(512, 512, 'I / O   230V'), metalness: 0.4, roughness: 0.5 }), coat, new THREE.MeshStandardMaterial({ map: psuLabelTex() }), coat, coat, coat]);
  psuBox.castShadow = psuBox.receiveShadow = true; psu.add(psuBox);
  const sw = box(0.3, 1.0, 0.6, new THREE.MeshStandardMaterial({ color: 0x111111 })); sw.position.set(-7.1, -4, 2.5); psu.add(sw);
  const cables = cyl(1.0, 2.0, M.plastic, 12); cables.rotation.z = Math.PI / 2; cables.position.set(7.8, 4, -2); psu.add(cables);
  reg(psu, 'psu');
  const psuIn = new THREE.Vector3(RX + 7.1, YT + 7.5, BZ - 4.45);
  const psuOut = new THREE.Vector3(RX + 6, YT - 0.35 + 7.5, BZ + 12);
  const psuScrews = [[1.5, 18.6], [13.5, 18.6], [1.5, 25.2], [13.5, 25.2]].map(([y, z]) => {
    const s = screwMesh(0.5, 0.32); s.rotation.z = Math.PI / 2; s.position.set(RX - 0.35, y, z); s.visible = false; g.add(s); return s;
  });

  // ---- Seitenteil (Glas)
  const side = new THREE.Mesh(new THREE.BoxGeometry(FX - RX + 0.6, 0.4, BZ - TZ + 0.6), new THREE.MeshStandardMaterial({ color: 0x8fb4d8, transparent: true, opacity: 0.16, metalness: 0.2, roughness: 0.05, depthWrite: false }));
  side.position.set((RX + FX) / 2, YH + 0.2, (TZ + BZ) / 2); side.visible = false; g.add(side);

  // ---- Kabel (Front-Panel, Netzteil)
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.7 });
  const cableGrp = new THREE.Group(); g.add(cableGrp);
  function tube(points, r = 0.25, mat = cableMat) {
    const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 48, r, 8), mat); m.castShadow = true; cableGrp.add(m);
  }

  // ---- Zustand
  const st = { on: false, inCase: false, io: false, psu: false, psuScrews: 0, standoff: HOLES.map(() => false), bscrew: HOLES.map(() => false), cover: SLOT_PY.map(() => true), gscrew: {}, fp: false, side: false };
  const tweens = [];
  const tween = (dur, upd, done) => tweens.push({ t: 0, dur, upd, done });
  let actx = null;
  function sound(kind) {
    if (!deps.sound()) return;
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      const t0 = actx.currentTime + 0.02, n = kind === 'screw' ? 6 : 1;
      for (let i = 0; i < n; i++) {
        const o = actx.createOscillator(), gg = actx.createGain();
        o.type = 'triangle'; o.frequency.value = kind === 'screw' ? 2200 + i * 60 : 420;
        const t = t0 + i * 0.09; gg.gain.setValueAtTime(0.0, t); gg.gain.linearRampToValueAtTime(kind === 'screw' ? 0.03 : 0.08, t + 0.005); gg.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'screw' ? 0.05 : 0.18));
        o.connect(gg).connect(actx.destination); o.start(t); o.stop(t + 0.2);
      }
    } catch (e) { }
  }
  function animScrew(obj, axis = 'y', inward = true, done) {
    const home = obj.position.clone(); const dir = axis === 'y' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(-1, 0, 0);
    obj.visible = true; sound('screw');
    tween(0.7, k => { const e = inward ? k : 1 - k; obj.position.copy(home).addScaledVector(dir, (1 - e) * 0.7); if (axis === 'y') obj.rotation.y = e * Math.PI * 6; else obj.rotation.x = e * Math.PI * 6; },
      () => { obj.position.copy(home); if (!inward) obj.visible = false; done && done(); });
  }

  // ---- Darstellung aktualisieren
  function sync() {
    holes.forEach((h, i) => {
      h.so.visible = st.standoff[i];
      h.ringH.visible = st.on && !st.inCase && !st.standoff[i];
      h.ringH.material.color.set(0xfacc15);
      h.sc.visible = st.inCase && st.bscrew[i];
      h.ringB.visible = st.inCase && st.standoff[i] && !st.bscrew[i] && h.board;
      h.hitB.visible = st.inCase; h.hitH.visible = !st.inCase;
    });
    covers.forEach((c, i) => { c.g.visible = st.cover[i]; });
    const gc = st.inCase ? deps.gpuCovers() : [];
    gpuScrews.forEach(s => { const on = gc.includes(s.k); s.sc.visible = on && !!st.gscrew[s.k]; s.ring.visible = on && !st.gscrew[s.k]; s.hit.visible = on; });
    io.position.copy(st.io ? ioIn.pos : ioOut.pos); io.rotation.copy(st.io ? ioIn.rot : ioOut.rot);
    if (!psu.userData.moving) psu.position.copy(st.psu ? psuIn : psuOut);
    psuScrews.forEach((s, i) => s.visible = st.psu && i < st.psuScrews);
    side.visible = st.side;
    // Kabel
    cableGrp.clear();
    if (st.inCase && st.fp) { const f = deps.slotPos('fpanel'); if (f) tube([[FX - 0.3, 9, -16], [FX - 2, 4, -10], [f.x + 3, 1.6, f.z + 3], [f.x, 0.6, f.z]], 0.22); }
    if (st.psu) {
      const a = deps.plugPos('atx24'), e = deps.plugPos('eps8');
      if (a) tube([[RX + 12, 7, 17.5], [10, 4, 14], [a.x + 2.5, 3.2, a.z + 4], [a.x, 2.2, a.z]], 0.55);
      if (e) tube([[RX + 2, 9, 17.5], [RX + 1.5, 9, 0], [e.x - 2, 4.5, e.z + 2], [e.x, 2.2, e.z]], 0.4);
    }
  }

  // ---- Klick-Logik
  const need = (cond, msg) => { if (!cond) { deps.toast(msg, 'warn'); return false; } return true; };
  function click(cid) {
    if (!st.on) return false;
    if (deps.isPowered()) { deps.toast('Erst den PC ausschalten!', 'warn'); return true; }
    const [kind, idxS] = cid.split(':'); const i = +idxS;
    if (kind !== 'case' && kind !== 'psu' && kind !== 'ioshield' && st.side) { deps.toast('Erst das Seitenteil abnehmen.', 'warn'); return true; }
    if (kind === 'hole') {
      if (!need(!st.inCase, 'Abstandsbolzen setzt man, bevor das Mainboard im Gehäuse liegt.')) return true;
      st.standoff[i] = !st.standoff[i];
      deps.act(`Abstandsbolzen ${st.standoff[i] ? 'gesetzt' : 'entfernt'} (Gewinde ${i + 1}${HOLES[i].board ? '' : ' – ohne Montageloch im Board'})`);
      sound('click'); sync(); deps.onChange(); return true;
    }
    if (kind === 'bscrew') {
      if (!need(st.inCase, 'Das Mainboard liegt noch nicht im Gehäuse.')) return true;
      if (!need(HOLES[i].board, 'Hier hat das Mainboard kein Montageloch.')) return true;
      if (!need(st.standoff[i], 'Unter diesem Montageloch sitzt kein Abstandsbolzen – die Schraube greift nicht.')) return true;
      const on = !st.bscrew[i]; st.bscrew[i] = on; holes[i].ringB.visible = false;
      animScrew(holes[i].sc, 'y', on, () => { sync(); deps.onChange(); });
      deps.act(`Mainboard-Schraube ${i + 1} ${on ? 'festgezogen' : 'gelöst'}`); return true;
    }
    if (kind === 'cover') {
      if (deps.gpuCovers().includes(i)) { deps.toast('Hier sitzt das Slotblech der Grafikkarte.', 'warn'); return true; }
      st.cover[i] = !st.cover[i]; sound('click');
      deps.act(`Slotblende ${i + 1} ${st.cover[i] ? 'eingesetzt' : 'entfernt'}`); sync(); deps.onChange(); return true;
    }
    if (kind === 'gscrew') {
      const s = gpuScrews.find(x => x.k === i); const on = !st.gscrew[i]; st.gscrew[i] = on; s.ring.visible = false;
      animScrew(s.sc, 'y', on, () => { sync(); deps.onChange(); });
      deps.act(`Schraube am Slotblech der Grafikkarte ${on ? 'festgezogen' : 'gelöst'}`); return true;
    }
    return false;   // case/psu/ioshield → Info-Fenster
  }
  function installPSU(on) {
    if (on === st.psu) return;
    if (deps.isPowered()) return deps.toast('Erst den PC ausschalten!', 'warn');
    if (!on && (st.psuScrews || deps.cablesIn())) return deps.toast(st.psuScrews ? 'Erst die 4 Schrauben an der Rückwand lösen.' : 'Erst die Stromkabel vom Mainboard abziehen.', 'warn');
    if (st.side) return deps.toast('Erst das Seitenteil abnehmen.', 'warn');
    const a = psu.position.clone(), b = on ? psuIn : psuOut; psu.userData.moving = true;
    tween(1.0, k => { const e = k * k * (3 - 2 * k); psu.position.lerpVectors(a, b, e); psu.position.y += Math.sin(k * Math.PI) * 6; }, () => { psu.userData.moving = false; st.psu = on; sync(); deps.onChange(); });
    deps.act(on ? 'Netzteil ins Gehäuse gesetzt' : 'Netzteil ausgebaut');
  }
  function screwPSU(on) {
    if (!st.psu) return deps.toast('Erst das Netzteil einsetzen.', 'warn');
    let n = 0;
    const step = () => {
      if (n >= 4) { deps.act(on ? 'Netzteil mit 4 Schrauben befestigt' : 'Netzteil-Schrauben gelöst'); sync(); deps.onChange(); return; }
      const s = psuScrews[on ? n : 3 - n]; n++;
      st.psuScrews = on ? n : 4 - n;
      animScrew(s, 'x', on, step);
    };
    step();
  }
  function setIO(on) {
    if (on === st.io) return;
    if (!on && st.inCase) return deps.toast('Die I/O-Blende kommt nur raus, wenn das Mainboard ausgebaut ist.', 'warn');
    const a = io.position.clone(), b = on ? ioIn.pos : ioOut.pos, ra = io.rotation.z, rb = on ? 0 : Math.PI / 2;
    tween(0.8, k => { io.position.lerpVectors(a, b, k); io.position.y += Math.sin(k * Math.PI) * 5; io.rotation.z = ra + (rb - ra) * k; }, () => { st.io = on; sync(); deps.onChange(); });
    sound('click'); deps.act(on ? 'I/O-Blende eingedrückt' : 'I/O-Blende entfernt');
  }
  function setSide(on) {
    if (on === st.side) return;
    if (on && !st.inCase) return deps.toast('Zuerst alles einbauen – das Seitenteil kommt zum Schluss.', 'warn');
    st.side = on; sound('click'); sync(); deps.onChange(); deps.act(on ? 'Seitenteil montiert (2 Rändelschrauben)' : 'Seitenteil abgenommen');
  }
  function setFP(on) {
    if (!st.inCase) return deps.toast('Das Mainboard muss im Gehäuse sein.', 'warn');
    st.fp = on; sync(); deps.onChange(); deps.act(on ? 'Front-Panel-Kabel an F_PANEL angeschlossen' : 'Front-Panel-Kabel abgezogen');
  }

  function update(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) { const t = tweens[i]; t.t += dt; const k = Math.min(1, t.t / t.dur); t.upd(k); if (k >= 1) { tweens.splice(i, 1); t.done && t.done(); } }
    if (g.visible && deps.isPowered()) rot.rotation.x += dt * 14;
    pled.material.emissive.set(deps.isPowered() && st.fp ? 0x22ff55 : 0x000000); pled.material.emissiveIntensity = 2;
  }
  function reset(cfg = {}) {
    Object.assign(st, { inCase: false, io: false, psu: false, psuScrews: 0, standoff: HOLES.map(() => false), bscrew: HOLES.map(() => false), cover: SLOT_PY.map(() => true), gscrew: {}, fp: false, side: false }, structuredClone(cfg));
    g.position.copy(st.inCase ? new THREE.Vector3() : CASE_PARK); psu.userData.moving = false; sync();
  }
  function setOn(v) { st.on = v; g.visible = v; sync(); }
  const boardHoleIdx = HOLES.map((h, i) => i).filter(i => HOLES[i].board);
  const info = () => ({
    standoffsOk: boardHoleIdx.every(i => st.standoff[i]), wrongStandoff: HOLES.some((h, i) => !h.board && st.standoff[i]),
    boardScrews: boardHoleIdx.filter(i => st.bscrew[i]).length, boardScrewsMax: boardHoleIdx.length,
    gpuScrewed: (() => { const c = deps.gpuCovers(); return c.length > 0 && c.every(k => st.gscrew[k]); })(), psuReady: st.psu && st.psuScrews === 4,
  });
  return { group: g, pick, st, sync, click, update, reset, setOn, installPSU, screwPSU, setIO, setSide, setFP, info, sound, RX };
}
