// Gehäuse-Modus: ATX-Gehäuse (liegend, Seitenteil offen), Abstandsbolzen, I/O-Blende, Netzteil,
// Slotblenden, Schrauben, Front-Panel-Kabel und Seitenteil.
// Koordinaten des Gehäuses = Koordinaten des Boards, wenn das Board eingebaut ist.
import * as THREE from 'three';
import { L, M, box, cyl, HOLE_PX } from './layout.js';

export const CASE_PARK = new THREE.Vector3(-54, 0, 0);
const RX = -12.95, FX = 15.4, TZ = -20.2, BZ = 26.6, YT = -0.82, YH = 17.2;
// Montagelöcher des Boards (Layout-Pixel) und Gewinde für andere Formate (Fallen!)
export const HOLES = [
  ...HOLE_PX.map(px => ({ px, board: true })),
  { px: [392, 705], board: false }, { px: [470, 250], board: false }, { px: [700, 860], board: false },
];
const SLOT_PY = [498, 559, 620, 680, 741, 802, 862];   // 7 Slotblenden, Index 1 = PCIEX16
// Slotblende k liegt auf der Bauteilseite der Karte in Slot k (Platine an der Oberkante der Blende)
const coverZ = (k) => L(0, SLOT_PY[k]).z + 1.0;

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
// I/O-Blende: Blech mit Prägung, Öffnungen genau dort, wo das Board seine Anschlüsse hat (Alpha = Loch)
function ioShieldTex(holes, W, H) {
  const sc = 64, c = document.createElement('canvas'); c.width = Math.round(W * sc); c.height = Math.round(H * sc); const g = c.getContext('2d');
  g.fillStyle = '#a8adb4'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(6, 6, c.width - 12, c.height - 12);
  g.globalCompositeOperation = 'destination-out';
  for (const h of holes) {   // u0..u1 / y0..y1 in Blech-Einheiten (u von links, y von unten)
    const x = h.u0 * sc, y = (H - h.y1) * sc, w = (h.u1 - h.u0) * sc, hh = (h.y1 - h.y0) * sc;
    g.fillRect(x, y, w, hh);
  }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(40,44,52,.9)'; g.lineWidth = 4;
  for (const h of holes) g.strokeRect(h.u0 * sc - 2, (H - h.y1) * sc - 2, (h.u1 - h.u0) * sc + 4, (h.y1 - h.y0) * sc + 4);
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
  rfan.visible = false;   // ersetzt durch die Lüfterplätze unten
  // Front-, Ober-, Unterwand
  W(0.3, hY, BZ - TZ + 0.6, FX + 0.15, midY, (TZ + BZ) / 2);
  W(FX - RX, hY, 0.3, (RX + FX) / 2, midY, TZ - 0.15);
  W(FX - RX, hY, 0.3, (RX + FX) / 2, midY, BZ + 0.15);
  const topFan = new THREE.Mesh(new THREE.PlaneGeometry(24, 13), new THREE.MeshStandardMaterial({ map: grilleTex(1024, 512) })); topFan.rotation.y = 0; topFan.position.set(1, 8, TZ + 0.01); g.add(topFan);
  // Frontpanel außen (Taster, USB)
  const fp = W(0.4, 9, 4, FX + 0.5, 8, -16);
  const btn = cyl(0.9, 0.3, new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.8, roughness: 0.3 }), 24); btn.rotation.z = Math.PI / 2; btn.position.set(FX + 0.8, 10.5, -16); g.add(btn);
  { const sym = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 24, Math.PI * 1.6), new THREE.MeshBasicMaterial({ color: 0x1f2937 })); sym.rotation.set(0, Math.PI / 2, Math.PI * 0.7); sym.position.set(FX + 0.96, 10.5, -16); g.add(sym);
    const bar = box(0.02, 0.45, 0.1, new THREE.MeshBasicMaterial({ color: 0x1f2937 })); bar.position.set(FX + 0.96, 10.75, -16); g.add(bar); }
  // Reset-Taster (klein, versenkt)
  const rbtn = cyl(0.36, 0.25, new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.3, roughness: 0.5 }), 20); rbtn.rotation.z = Math.PI / 2; rbtn.position.set(FX + 0.75, 7.6, -16); g.add(rbtn);
  const pressAnim = (m) => { const x0 = m.position.x; tween(0.25, k => { m.position.x = x0 - Math.sin(k * Math.PI) * 0.18; }, () => { m.position.x = x0; }); };
  const pled = cyl(0.18, 0.1, new THREE.MeshStandardMaterial({ color: 0x0a2a14, emissive: 0x000000 })); pled.rotation.z = Math.PI / 2; pled.position.set(FX + 0.75, 8.6, -16); g.add(pled);
  [6.3, 5.0].forEach(y => { const u = box(0.1, 0.5, 1.3, M.plastic); u.position.set(FX + 0.75, y, -16); g.add(u); });
  // Netzteil-Abdeckung (niedrige Kante)
  W(FX - RX - 13.6, 5, 0.25, (RX + 13.6 + FX) / 2, YT + 2.5, 16.9, coatIn);
  reg(body, 'case'); reg(fp, 'case'); reg(btn, 'pwrbtn'); reg(rbtn, 'rstbtn');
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
    const fold = box(0.7, 0.08, 1.8, M.steel); fold.position.set(0.33, 13.06, 0); c.add(fold);   // oben umgebogen, mit Schraube
    const sc = screwMesh(0.4, 0.3); sc.position.set(0.3, 13.1, 0); c.add(sc);
    reg(c, 'cover:' + k);
    return { k, g: c, home: c.position.clone() };
  });
  const gpuScrews = SLOT_PY.map((py, k) => {
    const sc = screwMesh(0.4, 0.3); sc.position.set(RX + 0.25, 13.1, coverZ(k)); sc.visible = false; g.add(sc);
    sc.traverse(m => { if (m.isMesh) { m.userData.cid = 'gscrew:' + k; pick.push(m); } });
    const hit = hitDisc(0.8); hit.position.set(RX + 0.2, 13.2, coverZ(k)); g.add(hit); hit.userData.cid = 'gscrew:' + k; pick.push(hit);
    const ring = ringMesh(0.55); ring.rotation.x = Math.PI / 2; ring.position.set(RX + 0.2, 13.25, coverZ(k)); g.add(ring);
    return { k, sc, ring, hit };
  });

  // ---- I/O-Blende
  const io = new THREE.Group(); g.add(io);
  const ioW = io1 - io0 - 0.3, ioH = 4.6, ioZc = (io0 + io1) / 2;
  // Öffnungen aus den echten Anschluss-Positionen des Boards (Weltkoordinaten bei eingebautem Board)
  const ioHoles = (deps.ioPorts?.() || []).map(b => ({ u0: (b.z0 - (ioZc - ioW / 2)) - 0.08, u1: (b.z1 - (ioZc - ioW / 2)) + 0.08, y0: Math.max(0.12, b.y0 - 2.3 + ioH / 2 + 0.1), y1: Math.min(ioH - 0.12, b.y1 - 2.3 + ioH / 2 + 0.08) }))
    .map(h => ({ ...h, u0: Math.max(0.12, h.u0), u1: Math.min(ioW - 0.12, h.u1) })).filter(h => h.u1 > h.u0 && h.y1 > h.y0);
  const ioTex = ioShieldTex(ioHoles, ioW, ioH);
  const ioPlate = new THREE.Mesh(new THREE.PlaneGeometry(ioW, ioH), new THREE.MeshStandardMaterial({ map: ioTex, metalness: 0.6, roughness: 0.45, alphaTest: 0.5, side: THREE.DoubleSide }));
  ioPlate.rotation.y = -Math.PI / 2;   // Ebene zeigt nach außen (−x); u läuft mit +z
  io.add(ioPlate);
  const ioRim = box(0.5, 0.06, ioW, M.steel); ioRim.position.set(0.25, ioH / 2, 0); io.add(ioRim);   // umlaufender Rand (Rastfedern)
  const ioRim2 = ioRim.clone(); ioRim2.position.y = -ioH / 2; io.add(ioRim2);
  reg(io, 'ioshield');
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
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 48, r, 8), mat); m.castShadow = true; cableGrp.add(m); return m;
  }
  const fanCableMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.8 });
  const gpuRing = ringMesh(0.6); gpuRing.rotation.x = Math.PI / 2; gpuRing.visible = false; g.add(gpuRing);
  const gpuHit = hitDisc(0.9); gpuHit.userData.cid = 'gpupow'; gpuHit.visible = false; g.add(gpuHit); pick.push(gpuHit);
  // PCIe-Stecker (8-Pin) des Netzteilkabels: Gehäuse mit Rastnase, kurze Adern zum Kabelbündel
  const pciePlug = new THREE.Group(); pciePlug.visible = false; g.add(pciePlug);
  { const hs = box(2.0, 1.3, 0.95, M.plastic); hs.position.y = 0.65; pciePlug.add(hs);
    const lt = box(0.5, 0.9, 0.22, M.plastic); lt.position.set(0, 0.75, 0.58); pciePlug.add(lt);
    for (let i = 0; i < 8; i++) { const x = -0.72 + (i % 4) * 0.48, z = i < 4 ? -0.22 : 0.22;
      const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, 1.25, z), new THREE.Vector3(x * 0.8, 1.6, z * 0.8), new THREE.Vector3(x * 0.2, 1.95, z * 0.2)]), 8, 0.08, 6), new THREE.MeshStandardMaterial({ color: i < 4 ? 0xf5d000 : 0x151515, roughness: 0.6 }));
      pciePlug.add(w); } }
  pciePlug.traverse(m => { if (m.isMesh) { m.userData.cid = 'gpupow'; pick.push(m); } });


  // ---- Lüfterplätze (Front oben/unten, Heck, Deckel). n = Richtung nach innen
  const FAN_SLOTS = {
    front1: { name: 'Front oben', pos: new THREE.Vector3(FX - 1.5, 8.6, -9.5), n: new THREE.Vector3(-1, 0, 0) },
    front2: { name: 'Front unten', pos: new THREE.Vector3(FX - 1.5, 8.6, 3.5), n: new THREE.Vector3(-1, 0, 0) },
    rear: { name: 'Heck', pos: new THREE.Vector3(RX + 1.5, 10.8, -7.5), n: new THREE.Vector3(1, 0, 0) },
    top: { name: 'Deckel', pos: new THREE.Vector3(-1, 9.5, TZ + 1.5), n: new THREE.Vector3(0, 0, 1) },
  };
  const fanObjs = {};
  const arrowMatIn = new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), arrowMatOut = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  for (const [k, d] of Object.entries(FAN_SLOTS)) {
    const grp = new THREE.Group(); grp.position.copy(d.pos); grp.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.n); g.add(grp);
    const frame = box(2.4, 11.6, 11.6, new THREE.MeshStandardMaterial({ color: 0x0c0d10, transparent: true, opacity: 0.45 })); grp.add(frame);
    const rotor = new THREE.Group(); grp.add(rotor);
    for (let i = 0; i < 7; i++) { const b = box(0.2, 4.6, 1.6, M.plasticGrey); b.position.y = 2.6; const h = new THREE.Group(); h.rotation.x = i / 7 * Math.PI * 2; b.rotation.y = 0.5; h.add(b); rotor.add(h); }
    const hub = cyl(1.3, 0.6, M.plastic, 20); hub.rotation.z = Math.PI / 2; rotor.add(hub);
    const arrow = new THREE.Group(); grp.add(arrow);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 4, 10), arrowMatIn); shaft.rotation.z = Math.PI / 2; shaft.position.x = 2.2; arrow.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2, 14), arrowMatIn); head.rotation.z = -Math.PI / 2; head.position.x = 5; arrow.add(head);
    // Platzhalter bleibt am Einbauplatz, der Lüfter selbst liegt ausgebaut auf der Matte
    const ghost = new THREE.Mesh(new THREE.BoxGeometry(2.4, 11.6, 11.6), new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.35 })); ghost.position.copy(d.pos); ghost.quaternion.copy(grp.quaternion); g.add(ghost);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.25, 6, 40), M.plastic); ring.rotation.y = Math.PI / 2; grp.add(ring);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 12), new THREE.MeshBasicMaterial({ visible: false })); grp.add(hit); hit.userData.cid = 'fan:' + k; pick.push(hit);
    fanObjs[k] = { grp, frame, rotor, arrow, shaft, head, ghost, hit, ring, slotQ: grp.quaternion.clone() };
  }
  // Ablage der ausgebauten Lüfter: flach auf der Matte, feste Weltposition (zwischen Gehäuse und Board)
  const FAN_MAT = { front1: [-31, -15], front2: [-31, -1.5], rear: [-31, 12], top: [-31, 25.5] };
  const flatQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0));
  const fanOut = k => new THREE.Vector3(FAN_MAT[k][0] - g.position.x, -1.2 + 1.2 - g.position.y, FAN_MAT[k][1] - g.position.z);
  const FAN_DEF = { front1: 'in', front2: 'in', rear: 'out', top: 'out' };

  // ---- Durchführungen (Gummitüllen) im Mainboard-Träger für das Kabelmanagement
  const GX = 13.8;
  [-13, -3, 7].forEach(z => { const t = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 5), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 1 })); t.position.set(GX, YT + 0.02, z); g.add(t); });
  { const t = new THREE.Mesh(new THREE.BoxGeometry(5, 0.16, 1.2), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 1 })); t.position.set(RX + 4, YT + 0.02, TZ + 1.4); g.add(t); }

  // ---- Luftstrom-Partikel
  const AIR_N = 180;
  const airMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }), AIR_N);
  airMesh.frustumCulled = false; airMesh.visible = false; airMesh.renderOrder = 30; g.add(airMesh);
  const cold = new THREE.Color(0x38bdf8), hot = new THREE.Color(0xef4444), tmpC = new THREE.Color();
  for (let i = 0; i < AIR_N; i++) airMesh.setColorAt(i, cold);
  let airPaths = [], airT = 0;

  // ---- Zustand
const FRESH = () => ({ inCase: false, io: false, psu: false, psuScrews: 0, standoff: HOLES.map(() => false), bscrew: HOLES.map(() => false), cover: SLOT_PY.map(() => true), gscrew: {}, fp: false, side: false,
    gpuPower: false, fans: { front1: null, front2: null, rear: 'out', top: null }, route: { atx24: 'front', eps8: 'front', pcie: 'front', fp: 'front', fan: 'front' }, air: false });
  const st = { on: false, ...FRESH() };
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
    if (!io.userData.moving) { io.position.copy(st.io ? ioIn.pos : ioOut.pos); io.rotation.copy(st.io ? ioIn.rot : ioOut.rot); }
    if (!psu.userData.moving) psu.position.copy(st.psu ? psuIn : psuOut);
    psuScrews.forEach((s, i) => s.visible = st.psu && i < st.psuScrews);
    side.visible = st.side;
    // Lüfter
    for (const [k, o] of Object.entries(fanObjs)) {
      const d = st.fans[k];
      o.frame.visible = true; o.ghost.visible = !d && st.on && !st.side;
      if (!o.grp.userData.moving) { if (d) { o.grp.position.copy(FAN_SLOTS[k].pos); o.grp.quaternion.copy(o.slotQ); } else { o.grp.position.copy(fanOut(k)); o.grp.quaternion.copy(flatQ); } }
      o.arrow.visible = !!d && (st.air || !st.side);
      o.arrow.rotation.set(0, d === 'out' ? Math.PI : 0, 0); o.arrow.position.x = d === 'out' ? -1 : 1;
      o.shaft.material = o.head.material = d === 'out' ? arrowMatOut : arrowMatIn;
    }
    // Kabel
    cableGrp.clear();
    for (let i = pick.length - 1; i >= 0; i--) if (pick[i].userData.cable) pick.splice(i, 1);
    const cab = (key, pts, r, mat = cableMat) => {
      const m = tube(pts, r, mat); m.userData.cid = 'cable:' + key; m.userData.cable = true; pick.push(m);
    };
    const back = (key) => st.route[key] === 'back';
    const viaGrommet = (start, c, r, key, mat) => {
      const gz = Math.max(-15, Math.min(10, c.z));
      cab(key, [start, [start[0], YT - 1.3, start[2]], [GX, YT - 1.3, gz], [GX, YT + 0.4, gz], [GX - 1.5, 1.6, gz], [c.x + 1, 2.4, c.z], [c.x, 2.2, c.z]], r, mat);
    };
    if (st.inCase && st.fp) {
      const f = deps.slotPos('fpanel');
      if (f) back('fp') ? viaGrommet([FX - 0.3, 9, -16], { x: f.x, z: f.z }, 0.22, 'fp') : cab('fp', [[FX - 0.3, 9, -16], [FX - 2, 4, -10], [f.x + 3, 1.6, f.z + 3], [f.x, 0.6, f.z]], 0.22);
    }
    if (st.psu) {
      const a = deps.plugPos('atx24'), e = deps.plugPos('eps8');
      if (a) back('atx24') ? viaGrommet([RX + 12, 7, 17.5], a, 0.55, 'atx24') : cab('atx24', [[RX + 12, 7, 17.5], [10, 4, 14], [a.x + 2.5, 3.2, a.z + 4], [a.x, 2.2, a.z]], 0.55);
      if (e) back('eps8') ? cab('eps8', [[RX + 2, 7, 17.5], [RX + 2, YT - 1.3, 17.5], [RX + 4, YT - 1.3, TZ + 1.4], [RX + 4, YT + 0.4, TZ + 1.4], [e.x - 1, 3.5, e.z - 1.5], [e.x, 2.2, e.z]], 0.4)
        : cab('eps8', [[RX + 2, 9, 17.5], [RX + 1.5, 9, 0], [e.x - 2, 4.5, e.z + 2], [e.x, 2.2, e.z]], 0.4);
      const gp = st.gpuPower && deps.gpuPlug();
      if (gp) {
        const top = gp.y + 1.9;   // Kabel endet über dem gesteckten Stecker
        if (back('pcie')) {   // hinter dem Träger zur Tülle, unter dem Frontlüfter heraus, an der Kartenrückseite hoch, dann quer und von oben auf den Stecker
          const gz = Math.max(-15, Math.min(10, gp.z)), rz = gp.z - 1.6, ux = Math.min(11.9, gp.x + 4.5), H = top + 1.4;
          cab('pcie', [[RX + 10, 6, 17.5], [RX + 10, YT - 1.3, 17.5], [GX, YT - 1.3, gz], [GX, YT + 0.4, gz], [GX - 0.8, 1.3, gz], [ux, 1.6, rz], [ux, H - 1, rz], [ux - 0.6, H, rz], [gp.x + 0.8, H, gp.z], [gp.x, top + 0.6, gp.z], [gp.x, top, gp.z]], 0.42); }
        else cab('pcie', [[RX + 10, 6, 17.5], [gp.x + 1, top + 3, gp.z + 4], [gp.x, top + 0.6, gp.z], [gp.x, top, gp.z]], 0.42);
      }
    }
    const fanList = Object.entries(st.fans).filter(([, d]) => d);
    if (st.inCase && fanList.length) {
      const hdr = deps.fanHeader();
      for (const [k] of fanList) {
        const p = FAN_SLOTS[k].pos, start = [p.x + (k === 'rear' ? 1.3 : k.startsWith('front') ? -1.3 : 0), p.y - 5.5, p.z + (k === 'top' ? 1.3 : 0)];
        if (back('fan')) cab('fan', [start, [start[0], YT - 1.3, start[2]], [GX, YT - 1.3, hdr.z], [GX, YT + 0.4, hdr.z], [hdr.x, 1.2, hdr.z]], 0.16, fanCableMat);
        else if (k === 'rear' || k === 'top') {   // Heck/Deckel: an der Board-Oberkante entlang, nicht quer über RAM und CPU
          const ez = -16.6;
          cab('fan', [start, [start[0] + 0.3, 1.2, ez + 0.6], [start[0] + 1.2, 0.5, ez], [hdr.x + 0.6, 0.5, ez], [hdr.x + 0.6, 0.9, hdr.z - 1.2], [hdr.x, 1.2, hdr.z]], 0.16, fanCableMat);
        } else cab('fan', [start, [(start[0] + hdr.x) / 2, 4, (start[2] + hdr.z) / 2], [hdr.x, 1.2, hdr.z]], 0.16, fanCableMat);
      }
    }
    // GPU-Stromanschluss: Klickpunkt
    const gpp = deps.gpuPlug();
    gpuRing.visible = !!gpp && st.inCase && st.psu && !st.gpuPower && !st.side; gpuHit.visible = !!gpp && st.inCase && st.psu && !st.side;
    if (gpp) { gpuRing.position.set(gpp.x, gpp.y + 0.3, gpp.z); gpuHit.position.set(gpp.x, gpp.y + 0.3, gpp.z); pciePlug.position.copy(gpp); }
    pciePlug.visible = !!gpp && st.inCase && st.psu && st.gpuPower;
    buildAir();
  }
  // ---- Klick-Logik
  const CABLE_NAME = { atx24: '24-Pin', eps8: '8-Pin CPU', pcie: 'PCIe zur Grafikkarte', fp: 'Front-Panel', fan: 'Lüfter' };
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
    if (kind === 'fan') {
      const k = idxS, cur = st.fans[k];
      if (cur == null) { moveFan(k, true); return true; }   // liegt auf der Matte → einbauen
      const next = cur === 'in' ? 'out' : 'in';   // eingebaut → Richtung umdrehen (ausbauen: herausziehen)
      st.fans[k] = next; sound('click');
      deps.act(`Lüfter ${FAN_SLOTS[k].name}: ${next === 'in' ? 'saugt Luft ins Gehäuse (Zuluft)' : 'bläst Luft hinaus (Abluft)'} – umgedreht`);
      sync(); deps.onChange(); return true;
    }
    if (kind === 'cable') {
      const k = idxS; st.route[k] = st.route[k] === 'back' ? 'front' : 'back'; sound('click');
      deps.act(`Kabel (${CABLE_NAME[k]}) ${st.route[k] === 'back' ? 'hinter den Mainboard-Träger verlegt' : 'direkt durchs Gehäuse verlegt'}`);
      sync(); deps.onChange(); return true;
    }
    if (kind === 'gpupow') {
      if (!need(st.psu, 'Erst das Netzteil einbauen.')) return true;
      st.gpuPower = !st.gpuPower; sound('click');
      deps.act(st.gpuPower ? 'PCIe-Stromkabel (8-Pin) an die Grafikkarte angeschlossen' : 'PCIe-Stromkabel von der Grafikkarte abgezogen');
      sync(); deps.onChange(); return true;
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
    if (on && st.inCase) return deps.toast('Die I/O-Blende muss vor dem Mainboard eingesetzt werden – erst das Mainboard ausbauen.', 'warn');
    if (!on && st.inCase) return deps.toast('Die I/O-Blende kommt nur raus, wenn das Mainboard ausgebaut ist.', 'warn');
    const a = io.position.clone(), b = on ? ioIn.pos : ioOut.pos, ra = io.rotation.z, rb = on ? 0 : Math.PI / 2;
    io.userData.moving = true;
    tween(0.8, k => { io.position.lerpVectors(a, b, k); io.position.y += Math.sin(k * Math.PI) * 5; io.rotation.z = ra + (rb - ra) * k; }, () => { io.userData.moving = false; st.io = on; sync(); deps.onChange(); });
    sound('click'); deps.act(on ? 'I/O-Blende eingedrückt' : 'I/O-Blende entfernt');
  }
  // ---- Netzteil und I/O-Blende mit der Maus/dem Finger hineinschieben
  const ghostMat = () => new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.5, depthTest: false });
  const psuGhost = new THREE.Mesh(new THREE.BoxGeometry(14, 15, 8.6), ghostMat()); psuGhost.position.copy(psuIn); psuGhost.visible = false; psuGhost.renderOrder = 9; g.add(psuGhost);
  const ioGhost = new THREE.Mesh(new THREE.BoxGeometry(0.2, ioH, ioW), ghostMat()); ioGhost.position.copy(ioIn.pos); ioGhost.visible = false; ioGhost.renderOrder = 9; g.add(ioGhost);
  const DRAGS = {
    psu: { obj: psu, inPos: psuIn, outPos: psuOut, snap: 5, lift: YH - YT + 1, ghost: psuGhost, has: () => st.psu, set: v => { st.psu = v; }, name: v => v ? 'Netzteil ins Gehäuse geschoben' : 'Netzteil ausgebaut' },
    ioshield: { obj: io, inPos: ioIn.pos, outPos: ioOut.pos, snap: 3.5, lift: YH - 4, ghost: ioGhost, has: () => st.io, set: v => { st.io = v; }, name: v => v ? 'I/O-Blende eingedrückt' : 'I/O-Blende entfernt' },
  };
  for (const k of Object.keys(FAN_SLOTS)) {
    const o = fanObjs[k];
    DRAGS['fan:' + k] = { obj: o.grp, inPos: FAN_SLOTS[k].pos, get outPos() { return fanOut(k); }, snap: 5, lift: YH - YT + 2, ghost: o.ghost, fan: k, qIn: o.slotQ, qOut: flatQ,
      has: () => !!st.fans[k], set: v => { st.fans[k] = v ? (st.fans[k] || FAN_DEF[k]) : null; },
      name: v => v ? `Lüfter ${FAN_SLOTS[k].name} eingebaut (${FAN_DEF[k] === 'in' ? 'Zuluft' : 'Abluft'})` : `Lüfter ${FAN_SLOTS[k].name} ausgebaut` };
  }
  // Lüfter per Klick ein-/ausbauen (mit Flug-Animation)
  function moveFan(k, on) {
    const D = DRAGS['fan:' + k], o = D.obj, a = o.position.clone(), b = on ? D.inPos.clone() : D.outPos, qa = o.quaternion.clone(), qb = on ? D.qIn : D.qOut;
    o.userData.moving = true; sound('click');
    tween(0.8, k2 => { o.position.lerpVectors(a, b, k2); o.position.y += Math.sin(k2 * Math.PI) * 8; o.quaternion.slerpQuaternions(qa, qb, k2); }, () => { o.userData.moving = false; D.set(on); sync(); deps.onChange(); });
    deps.act(D.name(on));
  }
  let cd = null;
  function dragStart(id) {
    const D = DRAGS[id]; if (!D || !st.on) return false;
    if (deps.isPowered()) { deps.toast('Erst den PC ausschalten!', 'warn'); return false; }
    if (st.side) { deps.toast('Erst das Seitenteil abnehmen.', 'warn'); return false; }
    if (id === 'psu' && st.psu && (st.psuScrews || deps.cablesIn())) { deps.toast(st.psuScrews ? 'Erst die 4 Schrauben an der Rückwand lösen.' : 'Erst die Stromkabel vom Mainboard abziehen.', 'warn'); return false; }
    if (id.startsWith('fan:') && st.fans[id.slice(4)] == null && !D.obj.visible) return false;
    if (id === 'ioshield' && st.inCase) { deps.toast(st.io ? 'Die I/O-Blende kommt nur raus, wenn das Mainboard ausgebaut ist.' : 'Die I/O-Blende muss vor dem Mainboard eingesetzt werden – erst das Mainboard ausbauen.', 'warn'); return false; }
    cd = { id, D, near: D.has() }; D.obj.userData.moving = true; D.ghost.visible = true; return true;
  }
  function dragMove(pt) {
    if (!cd) return;
    const D = cd.D, dx = pt.x - D.inPos.x, dz = pt.z - D.inPos.z, d = Math.hypot(dx, dz);
    cd.near = d < D.snap;
    const e = Math.min(1, Math.max(0, (d - 0.5) / (D.snap * 1.4)));   // 0 = am Ziel, 1 = weit weg (angehoben)
    const k = cd.near ? 0.5 : 0;   // in Zielnähe sanft einrasten
    D.obj.position.set(pt.x + (D.inPos.x - pt.x) * k, D.inPos.y + e * e * (3 - 2 * e) * D.lift, pt.z + (D.inPos.z - pt.z) * k);
    if (cd.id === 'ioshield') D.obj.rotation.set(0, 0, e * Math.PI / 2);
    if (D.fan) D.obj.quaternion.slerpQuaternions(D.qIn, D.qOut, e);
    D.ghost.material.color.set(cd.near ? 0x22c55e : 0x38bdf8);
  }
  function dragEnd() {
    if (!cd) return; const { id, D, near } = cd; cd = null; D.ghost.visible = false;
    const was = D.has();
    const to = near ? D.inPos : D.outPos, rz = id === 'ioshield' && !near ? Math.PI / 2 : 0;
    const a = D.obj.position.clone(), r0 = D.obj.rotation.z, qa = D.obj.quaternion.clone(), qb = D.fan ? (near ? D.qIn : D.qOut) : null;
    tween(0.45, k => { const e = k * k * (3 - 2 * k); D.obj.position.lerpVectors(a, to, e); if (qb) D.obj.quaternion.slerpQuaternions(qa, qb, e); else if (id === 'ioshield') D.obj.rotation.z = r0 + (rz - r0) * e; }, () => {
      D.obj.userData.moving = false; D.set(near); sync(); deps.onChange();
    });
    if (near !== was) { sound('click'); deps.act(D.name(near)); }
  }
  function press(which) { pressAnim(which === 'reset' ? rbtn : btn); sound('click'); }

  function setSide(on) {
    if (on === st.side) return;
    if (on && !st.inCase) return deps.toast('Zuerst alles einbauen – das Seitenteil kommt zum Schluss.', 'warn');
    st.side = on; sound('click'); sync(); deps.onChange(); deps.act(on ? 'Seitenteil montiert (2 Rändelschrauben)' : 'Seitenteil abgenommen');
  }
  function setFP(on) {
    if (!st.inCase) return deps.toast('Das Mainboard muss im Gehäuse sein.', 'warn');
    st.fp = on; sync(); deps.onChange(); deps.act(on ? 'Front-Panel-Kabel an F_PANEL angeschlossen' : 'Front-Panel-Kabel abgezogen');
  }


  // ---- Luftstrom bewerten und darstellen
  function cablesPresent() {
    const out = [];
    if (st.inCase && st.fp) out.push('fp');
    if (st.psu && deps.plugPos('atx24')) out.push('atx24');
    if (st.psu && deps.plugPos('eps8')) out.push('eps8');
    if (st.psu && st.gpuPower && deps.gpuPlug()) out.push('pcie');
    if (st.inCase && Object.values(st.fans).some(Boolean)) out.push('fan');
    return out;
  }
  function airflow() {
    const list = Object.entries(st.fans).filter(([, d]) => d);
    const intake = list.filter(([, d]) => d === 'in'), exhaust = list.filter(([, d]) => d === 'out');
    const wrong = list.filter(([k, d]) => (k.startsWith('front') && d === 'out') || ((k === 'rear' || k === 'top') && d === 'in'));
    let level, text, dT;
    if (!list.length) { level = 'schlecht'; dT = 20; text = 'Keine Gehäuselüfter: Die warme Luft staut sich im Gehäuse.'; }
    else if (!intake.length) { level = 'mittel'; dT = 9; text = 'Nur Abluft (Unterdruck): Frische Luft kommt nur durch Ritzen nach – mit viel Staub.'; }
    else if (!exhaust.length) { level = 'mittel'; dT = 9; text = 'Nur Zuluft (Überdruck): Die warme Luft kommt schlecht aus dem Gehäuse heraus.'; }
    else if (wrong.length === list.length) { level = 'mittel'; dT = 7; text = 'Luftstrom verkehrt herum: Hinten wird die warme Abluft von Netzteil und Grafikkarte wieder angesaugt.'; }
    else if (wrong.length) { level = 'schlecht'; dT = 12; text = 'Lüfter arbeiten gegeneinander: Ein Teil der Luft dreht im Kreis (Luft-Kurzschluss).'; }
    else { level = 'gut'; dT = 0; text = 'Guter Luftstrom: vorne kühle Luft hinein, hinten bzw. oben warme Luft hinaus.'; }
    const cables = cablesPresent(), messy = cables.filter(k => st.route[k] !== 'back');
    const tidy = messy.length === 0;
    if (!tidy) { dT += 2 + messy.length; text += ` ${messy.length} Kabel ${messy.length === 1 ? 'liegt' : 'liegen'} quer im Luftweg und ${messy.length === 1 ? 'bremst' : 'bremsen'} die Strömung.`; }
    if (st.inCase && !st.side) text += ' Hinweis: Ohne Seitenteil gibt es keinen gerichteten Luftstrom.';
    const cpu = 64 + dT, gpu = deps.gpuPlug() ? 68 + Math.round(dT * 1.2) : null;
    return { level, text, dT, tidy, messy: messy.length, cables: cables.length, cpu, gpu, throttle: cpu >= 90 || (gpu != null && gpu >= 88), fans: list.length };
  }
  function buildAir() {
    airMesh.visible = st.air && g.visible;
    airPaths = [];
    if (!st.air) return;
    const list = Object.entries(st.fans).filter(([, d]) => d);
    const ins = list.filter(([, d]) => d === 'in').map(([k]) => k), outs = list.filter(([, d]) => d === 'out').map(([k]) => k);
    const hotSpot = new THREE.Vector3(-2, 8, -4), gpuSpot = new THREE.Vector3(0, 7, 6);
    const P = (k, out) => FAN_SLOTS[k].pos.clone().addScaledVector(FAN_SLOTS[k].n, out ? -4 : 1.5);
    const messy = !airflow().tidy;
    const mk = (pts, heat, stall) => { const c = new THREE.CatmullRomCurve3(pts); airPaths.push({ curve: c, speed: 0.35 / Math.max(1, c.getLength() / 30), heat, stall }); };
    if (ins.length && outs.length) for (const a of ins) for (const b of outs) {
      const mid = (a.startsWith('front') && b === 'top') ? hotSpot : (FAN_SLOTS[a].pos.z > 0 ? gpuSpot : hotSpot);
      const wob = messy ? new THREE.Vector3(0, 3, 0) : new THREE.Vector3();
      mk([P(a, true), P(a, false), mid.clone().add(wob), P(b, false), P(b, true)], 1.2, false);
    }
    else if (ins.length) for (const a of ins) mk([P(a, true), P(a, false), hotSpot], 1.6, true);
    else if (outs.length) for (const b of outs) mk([hotSpot, P(b, false), P(b, true)], 1.0, false);
  }
  function setAir(v) { st.air = v; sync(); }

  function update(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) { const t = tweens[i]; t.t += dt; const k = Math.min(1, t.t / t.dur); t.upd(k); if (k >= 1) { tweens.splice(i, 1); t.done && t.done(); } }
    for (const [k, o] of Object.entries(fanObjs)) if (!st.fans[k] && !o.grp.userData.moving) o.grp.position.copy(fanOut(k));   // Ablage bleibt an ihrer Weltposition, auch wenn das Gehäuse wandert
    if (g.visible && deps.isPowered()) for (const [k, o] of Object.entries(fanObjs)) if (st.fans[k]) o.rotor.rotation.x += dt * (st.fans[k] === 'in' ? 14 : -14);
    if (airMesh.visible && airPaths.length) {
      airT += dt * (deps.isPowered() ? 1 : 0.6);
      const m4 = new THREE.Matrix4(), v = new THREE.Vector3(); let i = 0;
      const per = Math.floor(AIR_N / airPaths.length);
      for (const p of airPaths) for (let j = 0; j < per && i < AIR_N; j++, i++) {
        let u = ((airT * p.speed + j / per) % 1);
        if (p.stall) u = u * 0.75;
        p.curve.getPointAt(u, v); m4.makeTranslation(v.x, v.y, v.z); airMesh.setMatrixAt(i, m4);
        tmpC.copy(cold).lerp(hot, Math.min(1, u * p.heat)); airMesh.setColorAt(i, tmpC);
      }
      for (; i < AIR_N; i++) { m4.makeTranslation(0, -999, 0); airMesh.setMatrixAt(i, m4); }
      airMesh.instanceMatrix.needsUpdate = true; airMesh.instanceColor.needsUpdate = true;
    }
    pled.material.emissive.set(deps.isPowered() && st.fp ? 0x22ff55 : 0x000000); pled.material.emissiveIntensity = 2;
  }
  function reset(cfg = {}) {
    const c = structuredClone(cfg); const f = FRESH();
    Object.assign(st, f, c, { fans: { ...f.fans, ...(c.fans || {}) }, route: { ...f.route, ...(c.route || {}) } });
    g.position.copy(st.inCase ? new THREE.Vector3() : CASE_PARK); psu.userData.moving = false; sync();
  }
  function setOn(v) { st.on = v; g.visible = v; sync(); }
  const boardHoleIdx = HOLES.map((h, i) => i).filter(i => HOLES[i].board);
  const info = () => ({
    standoffsOk: boardHoleIdx.every(i => st.standoff[i]), wrongStandoff: HOLES.some((h, i) => !h.board && st.standoff[i]),
    boardScrews: boardHoleIdx.filter(i => st.bscrew[i]).length, boardScrewsMax: boardHoleIdx.length,
    gpuScrewed: (() => { const c = deps.gpuCovers(); return c.length > 0 && c.every(k => st.gscrew[k]); })(), psuReady: st.psu && st.psuScrews === 4,
    gpuPower: !!st.gpuPower, air: airflow(),
  });
  return { group: g, pick, st, sync, click, update, reset, setOn, installPSU, screwPSU, setIO, setSide, setFP, info, sound, RX, YT, setAir, FAN_SLOTS, CABLE_NAME, dragStart, dragMove, dragEnd, get dragging() { return !!cd; }, press };
}
