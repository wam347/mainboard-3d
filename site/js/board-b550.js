// Vergleichsboard: GIGABYTE B550 GAMING X V2 (AMD Sockel AM4, DDR4)
// Koordinaten aus dem Layoutplan des Handbuchs (Bild-Pixel: Platine x 50–854, y 86–1090).
// Sie werden in das Pixelsystem des B760 umgerechnet, damit L()/R() aus layout.js weiter gelten.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { BOARD, L, M, box, cyl, texTopBox, texFaceBox, rng, HOLE_PX } from './layout.js';
import { pcbTexture, chipTexture, heatsinkTexture, portFaceTexture, socketHolesTexture, pgaSocketTexture } from './textures.js';
import { cap, chip, portFaceSata } from './board.js';

// Bild-Pixel (B550-Layout) -> Layout-Pixel (B760-System)
const X0 = 50, X1 = 854, Y0 = 86, Y1 = 1090;
export const P = (x, y) => [22 + (x - X0) * 756 / (X1 - X0), 18 + (y - Y0) * 902 / (Y1 - Y0)];
const PR = (x0, y0, x1, y1) => [...P(x0, y0), ...P(x1, y1)];
const LP = (x, y) => L(...P(x, y));
const RP = (x0, y0, x1, y1) => { const a = LP(x0, y0), b = LP(x1, y1); return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: Math.abs(b.x - a.x), d: Math.abs(b.z - a.z) }; };

const FPb = {
  vrmL: [150, 175, 330, 470], vrmT: [330, 120, 565, 215], socket: [385, 300, 565, 480],
  eps: [220, 92, 283, 122], atx: [800, 293, 840, 475],
  dimmA1: [642, 145, 662, 598], dimmA2: [670, 145, 690, 598], dimmB1: [700, 145, 720, 598], dimmB2: [730, 145, 750, 598],
  pcie16: [190, 673, 500, 700], pcie1_1: [190, 745, 275, 768], pcie1_2: [190, 805, 275, 830], pciex2: [190, 878, 500, 903], pcie1_3: [190, 1050, 275, 1075],
  m2a: [163, 595, 535, 650], m2b: [163, 930, 535, 990], chipset: [600, 770, 705, 870], sata01: [820, 487, 850, 598], sata23: [805, 885, 855, 942],
  bat: [320, 797, 376, 853], io: [48, 105, 140, 600], cpufan: [600, 122, 642, 162],
  fpanel: [700, 1055, 790, 1082], fu32: [505, 1055, 592, 1082], superio: [708, 975, 772, 1030],
};

export function buildBoardB550(scene) {
  const root = new THREE.Group();
  root.name = 'board';
  const pick = [], labels = [], slots = {}, pinMatrices = [];
  const reg = (obj, id) => { obj.traverse(o => { if (o.isMesh) { o.userData.id = id; pick.push(o); } }); return obj; };
  const lab = (id, text, cat, x, y, z) => labels.push({ id, text, cat, pos: new THREE.Vector3(x, y, z) });
  const r = rng(550);

  // ---------------- Siebdruck
  const silk = { holes: HOLE_PX, outlines: [], texts: [] };
  const T = (text, x, y, size = 9, extra = {}) => { const [px, py] = P(x, y); silk.texts.push({ text, x: px, y: py, size, ...extra }); };
  const V = -Math.PI / 2;
  Object.values(FPb).forEach(f => { const q = PR(...f); silk.outlines.push([q[0] - 2, q[1] - 2, q[2] + 2, q[3] + 2]); });
  T('ATX_12V', 290, 100, 8); T('SYS_FAN1', 168, 135, 7); T('CPU_FAN', 560, 126, 7.5); T('CPU_OPT', 560, 152, 7);
  T('D_LED2', 724, 118, 6.5); T('LED_C2', 776, 118, 6.5); T('ATX', 810, 282, 9);
  ['DDR4_A1', 'DDR4_A2', 'DDR4_B1', 'DDR4_B2'].forEach((t, i) => T(t, 650 + i * 29.5, 660, 7, { rot: V }));
  T('Socket AM4', 450, 228, 9, { align: 'center' });
  T('B550 GAMING X V2', 380, 720, 15, { bold: true, align: 'center' });
  T('GIGABYTE', 380, 760, 12, { bold: true, align: 'center' });
  T('PCIEX16', 192, 666, 8); T('PCIEX1_1', 192, 740, 8); T('PCIEX1_2', 192, 800, 8); T('PCIEX2', 192, 872, 8); T('PCIEX1_3', 192, 1044, 8);
  T('M2A_CPU', 545, 650, 7, { rot: V }); T('M2B_SB', 545, 985, 7, { rot: V });
  ['110', '80', '60', '42'].forEach((t, i) => { T(t, [175, 275, 338, 400][i], 628, 7); T(t, [175, 275, 338, 400][i], 962, 7); });
  T('SATA3 1 0', 803, 545, 7, { rot: V }); T('SATA3 2 3', 790, 875, 7);
  T('M_BIOS', 282, 568, 7); T('BAT', 348, 865, 7, { align: 'center' }); T('CLR_CMOS', 752, 1042, 6);
  T('LED_CPU', 165, 528, 6.5); T('SYS_FAN2', 190, 593, 6.5); T('SYS_FAN3', 275, 1090, 6.5);
  T('F_AUDIO', 108, 1048, 6.5); T('D_LED1', 168, 1092, 6); T('LED_C1', 212, 1050, 6); T('TPM', 325, 1092, 6.5);
  T('F_USB2', 368, 1092, 6.5); T('F_USB1', 425, 1092, 6.5); T('F_U32', 532, 1095, 7); T('F_U32C', 612, 1046, 6.5); T('F_PANEL', 725, 1095, 7);
  T('CODEC', 85, 885, 7); T('iTE Super I/O', 716, 1040, 6.5); T('Realtek GbE LAN', 70, 718, 6); T('AMD B550', 653, 880, 7, { align: 'center' });
  T('KB_MS_USB', 58, 168, 5.5); T('DVI', 58, 305, 6); T('HDMI', 58, 372, 6); T('U32', 58, 434, 6); T('QFLASH_PLUS', 72, 470, 5.5); T('U32G2_LAN', 58, 548, 5.5); T('AUDIO', 58, 604, 6);
  T('REV 1.0', 62, 1080, 6); T('Supports AMD Ryzen 3000/4000G/5000 series', 588, 420, 6.5, { rot: V, align: 'center' });

  const footprints = Object.values(FPb).map(f => PR(...f)).concat([PR(100, 1055, 480, 1080), PR(560, 1045, 660, 1070), PR(250, 550, 290, 580), PR(90, 885, 130, 925), PR(90, 670, 130, 710)]);

  // ---------------- Platine
  const pcbTex = pcbTexture(footprints, silk);
  const edge = new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.7 });
  const top = new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.58, metalness: 0.08 });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w, BOARD.t, BOARD.h), [edge, edge, top, edge, edge, edge]);
  pcb.position.y = -BOARD.t / 2; pcb.receiveShadow = true; pcb.castShadow = true;
  root.add(reg(pcb, 'board'));
  // Montagelöcher (ATX-Norm: gleiche Positionen wie beim B760)
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xd9c38a, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide });
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  for (const [x, y] of silk.holes) {
    const p = L(x, y);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.42, 32), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.004, p.z); root.add(ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), holeMat); hole.rotation.x = -Math.PI / 2; hole.position.set(p.x, 0.005, p.z); root.add(hole);
  }

  // ---------------- VRM 10+3 Phasen mit vergrößerten Kühlkörpern
  const vrm = new THREE.Group();
  {
    const st = { stripes: [[-50, 30, '#7d838a'], [-10, 12, '#5f646b'], [16, 6, '#9aa0a6']] };
    const a = RP(...FPb.vrmL);
    const hL = texTopBox(a.w, 3.4, a.d, M.heatsink, heatsinkTexture(256, 512, { sx: 0.5, sy: 0.5, ...st }), { metalness: 0.7, roughness: 0.4 });
    hL.position.set(a.x, 1.7 + 0.35, a.z); vrm.add(hL);
    for (let i = 0; i < 7; i++) { const f = box(0.08, 2.6, a.d - 0.6, M.heatsinkGrey); f.position.set(a.x - a.w / 2 + 0.5 + i * (a.w - 1) / 6, 3.75, a.z); f.scale.y = 0.12; vrm.add(f); }
    const b = RP(...FPb.vrmT);
    const hT = texTopBox(b.w, 2.6, b.d, M.heatsink, heatsinkTexture(512, 192, { sx: 0.6, sy: 0.5, text: 'GAMING', textSize: 40, tx: 0.55, ty: 0.55, ...st }), { metalness: 0.7, roughness: 0.4 });
    hT.position.set(b.x, 1.3 + 0.35, b.z); vrm.add(hT);
    [[a.x, a.z, a.w, a.d], [b.x, b.z, b.w, b.d]].forEach(([x, z, w, d]) => { const p = box(w - 0.4, 0.35, d - 0.4, M.plasticGrey); p.position.set(x, 0.175, z); vrm.add(p); });
    const chokeGeo = new RoundedBoxGeometry(0.62, 0.55, 0.62, 2, 0.06);
    const chokeTop = new THREE.MeshStandardMaterial({ map: chipTexture(['R22'], { bg: '#5b5e63', fg: '#e7e7e7', dot: false }), roughness: 0.55, metalness: 0.3 });
    const placeChoke = (x, y) => { const p = LP(x, y); const c = new THREE.Mesh(chokeGeo, [M.choke, M.choke, chokeTop, M.choke, M.choke, M.choke]); c.castShadow = c.receiveShadow = true; c.position.set(p.x, 0.28, p.z); vrm.add(c); };
    for (let i = 0; i < 8; i++) placeChoke(345, 230 + i * 30);
    for (let i = 0; i < 5; i++) placeChoke(395 + i * 34, 222);
    for (let i = 0; i < 6; i++) { const [x, y] = P(370, 240 + i * 36); cap(vrm, x, y, 0.26, 0.85); }
    for (let i = 0; i < 4; i++) { const [x, y] = P(300 + i * 50, 80); cap(vrm, x, y, 0.33, 1.0); }
    { const [x, y] = P(360, 495); chip(vrm, x, y, 0.5, 0.5, 0.1, ['PWM', 'Ctrl'], 'vrm'); }
  }
  root.add(reg(vrm, 'vrm'));
  { const p = LP(240, 320); lab('vrm', 'VRM 10+3', 'power', p.x, 4.0, p.z); }

  // ---------------- CPU-Sockel AM4 (PGA: Löcher im Sockel, Hebel rechts)
  const socket = new THREE.Group();
  const sc = LP(470, 393);
  socket.position.set(sc.x, 0, sc.z);
  {
    const W = 4.0, D = 4.0;
    const topMat = new THREE.MeshStandardMaterial({ map: pgaSocketTexture(), roughness: 0.6, metalness: 0.05 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, 0.45, D), [M.plastic, M.plastic, topMat, M.plastic, M.plastic, M.plastic]);
    base.position.set(-0.25, 0.225, 0); base.castShadow = base.receiveShadow = true; socket.add(base);
    const side = box(0.7, 0.55, D + 0.4, M.plastic); side.position.set(W / 2 + 0.1, 0.275, 0); socket.add(side);
    // Hebel: Drehpunkt unten rechts, liegt entlang der Sockelkante
    const leverPivot = new THREE.Group(); leverPivot.position.set(W / 2 + 0.55, 0.45, D / 2 + 0.05); socket.add(leverPivot);
    const lever = cyl(0.07, D + 0.4, M.steel, 10); lever.rotation.x = Math.PI / 2; lever.position.set(0, 0, -(D + 0.4) / 2); leverPivot.add(lever);
    const foot = cyl(0.07, 0.6, M.steel, 10); foot.rotation.z = Math.PI / 2; foot.position.set(-0.3, 0, 0); leverPivot.add(foot);
    const grip = cyl(0.09, 0.5, M.steel, 10); grip.rotation.z = Math.PI / 2; grip.position.set(0.25, 0, -(D + 0.4)); leverPivot.add(grip);
    const plateHinge = new THREE.Group(); socket.add(plateHinge);   // AM4 hat keine Lastplatte
    socket.userData.anim = { plateHinge, leverPivot, open: 0, am4: true };
    // Halterahmen (Retention Module) oben und unten mit Schrauben
    [[-1, 3.4], [1, 3.4]].forEach(() => { });
    [-3.15, 3.15].forEach(z => {
      const rm = box(6.6, 0.7, 1.5, M.plastic); rm.position.set(0, 0.35, z); socket.add(rm);
      const nose = box(1.1, 1.0, 0.6, M.plastic); nose.position.set(0, 0.5, z + (z < 0 ? 0.75 : -0.75)); socket.add(nose);
      [-2.8, 2.8].forEach(x => { const s = cyl(0.42, 0.75, M.plastic, 20); s.position.set(x, 0.38, z); socket.add(s); const h = cyl(0.17, 0.78, M.steelDark, 12); h.position.set(x, 0.39, z); socket.add(h); });
    });
  }
  root.add(reg(socket, 'socket'));
  slots.socket = { type: 'cpu', pos: new THREE.Vector3(sc.x - 0.25, 0.45, sc.z), rot: 0 };
  slots.cooler = { type: 'cooler', pos: new THREE.Vector3(sc.x - 0.25, 0.1, sc.z), rot: 0 };
  lab('socket', 'CPU-Sockel AM4', 'cpu', sc.x - 1.5, 1.4, sc.z - 4.4);

  // ---------------- Stromanschlüsse
  const eps = new THREE.Group();
  { const a = RP(...FPb.eps); const h = texTopBox(a.w, 1.2, a.d, M.plastic, socketHolesTexture(4, 2)); h.position.set(a.x, 0.6, a.z); eps.add(h);
    slots.eps8 = { type: 'eps8', pos: new THREE.Vector3(a.x, 1.2, a.z), rot: 0 }; }
  root.add(reg(eps, 'eps8'));
  { const a = RP(...FPb.eps); lab('eps8', '8-Pin CPU-Strom', 'power', a.x, 1.6, a.z); }
  const atx = new THREE.Group();
  { const a = RP(...FPb.atx); const h = texTopBox(a.w, 1.2, a.d, M.plastic, socketHolesTexture(2, 12)); h.position.set(a.x, 0.6, a.z); atx.add(h);
    const latch = box(0.25, 0.7, 0.5, M.plastic); latch.position.set(a.x + a.w / 2 + 0.12, 0.9, a.z); atx.add(latch);
    slots.atx24 = { type: 'atx24', pos: new THREE.Vector3(a.x, 1.2, a.z), rot: 0 }; }
  root.add(reg(atx, 'atx24'));
  { const a = RP(...FPb.atx); lab('atx24', '24-Pin ATX', 'power', a.x, 1.6, a.z - 2.4); }

  // ---------------- RAM-Steckplätze DDR4 (Verriegelung nur oben, unten fest)
  ['A1', 'A2', 'B1', 'B2'].forEach((n) => {
    const a = RP(...FPb['dimm' + n]);
    const g = new THREE.Group();
    const body = box(0.62, 0.78, a.d - 0.9, M.plastic); body.position.set(a.x, 0.39, a.z); g.add(body);
    const groove = box(0.18, 0.02, a.d - 1.2, new THREE.MeshStandardMaterial({ color: 0x050505 })); groove.position.set(a.x, 0.785, a.z); g.add(groove);
    const l = box(0.66, 1.05, 0.42, n.endsWith('2') ? M.plastic : M.plasticGrey); l.position.set(a.x, 0.52, a.z - (a.d / 2 - 0.25)); g.add(l);
    const fixed = box(0.66, 0.95, 0.3, M.plastic); fixed.position.set(a.x, 0.47, a.z + (a.d / 2 - 0.2)); g.add(fixed);
    const key = box(0.2, 0.05, 0.12, M.plasticLight); key.position.set(a.x, 0.79, a.z + 0.9); g.add(key);
    root.add(reg(g, 'ramslots'));
    slots['dimm' + n] = { type: 'ram', pos: new THREE.Vector3(a.x, 0.42, a.z), rot: 0, name: 'DDR4_' + n, channel: n[0] };
  });
  { const a = RP(...FPb.dimmB1); lab('ramslots', 'DDR4-Steckplätze', 'ram', a.x, 1.2, a.z + 7.8); }

  // ---------------- PCIe-Steckplätze
  const pcieSlot = (key, id, opts) => {
    const a = RP(...FPb[key]);
    const g = new THREE.Group();
    const L1 = a.w - 0.5, x0 = a.x - a.w / 2 + 0.25;
    const mat = opts.armored ? M.alu : M.plastic;
    const body = box(L1, 1.05, 0.72, mat); body.position.set(x0 + L1 / 2, 0.525, a.z); g.add(body);
    const slit = box(L1 - 0.3, 0.02, 0.16, new THREE.MeshStandardMaterial({ color: 0x050505 })); slit.position.set(x0 + L1 / 2, 1.06, a.z); g.add(slit);
    const key2 = box(0.18, 0.04, 0.72, mat); key2.position.set(x0 + 1.35, 1.06, a.z); g.add(key2);
    if (opts.long) { const clip = box(0.9, 1.2, 0.85, M.plastic); clip.position.set(x0 + L1 + 0.55, 0.6, a.z); g.add(clip); }
    if (opts.armored) { const e = box(L1 + 0.1, 0.06, 0.8, M.steel); e.position.set(x0 + L1 / 2, 1.08, a.z); g.add(e); }
    root.add(reg(g, id));
    if (opts.slot) slots[opts.slot] = { type: 'gpu', pos: new THREE.Vector3(x0 + 8.9 / 2 + 0.2, 0, a.z), rot: 0, name: opts.name, lanes: opts.lanes };
  };
  pcieSlot('pcie16', 'pcie16', { armored: true, long: true, slot: 'pcie16', name: 'PCIEX16', lanes: 'PCIe 4.0 x16 (CPU)' });
  pcieSlot('pciex2', 'pcie1', { long: true, slot: 'pcie1_4', name: 'PCIEX2', lanes: 'PCIe 3.0 x2 (Chipsatz)' });
  ['pcie1_1', 'pcie1_2', 'pcie1_3'].forEach(k => pcieSlot(k, 'pcie1', {}));
  { const a = RP(...FPb.pcie16); lab('pcie16', 'PCIe 4.0 x16', 'pcie', a.x - 2, 1.6, a.z); }
  { const a = RP(...FPb.pcie1_2); lab('pcie1', 'PCIe 3.0 x1 / x2', 'pcie', a.x, 1.4, a.z); }

  // ---------------- M.2 (ohne Kühlkörper)
  const m2 = (id, cx, cy, sx) => {
    const g = new THREE.Group(); const o = LP(cx, cy);
    const conn = box(0.6, 0.45, 2.3, M.plastic); conn.position.set(o.x + 0.3, 0.225, o.z); g.add(conn);
    const pins = box(0.08, 0.2, 2.0, M.gold); pins.position.set(o.x + 0.02, 0.3, o.z); g.add(pins);
    const so = LP(sx, cy); const s = cyl(0.22, 0.35, M.brass, 6); s.position.set(so.x, 0.175, so.z); g.add(s);
    root.add(reg(g, id));
    return { o };
  };
  const m2aInfo = m2('m2a', 512, 622, 263);
  const m2pInfo = m2('m2p', 512, 960, 263);
  slots.m2a = { type: 'nvme', pos: new THREE.Vector3(m2aInfo.o.x, 0.38, m2aInfo.o.z), rot: 0, name: 'M2A_CPU', lanes: 'PCIe 4.0 x4 (CPU)' };
  slots.m2p = { type: 'nvme', pos: new THREE.Vector3(m2pInfo.o.x, 0.38, m2pInfo.o.z), rot: 0, name: 'M2B_SB', lanes: 'PCIe 3.0 x4 (Chipsatz)' };
  lab('m2a', 'M.2 M2A_CPU', 'storage', m2aInfo.o.x - 4, 0.9, m2aInfo.o.z);
  lab('m2p', 'M.2 M2B_SB', 'storage', m2pInfo.o.x - 4, 0.9, m2pInfo.o.z);

  // ---------------- Chipsatz AMD B550 (großer Kühlkörper)
  const pch = new THREE.Group();
  {
    const a = RP(...FPb.chipset);
    const t = heatsinkTexture(512, 480, { sx: 0.35, sy: 0.4, text: 'GAMING', textSize: 52, tx: 0.55, ty: 0.6, trot: -Math.PI / 4, stripes: [[-70, 34, '#7d838a'], [-26, 14, '#5f646b'], [0, 6, '#9aa0a6']] });
    const hs = texTopBox(a.w, 1.0, a.d, M.heatsink, t, { metalness: 0.7, roughness: 0.4 }); hs.position.set(a.x, 0.5 + 0.25, a.z); pch.add(hs);
    const die = texTopBox(a.w * 0.6, 0.25, a.d * 0.6, M.chip, chipTexture(['AMD', 'B550'])); die.position.set(a.x, 0.125, a.z); pch.add(die);
  }
  root.add(reg(pch, 'chipset'));
  { const a = RP(...FPb.chipset); lab('chipset', 'Chipsatz B550', 'pch', a.x, 1.7, a.z); }

  // ---------------- SATA: 0/1 stehend, 2/3 gewinkelt
  const sata = new THREE.Group();
  {
    [[825, 487, 845, 540], [825, 547, 845, 598]].forEach(f => { const a = RP(...f); const b = texTopBox(a.w, 0.95, a.d, M.plastic, socketHolesTexture(1, 3, { bg: '#16171a' }), { metalness: 0 }); b.position.set(a.x, 0.475, a.z); sata.add(b); });
    const a = RP(...FPb.sata23); const b = texFaceBox(a.w, 1.35, a.d, M.plastic, portFaceSata(), 0, { metalness: 0 }); b.position.set(a.x, 0.675, a.z); sata.add(b);
  }
  root.add(reg(sata, 'sata'));
  { const a = RP(...FPb.sata23); lab('sata', 'SATA 6 Gb/s', 'storage', a.x, 1.8, a.z); }

  // ---------------- CMOS-Batterie
  const bat = new THREE.Group();
  const bc = LP(348, 825);
  {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.22, 40, 1, true), M.plastic); ring.position.set(bc.x, 0.11, bc.z); bat.add(ring);
    const floor = cyl(1.2, 0.05, M.plastic, 40); floor.position.set(bc.x, 0.025, bc.z); bat.add(floor);
    const clip = box(0.5, 0.06, 0.9, M.steel); clip.position.set(bc.x + 1.0, 0.36, bc.z); bat.add(clip);
  }
  root.add(reg(bat, 'cmos'));
  slots.bat = { type: 'bat', pos: new THREE.Vector3(bc.x, 0.06, bc.z), rot: 0 };

  // ---------------- Chips
  const C = (x, y, ...a) => { const [px, py] = P(x, y); chip(root, px, py, ...a); };
  C(268, 565, 0.6, 0.55, 0.15, ['25Q128', 'SPI'], 'bios', reg);
  { const p = LP(268, 565); lab('bios', 'BIOS-Chip (UEFI)', 'rom', p.x, 0.7, p.z); }
  C(740, 1002, 1.25, 1.25, 0.15, ['iTE', 'Super I/O'], 'superio', reg, true);
  { const p = LP(740, 1002); lab('superio', 'Super-I/O', 'io', p.x, 0.8, p.z); }
  C(110, 905, 0.7, 0.7, 0.12, ['Realtek', 'ALC897'], 'codec', reg, true);
  { const p = LP(110, 905); lab('codec', 'Audio-Codec', 'io', p.x, 0.7, p.z); }
  C(111, 690, 0.6, 0.6, 0.12, ['Realtek', 'GbE'], 'lan', reg, true);
  { const p = LP(111, 690); lab('lan', 'LAN-Chip', 'io', p.x, 0.7, p.z); }
  const xtal = (x, y) => { const p = LP(x, y); const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 6, 12), M.steel); c.rotation.z = Math.PI / 2; c.position.set(p.x, 0.17, p.z); c.castShadow = true; g.add(c); root.add(reg(g, 'crystal')); };
  xtal(590, 890); xtal(150, 720);
  { const p = LP(590, 890); lab('crystal', 'Quarz (Takt)', 'clk', p.x, 0.6, p.z); }
  [[95, 960], [112, 960], [95, 980], [112, 980]].forEach(([x, y]) => { const p = LP(x, y); const c = cyl(0.22, 0.6, M.brass); c.position.set(p.x, 0.3, p.z); root.add(c); });
  [[300, 610, 0.5], [600, 650, 0.45], [560, 840, 0.45], [450, 1000, 0.45], [780, 700, 0.5], [160, 830, 0.45]].forEach(([x, y, s]) => C(x, y, s, s, 0.09, ['', ''], null));

  // ---------------- I/O-Blende hinten
  const io = new THREE.Group();
  {
    const stacks = [[110, 162, 'ps2usb', 2.4], [175, 300, 'dvi', 1.3], [313, 366, 'hdmi', 1.3], [380, 428, 'usb2x', 1.6], [477, 542, 'lanusb', 2.9], [553, 598, 'audio', 2.5]];
    for (const [y0, y1, kind, h] of stacks) {
      const a = LP(48, y0), b = LP(48, y1);
      const d = b.z - a.z, w = 2.0;
      const m = texFaceBox(w, h, d, M.steel, portFaceTexture(kind), 1, { metalness: 0.85, roughness: 0.3 });
      m.position.set(-BOARD.w / 2 + w / 2 - 0.35, h / 2, (a.z + b.z) / 2);
      io.add(m);
    }
  }
  root.add(reg(io, 'io'));
  lab('io', 'I/O-Anschlüsse', 'io', -BOARD.w / 2 + 0.6, 3.2, LP(0, 340).z);
  // Q-Flash-Plus-Taster hinten an der Blende + QFLED
  const debugLeds = {};
  {
    const g = new THREE.Group(); const p = LP(60, 455);
    const b = box(0.8, 0.8, 0.8, M.steelDark); b.position.set(-BOARD.w / 2 + 0.3, 0.4, p.z); g.add(b);
    const k = cyl(0.25, 0.3, M.plastic, 16); k.rotation.z = Math.PI / 2; k.position.set(-BOARD.w / 2 - 0.15, 0.4, p.z); g.add(k);
    root.add(reg(g, 'qflash'));
    const q = LP(70, 437); const qm = new THREE.MeshStandardMaterial({ color: 0x103a10, emissive: 0x000000, roughness: 0.3 }); debugLeds.QFLED = qm;
    const ql = box(0.25, 0.12, 0.15, qm); ql.position.set(q.x, 0.06, q.z); root.add(ql);
  }
  // Keine Debug-LEDs auf diesem Board: Platzhalter-Materialien (nicht sichtbar)
  ['CPU', 'DRAM', 'VGA', 'BOOT'].forEach(n => { debugLeds[n] = new THREE.MeshStandardMaterial({ color: 0x000000 }); });

  // ---------------- Stiftleisten
  const hdr = (id, x, y, cols, rows, opts = {}) => {
    const p = LP(x, y); const g = new THREE.Group();
    const pitch = 0.254, w = cols * pitch + 0.08, d = rows * pitch + 0.08;
    const vert = opts.vertical; const W = vert ? d : w, D = vert ? w : d;
    if (opts.shroud) { const s = box(W + 0.35, 0.9, D + 0.35, M.plastic); s.position.set(p.x, 0.45, p.z); g.add(s); }
    else { const b = box(W, 0.25, D, opts.mat || M.plastic); b.position.set(p.x, 0.125, p.z); g.add(b); }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (opts.skip && opts.skip(i, j)) continue;
      const lx = -(cols - 1) * pitch / 2 + i * pitch, lz = -(rows - 1) * pitch / 2 + j * pitch;
      pinMatrices.push(new THREE.Matrix4().makeTranslation(p.x + (vert ? lz : lx), opts.shroud ? 0.45 : 0.5, p.z + (vert ? lx : lz)));
    }
    if (opts.wall) { const wl = box(vert ? 0.08 : W, 0.6, vert ? D : 0.08, M.plasticWhite); wl.position.set(p.x + (vert ? -W / 2 : 0), 0.3, p.z + (vert ? 0 : -D / 2)); g.add(wl); }
    root.add(id ? reg(g, id) : g);
  };
  const fan = (x, y, vertical) => hdr('fans', x, y, 4, 1, { vertical, wall: true, mat: M.plasticGrey });
  fan(193, 103); fan(620, 132); fan(620, 155); fan(200, 565, true); fan(293, 1065);
  { const p = LP(193, 103); lab('fans', 'Lüfteranschluss', 'io', p.x, 0.9, p.z); }
  hdr('rgb', 747, 102, 4, 1, { skip: i => i === 2 }); hdr('rgb', 790, 102, 4, 1); hdr('rgb', 175, 562, 4, 1, { vertical: true });
  hdr('rgb', 186, 1065, 4, 1, { skip: i => i === 2 }); hdr('rgb', 233, 1065, 4, 1);
  hdr('fpanel', 745, 1068, 10, 2, { skip: (i, j) => i === 9 && j === 0 });
  { const p = LP(745, 1068); lab('fpanel', 'Front-Panel', 'io', p.x, 0.9, p.z); }
  hdr('faudio', 133, 1065, 5, 2, { skip: (i, j) => i === 3 && j === 1 });
  hdr('tpm', 335, 1062, 6, 2, { skip: (i, j) => i === 3 && j === 1 });
  hdr('fusb', 390, 1062, 5, 2, { skip: (i, j) => i === 4 && j === 0 });
  hdr('fusb', 447, 1062, 5, 2, { skip: (i, j) => i === 4 && j === 0 });
  hdr('fu32', 548, 1068, 10, 2, { shroud: true });
  hdr('clrcmos', 740, 1040, 2, 1);
  { const p = LP(740, 1040); lab('clrcmos', 'Clear CMOS', 'rom', p.x, 0.8, p.z - 0.6); }
  { const g = new THREE.Group(); const p = LP(633, 1058); const b = box(1.4, 0.55, 0.45, M.steelDark); b.position.set(p.x, 0.275, p.z); g.add(b); root.add(reg(g, 'fu32c')); }

  {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.064, 0.62, 0.064), M.gold, pinMatrices.length);
    pinMatrices.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; root.add(im);
  }
  // ---------------- SMD-Kleinteile + Kondensatoren
  {
    const n = 420, geo = new THREE.BoxGeometry(0.1, 0.05, 0.05);
    const imR = new THREE.InstancedMesh(geo, M.smd, n), imC = new THREE.InstancedMesh(geo, M.smdCap, n);
    let iR = 0, iC = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let k = 0; k < 4000 && (iR < n || iC < n); k++) {
      const x = 26 + r() * 748, y = 22 + r() * 894;
      if (footprints.some(f => x > f[0] - 4 && x < f[2] + 4 && y > f[1] - 4 && y < f[3] + 4)) continue;
      const p = L(x, y); e.set(0, r() < 0.5 ? 0 : Math.PI / 2, 0); q.setFromEuler(e);
      m.compose(new THREE.Vector3(p.x, 0.025, p.z), q, new THREE.Vector3(1, 1, 1));
      if (r() < 0.5 && iR < n) imR.setMatrixAt(iR++, m); else if (iC < n) imC.setMatrixAt(iC++, m);
    }
    imR.count = iR; imC.count = iC; root.add(imR, imC);
    [[780, 250], [780, 280], [780, 640], [600, 720], [300, 640], [470, 1010], [690, 960]].forEach(([x, y]) => { const [px, py] = P(x, y); cap(root, px, py, 0.25, 0.8); });
  }

  scene.add(root);
  return { root, pick, labels, slots, socket, debugLeds, m2aOrigin: m2aInfo.o, m2pOrigin: m2pInfo.o, noDebugLeds: true };
}

// Datenwege (Busse) des B550 in Layout-Pixeln (B760-System), IDs wie beim B760
const pp = (pts) => pts.map(([x, y]) => P(x, y));
export const BUSES_B550 = [
  { id: '5vsb', type: 'power', name: '5 V Standby', bw: 'liegt immer an', paths: [pp([[820, 470], [790, 600], [790, 760], [705, 820]])] },
  { id: 'rtc', type: 'power', name: 'Batterie → RTC/CMOS', bw: '3 V, wenige µA', paths: [pp([[348, 825], [480, 830], [600, 820]])] },
  { id: 'pwrbtn', type: 'signal', name: 'Einschalttaster', bw: 'Kontakt geschlossen', paths: [pp([[745, 1060], [745, 1000], [680, 860]])] },
  { id: 'pson', type: 'signal', name: 'PS_ON → Netzteil', bw: 'Netzteil einschalten', paths: [pp([[690, 790], [770, 640], [790, 470], [815, 470]])] },
  { id: 'psu24', type: 'power', name: '24-Pin: 12 V / 5 V / 3,3 V', bw: 'Hauptversorgung', paths: [pp([[820, 380], [780, 380], [780, 700], [700, 790]]), pp([[800, 320], [760, 160], [620, 120]]), pp([[800, 420], [560, 640], [400, 680]])] },
  { id: 'eps', type: 'power', name: '8-Pin: 12 V für die CPU', bw: 'bis ca. 250 W', paths: [pp([[250, 122], [255, 170], [270, 200]]), pp([[283, 108], [380, 130], [420, 160]])] },
  { id: 'vcore', type: 'power', name: 'Vcore (VRM → CPU)', bw: 'ca. 0,8–1,45 V', paths: [pp([[345, 300], [410, 340]]), pp([[345, 420], [410, 420]]), pp([[440, 222], [450, 330]]), pp([[500, 222], [500, 330]])] },
  { id: 'xtal', type: 'clock', name: 'Quarz → Taktgeber', bw: 'Referenztakt', paths: [pp([[590, 890], [620, 850]])] },
  { id: 'bclk', type: 'clock', name: 'Referenztakt → CPU', bw: '100 MHz', paths: [pp([[620, 790], [560, 640], [500, 470]])] },
  { id: 'spi', type: 'spi', name: 'SPI (BIOS-Chip ↔ CPU)', bw: 'ca. 50 MB/s', paths: [pp([[268, 565], [330, 520], [420, 470]])] },
  { id: 'dmi', type: 'dmi', name: 'PCIe 3.0 x4 (CPU ↔ Chipsatz)', bw: 'ca. 4 GB/s', bidir: true, paths: [pp([[620, 790], [580, 700], [560, 560], [530, 470]])] },
  { id: 'ddrA', type: 'ram', name: 'DDR4 Kanal A', bw: 'ca. 25,6 GB/s (DDR4-3200)', bidir: true, paths: [pp([[555, 350], [652, 350], [652, 200]]), pp([[555, 370], [680, 370], [680, 520]])] },
  { id: 'ddrB', type: 'ram', name: 'DDR4 Kanal B', bw: 'ca. 25,6 GB/s (DDR4-3200)', bidir: true, paths: [pp([[555, 410], [710, 410], [710, 230]]), pp([[555, 430], [740, 430], [740, 540]])] },
  { id: 'pcie16', type: 'pcie', name: 'PCIe 4.0 x16 (CPU → Grafik)', bw: 'ca. 32 GB/s', bidir: true, paths: [pp([[440, 480], [420, 560], [380, 650], [380, 686]])] },
  { id: 'm2a', type: 'storage', name: 'PCIe 4.0 x4 (CPU ↔ M2A_CPU)', bw: 'ca. 8 GB/s', bidir: true, paths: [pp([[500, 480], [520, 560], [520, 622], [420, 622]])] },
  { id: 'm2p', type: 'storage', name: 'PCIe 3.0 x4 (Chipsatz ↔ M2B_SB)', bw: 'ca. 4 GB/s', bidir: true, paths: [pp([[620, 850], [580, 960], [420, 960]])] },
  { id: 'sata', type: 'storage', name: 'SATA 6 Gb/s', bw: 'ca. 0,6 GB/s', bidir: true, paths: [pp([[690, 790], [790, 600], [830, 560]]), pp([[700, 850], [790, 910], [820, 912]])] },
  { id: 'pcie1', type: 'pcie', name: 'PCIe 3.0 x1 / x2 (Chipsatz)', bw: 'ca. 1–2 GB/s', bidir: true, paths: [pp([[620, 800], [400, 757], [260, 757]]), pp([[620, 820], [400, 817], [260, 817]]), pp([[620, 840], [450, 890], [300, 890]]), pp([[640, 860], [450, 1063], [260, 1063]])] },
  { id: 'usb', type: 'io', name: 'USB', bw: '0,48–10 Gbit/s', bidir: true, paths: [pp([[620, 790], [480, 520], [130, 520], [120, 404], [70, 404]]), pp([[130, 404], [120, 136], [70, 136]]), pp([[640, 860], [450, 1000], [447, 1062]])] },
  { id: 'lan', type: 'io', name: 'LAN (PCIe x1 → Netzwerkchip)', bw: '1 Gbit/s', bidir: true, paths: [pp([[620, 810], [300, 720], [140, 700], [111, 690]]), pp([[111, 690], [100, 520], [70, 510]])] },
  { id: 'audio', type: 'io', name: 'HD Audio', bw: 'Audiodaten', bidir: true, paths: [pp([[620, 840], [400, 930], [110, 905]]), pp([[110, 905], [100, 620], [70, 575]])] },
  { id: 'espi', type: 'io', name: 'LPC (Chipsatz ↔ Super-I/O)', bw: 'Lüfter, Sensoren, PS/2', bidir: true, paths: [pp([[690, 860], [730, 940], [740, 990]])] },
  { id: 'display', type: 'video', name: 'Bild (integrierte Grafik der G-CPU)', bw: 'DVI-D / HDMI', paths: [pp([[400, 393], [340, 520], [140, 500], [120, 340], [70, 340]]), pp([[120, 240], [70, 238]])] },
  { id: 'gpuout', type: 'video', name: 'Bild (Grafikkarte)', bw: 'HDMI / DisplayPort', paths: [pp([[260, 686], [100, 686], [40, 686]])] },
];
