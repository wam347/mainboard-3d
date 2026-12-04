// Statisches Mainboard: Platine + fest verlötete Bauteile + Steckplätze
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { BOARD, L, R, SX, SZ, M, box, cyl, texTopBox, texFaceBox, rng , HOLE_PX } from './layout.js';
import { pcbTexture, chipTexture, heatsinkTexture, lgaTexture, portFaceTexture, socketHolesTexture } from './textures.js';

// Bauteil-Grundflächen (Layout-Pixel) – für Siebdruck & damit keine Zufallsbauteile darauf landen
const FP = {
  vrmL: [140, 113, 259, 376], vrmT: [301, 67, 508, 133], socket: [318, 178, 472, 402],
  eps: [140, 22, 200, 62], atx: [703, 118, 747, 252],
  dimmA1: [546, 78, 564, 502], dimmA2: [573, 78, 591, 502], dimmB1: [601, 78, 619, 502], dimmB2: [628, 78, 646, 502],
  pcie16: [148, 546, 447, 572], pcie1_1: [148, 605, 447, 630], pcie1_3: [148, 726, 447, 752],
  pcie1_4: [148, 788, 447, 812], pcie1_5: [148, 848, 447, 872],
  m2a: [166, 472, 508, 540], m2p: [225, 640, 484, 700], chipset: [556, 593, 670, 700], sata: [698, 698, 778, 792],
  bat: [628, 798, 692, 862], io: [22, 30, 92, 480], cpufan: [528, 24, 604, 44],
  fpanel: [632, 878, 712, 908], debug: [714, 876, 740, 918], fu32: [698, 408, 742, 492],
};

export function buildBoard(scene) {
  const root = new THREE.Group();
  root.name = 'board';
  const pick = [];          // anklickbare Meshes
  const labels = [];        // Beschriftungs-Anker
  const slots = {};         // Steckplätze für herausnehmbare Teile
  const reg = (obj, id) => { obj.traverse(o => { if (o.isMesh) { o.userData.id = id; pick.push(o); } }); return obj; };
  const lab = (id, text, cat, x, y, z) => labels.push({ id, text, cat, pos: new THREE.Vector3(x, y, z) });
  const pinMatrices = [];   // gesammelte Stiftleisten-Pins (InstancedMesh)
  const r = rng(42);

  // ---------------- Siebdruck-Daten
  const silk = { holes: HOLE_PX, outlines: [], texts: [] };
  const T = (text, x, y, size = 9, extra = {}) => silk.texts.push({ text, x, y, size, ...extra });
  const V = -Math.PI / 2;
  Object.values(FP).forEach(f => silk.outlines.push([f[0] - 2, f[1] - 2, f[2] + 2, f[3] + 2]));
  T('ATX_12V_2X4', 205, 30, 8); T('SYS_FAN1', 112, 82, 7); T('CPU_FAN', 530, 20, 7.5); T('CPU_OPT', 568, 52, 7);
  T('D_LED2', 610, 50, 6.5); T('LED_C2', 655, 50, 6.5); T('ATX', 722, 112, 9, { align: 'center' });
  T('SYS_FAN2B', 744, 300, 6.5, { rot: V }); T('SYS_FAN2A', 744, 360, 6.5, { rot: V });
  T('F_U32', 752, 460, 7.5, { rot: V }); T('F_U32C', 690, 535, 6.5, { rot: V });
  ['DDR5_A1', 'DDR5_A2', 'DDR5_B1', 'DDR5_B2'].forEach((t, i) => T(t, 556 + i * 27.3, 560, 7, { rot: V }));
  T('LGA1700', 395, 170, 9, { align: 'center' });
  T('B760 DS3H GEN5', 512, 400, 14, { rot: V, bold: true, align: 'center' });
  T('Socket 1700 · DDR5', 534, 400, 8, { rot: V, align: 'center' });
  T('GIGABYTE', 430, 452, 14, { bold: true, align: 'center' });
  T('PCIEX16', 150, 540, 8); T('PCIEX1_1', 150, 598, 8); T('PCIEX1_3', 150, 720, 8); T('PCIEX1_4', 150, 782, 8); T('PCIEX1_5', 150, 842, 8);
  T('M2A_CPU', 494, 548, 7, { rot: V }); T('M2P_SB', 494, 700, 7, { rot: V });
  T('110', 147, 465, 7, { align: 'center' }); T('80', 230, 465, 7, { align: 'center' }); T('80', 232, 666, 7, { align: 'center' });
  T('SATA3  4  6', 700, 692, 7); T('5  7', 760, 800, 7);
  T('M_BIOS', 505, 812, 6.5); T('BAT', 660, 870, 7, { align: 'center' }); T('CLR_CMOS', 612, 868, 6);
  T('QFLASH_PLUS', 478, 908, 5.5); T('QFLED', 512, 860, 5.5); T('RST_SW', 590, 870, 5.5); T('RST', 572, 868, 5.5);
  T('SYS_FAN3_PUMP', 530, 910, 5.5); T('F_PANEL', 650, 915, 7); T('CPU', 716, 872, 5); T('DRAM', 730, 872, 5); T('VGA', 716, 922, 5); T('BOOT', 730, 922, 5);
  T('F_AUDIO', 80, 908, 6.5); T('COM', 152, 910, 7); T('D_LED1', 250, 905, 6); T('LED_C1', 290, 905, 6);
  T('SPI_TPM', 330, 910, 6.5); T('F_USB2', 380, 910, 6.5); T('F_USB1', 428, 910, 6.5); T('SPDIF_O', 112, 845, 6);
  T('USB 2.0 Hub', 395, 828, 6); T('CODEC', 46, 800, 7); T('iTE', 60, 705, 7); T('Realtek GbE LAN', 40, 600, 6);
  T('KB_MS_USB20', 26, 86, 5.5); T('HDMI', 26, 205, 6); T('DP', 26, 268, 6); T('U320G / U32G2', 26, 345, 5.5); T('USB_LAN', 26, 428, 6); T('AUDIO', 26, 478, 6);
  T('M2_WIFI', 40, 125, 6.5); T('ErP Ready', 676, 610, 7, { rot: V });
  T('Supports Intel Core 12th/13th/14th gen processors', 555, 400, 6.5, { rot: V, align: 'center' });
  T('REV 1.0', 30, 912, 6);

  const footprints = Object.values(FP).concat([[60, 640, 100, 700], [40, 760, 80, 790], [78, 566, 108, 594],
    [70, 880, 470, 905], [490, 860, 620, 905], [500, 810, 540, 840], [405, 830, 445, 850], [280, 140, 300, 380], [320, 30, 500, 60], [100, 80, 160, 105]]);

  // ---------------- Platine
  const pcbTex = pcbTexture(footprints, silk);
  const edge = new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.7 });
  const top = new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.58, metalness: 0.08 });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w, BOARD.t, BOARD.h), [edge, edge, top, edge, edge, edge]);
  pcb.position.y = -BOARD.t / 2; pcb.receiveShadow = true; pcb.castShadow = true;
  root.add(reg(pcb, 'board'));
  // Montagelöcher: durchkontaktierte Bohrung (Abstandsbolzen gehören zum Gehäuse)
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xd9c38a, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide });
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  for (const [x, y] of silk.holes) {
    const p = L(x, y);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.42, 32), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.004, p.z); root.add(ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), holeMat); hole.rotation.x = -Math.PI / 2; hole.position.set(p.x, 0.005, p.z); root.add(hole);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, BOARD.t + 0.01, 24, 1, true), ringMat); wall.position.set(p.x, -BOARD.t / 2, p.z); root.add(wall);
    const ringB = ring.clone(); ringB.position.y = -BOARD.t - 0.004; root.add(ringB);
    const silkC = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.57, 40), new THREE.MeshBasicMaterial({ color: 0xe8e8e8 })); silkC.rotation.x = -Math.PI / 2; silkC.position.set(p.x, 0.003, p.z); root.add(silkC);
  }

  // ---------------- VRM (Spannungswandler) mit Kühlkörpern
  const vrm = new THREE.Group();
  {
    const a = R(...FP.vrmL);
    const hsTexL = heatsinkTexture(256, 512, { sx: 0.5, sy: 0.55, stripes: [[-40, 26, '#8b9096'], [-6, 10, '#6c7177'], [14, 5, '#a1a7ad']] });
    const hL = texTopBox(a.w, 3.0, a.d, M.heatsink, hsTexL, { metalness: 0.7, roughness: 0.4 });
    hL.position.set(a.x, 1.5 + 0.35, a.z); vrm.add(hL);
    // Rillen an der Seite
    for (let i = 0; i < 9; i++) { const f = box(0.06, 2.4, a.d - 0.4, M.heatsinkGrey); f.position.set(a.x + a.w / 2 + 0.03, 1.8, a.z); f.position.x -= i * 0.0; vrm.add(f); break; }
    const b = R(...FP.vrmT);
    const hsTexT = heatsinkTexture(512, 192, { sx: 0.62, sy: 0.5, stripes: [[-40, 26, '#8b9096'], [-6, 10, '#6c7177'], [14, 5, '#a1a7ad']] });
    const hT = texTopBox(b.w, 2.3, b.d, M.heatsink, hsTexT, { metalness: 0.7, roughness: 0.4 });
    hT.position.set(b.x, 1.15 + 0.35, b.z); vrm.add(hT);
    // Wärmeleitpads-Optik / Füße
    [[a.x, a.z, a.w, a.d], [b.x, b.z, b.w, b.d]].forEach(([x, z, w, d]) => { const p = box(w - 0.4, 0.35, d - 0.4, M.plasticGrey); p.position.set(x, 0.175, z); vrm.add(p); });
    // Spulen (Chokes) – 8+2+1 = 11 Phasen
    const chokeGeo = new RoundedBoxGeometry(0.72, 0.62, 0.72, 2, 0.06);
    const chokeTex = chipTexture(['R22'], { bg: '#5b5e63', fg: '#e7e7e7', dot: false });
    const chokeTop = new THREE.MeshStandardMaterial({ map: chokeTex, roughness: 0.55, metalness: 0.3 });
    const placeChoke = (px, py) => { const p = L(px, py); const c = new THREE.Mesh(chokeGeo, [M.choke, M.choke, chokeTop, M.choke, M.choke, M.choke]); c.castShadow = c.receiveShadow = true; c.position.set(p.x, 0.31, p.z); vrm.add(c); };
    for (let i = 0; i < 7; i++) placeChoke(273, 150 + i * 33);
    for (let i = 0; i < 4; i++) placeChoke(330 + i * 42, 146);
    // MOSFETs (unter Kühlkörper angedeutet) + Feststoffkondensatoren
    for (let i = 0; i < 8; i++) cap(vrm, 292, 165 + i * 29, 0.26, 0.85);
    for (let i = 0; i < 6; i++) cap(vrm, 352 + i * 26, 168, 0.26, 0.85);
    for (let i = 0; i < 3; i++) cap(vrm, 345 + i * 45, 43, 0.33, 1.0);
    // PWM-Controller
    chip(vrm, 305, 400, 0.5, 0.5, 0.1, ['RT', '3628'], 'vrm');
  }
  root.add(reg(vrm, 'vrm'));
  lab('vrm', 'VRM 8+2+1', 'power', L(200, 240).x, 3.6, L(200, 240).z);

  // ---------------- CPU-Sockel LGA1700 (mit beweglichem Bügel/Hebel)
  const socket = new THREE.Group();
  const sc = L(395, 292);
  socket.position.set(sc.x, 0, sc.z);
  {
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 5.0), [M.plastic, M.plastic, new THREE.MeshStandardMaterial({ map: lgaTexture(), metalness: 0.6, roughness: 0.4 }), M.plastic, M.plastic, M.plastic]);
    base.position.y = 0.175; base.castShadow = base.receiveShadow = true; socket.add(base);
    // Stahlrahmen (Unterteil des Haltemechanismus)
    const frame = frameMesh(4.8, 5.8, 4.3, 5.1, 0.12, M.steel); frame.position.y = 0.06; socket.add(frame);
    // Lastplatte (Load Plate) – Scharnier unten (z = +2.9)
    const plateHinge = new THREE.Group(); plateHinge.position.set(0, 0.62, 2.9); socket.add(plateHinge);
    const plate = frameMesh(4.5, 5.6, 3.35, 4.05, 0.07, M.steel); plate.position.set(0, 0, -2.8); plateHinge.add(plate);
    const tongue = box(1.2, 0.07, 0.7, M.steel); tongue.position.set(0, 0, -5.9); plateHinge.add(tongue);
    // Schrauben
    [[-2.05, -2.6], [2.05, -2.6], [-2.05, 2.6], [2.05, 2.6]].forEach(([x, z]) => { const s = cyl(0.2, 0.18, M.steelDark, 16); s.position.set(x, 0.2, z); socket.add(s); });
    // Hebel (Drehpunkt oben z = -2.6)
    const leverPivot = new THREE.Group(); leverPivot.position.set(2.62, 0.55, -2.55); socket.add(leverPivot);
    const lpath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.1, 0, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 2.6), new THREE.Vector3(0, 0, 5.4),
      new THREE.Vector3(-0.15, 0, 6.0), new THREE.Vector3(-0.8, 0, 6.15),
    ], false, 'catmullrom', 0.1);
    const lever = new THREE.Mesh(new THREE.TubeGeometry(lpath, 64, 0.07, 10), M.steel); lever.castShadow = true; leverPivot.add(lever);
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.7, 6, 12), M.plasticWhite); grip.rotation.z = Math.PI / 2; grip.position.set(-0.55, 0, 6.15); leverPivot.add(grip);
    socket.userData.anim = { plateHinge, leverPivot, open: 0 };
    // Schutzkappe-Aufkleber-Optik
  }
  root.add(reg(socket, 'socket'));
  slots.socket = { type: 'cpu', pos: new THREE.Vector3(sc.x, 0.35, sc.z), rot: 0 };
  slots.cooler = { type: 'cooler', pos: new THREE.Vector3(sc.x, 0, sc.z), rot: 0 };
  lab('socket', 'CPU-Sockel LGA1700', 'cpu', sc.x - 1.5, 1.2, sc.z - 3.6);

  // ---------------- Stromanschlüsse
  const eps = new THREE.Group();
  { const a = R(...FP.eps); const h = texTopBox(a.w, 1.2, a.d, M.plastic, socketHolesTexture(4, 2)); h.position.set(a.x, 0.6, a.z); eps.add(h);
    slots.eps8 = { type: 'eps8', pos: new THREE.Vector3(a.x, 1.2, a.z), rot: 0 }; }
  root.add(reg(eps, 'eps8'));
  lab('eps8', '8-Pin CPU-Strom', 'power', R(...FP.eps).x, 1.6, R(...FP.eps).z);
  const atx = new THREE.Group();
  { const a = R(...FP.atx); const h = texTopBox(a.w, 1.2, a.d, M.plastic, socketHolesTexture(2, 12)); h.position.set(a.x, 0.6, a.z); atx.add(h);
    const latch = box(0.25, 0.7, 0.5, M.plastic); latch.position.set(a.x + a.w / 2 + 0.12, 0.9, a.z); atx.add(latch);
    slots.atx24 = { type: 'atx24', pos: new THREE.Vector3(a.x, 1.2, a.z), rot: 0 }; }
  root.add(reg(atx, 'atx24'));
  lab('atx24', '24-Pin ATX', 'power', R(...FP.atx).x, 1.6, R(...FP.atx).z - 2.4);

  // ---------------- RAM-Steckplätze
  ['A1', 'A2', 'B1', 'B2'].forEach((n, i) => {
    const a = R(...FP['dimm' + n]);
    const g = new THREE.Group();
    const body = box(0.62, 0.78, a.d - 0.9, M.plastic); body.position.set(a.x, 0.39, a.z); g.add(body);
    const groove = box(0.18, 0.02, a.d - 1.2, new THREE.MeshStandardMaterial({ color: 0x050505 })); groove.position.set(a.x, 0.785, a.z); g.add(groove);
    // Verriegelungen (Laschen) an beiden Enden
    [-1, 1].forEach(s => { const l = box(0.66, 1.05, 0.42, M.plasticLight); l.position.set(a.x, 0.52, a.z + s * (a.d / 2 - 0.25)); g.add(l); });
    const key = box(0.2, 0.05, 0.12, M.plasticLight); key.position.set(a.x, 0.79, a.z + 0.3); g.add(key);
    root.add(reg(g, 'ramslots'));
    slots['dimm' + n] = { type: 'ram', pos: new THREE.Vector3(a.x, 0.42, a.z), rot: 0, name: 'DDR5_' + n, channel: n[0] };
  });
  lab('ramslots', 'DDR5-Steckplätze', 'ram', R(...FP.dimmB1).x, 1.2, R(...FP.dimmB1).z + 7.8);

  // ---------------- PCIe-Steckplätze
  const pcieSlot = (key, id, armored) => {
    const a = R(...FP[key]);
    const g = new THREE.Group();
    const L1 = 8.9, x0 = a.x - a.w / 2 + 0.25;
    const mat = armored ? M.alu : M.plastic;
    const body = box(L1, 1.05, 0.72, mat); body.position.set(x0 + L1 / 2 + 0.2, 0.525, a.z); g.add(body);
    const slit = box(L1 - 0.3, 0.02, 0.16, new THREE.MeshStandardMaterial({ color: 0x050505 })); slit.position.set(x0 + L1 / 2 + 0.2, 1.06, a.z); g.add(slit);
    const key2 = box(0.18, 0.04, 0.72, mat); key2.position.set(x0 + 1.35, 1.06, a.z); g.add(key2);
    const clip = box(0.9, 1.2, 0.85, M.plastic); clip.position.set(x0 + L1 + 0.75, 0.6, a.z); g.add(clip);
    if (armored) { const edge = box(L1 + 0.1, 0.06, 0.8, M.steel); edge.position.set(x0 + L1 / 2 + 0.2, 1.08, a.z); g.add(edge); }
    root.add(reg(g, id));
    slots[key] = { type: 'gpu', pos: new THREE.Vector3(x0 + L1 / 2 + 0.2, 0, a.z), rot: 0, name: key.toUpperCase(), lanes: key === 'pcie16' ? 'PCIe 5.0 x16 (CPU)' : 'PCIe 3.0 x1 (Chipsatz)' };
  };
  pcieSlot('pcie16', 'pcie16', true);
  ['pcie1_1', 'pcie1_3', 'pcie1_4', 'pcie1_5'].forEach(k => pcieSlot(k, 'pcie1', false));
  lab('pcie16', 'PCIe 5.0 x16', 'pcie', R(...FP.pcie16).x - 2, 1.6, R(...FP.pcie16).z);
  lab('pcie1', 'PCIe 3.0 x1', 'pcie', R(...FP.pcie1_4).x - 2, 1.4, R(...FP.pcie1_4).z);

  // ---------------- M.2-Steckplätze
  const m2 = (id, cx, cy, standoffX) => {
    const g = new THREE.Group();
    const o = L(cx, cy);
    const conn = box(0.6, 0.45, 2.3, M.plastic); conn.position.set(o.x + 0.3, 0.225, o.z); g.add(conn);
    const pins = box(0.08, 0.2, 2.0, M.gold); pins.position.set(o.x + 0.02, 0.3, o.z); g.add(pins);
    const so = L(standoffX, cy);
    const s = cyl(0.22, 0.35, M.brass, 6); s.position.set(so.x, 0.175, so.z); g.add(s);
    root.add(reg(g, id));
    return { o, standoff: so };
  };
  const m2aInfo = m2('m2a', 462, 505, 230);
  const m2pInfo = m2('m2p', 462, 668, 232);
  // Zusatz-Abstandsbolzen 110 mm
  { const p = L(147, 480); const s = cyl(0.22, 0.35, M.brass, 6); s.position.set(p.x, 0.175, L(147, 505).z); root.add(s); }
  slots.m2a = { type: 'nvme', pos: new THREE.Vector3(m2aInfo.o.x, 0.38, m2aInfo.o.z), rot: 0, name: 'M2A_CPU', lanes: 'PCIe 4.0 x4 (CPU)' };
  slots.m2p = { type: 'nvme', pos: new THREE.Vector3(m2pInfo.o.x, 0.38, m2pInfo.o.z), rot: 0, name: 'M2P_SB', lanes: 'PCIe 4.0 x4 (Chipsatz)' };
  slots.m2hs = { type: 'm2hs', pos: new THREE.Vector3(m2aInfo.o.x, 0, m2aInfo.o.z), rot: 0 };
  slots.m2hs2 = { type: 'm2hs', pos: new THREE.Vector3(m2pInfo.o.x, 0, m2pInfo.o.z), rot: 0, name: 'M.2-Kühler für M2P_SB' };
  lab('m2p', 'M.2 M2P_SB', 'storage', m2pInfo.o.x - 4, 0.9, m2pInfo.o.z);

  // ---------------- Chipsatz Intel B760 (mit Kühlkörper)
  const pch = new THREE.Group();
  {
    const a = R(...FP.chipset);
    const t = heatsinkTexture(512, 480, { sx: 0.35, sy: 0.4, text: 'GIGABYTE', textSize: 52, tx: 0.62, ty: 0.62, trot: -Math.PI / 4, stripes: [[-70, 34, '#8b9096'], [-26, 14, '#6c7177'], [0, 6, '#a1a7ad']] });
    const hs = texTopBox(a.w, 0.9, a.d, M.heatsink, t, { metalness: 0.7, roughness: 0.4 });
    hs.position.set(a.x, 0.45 + 0.25, a.z); pch.add(hs);
    const die = texTopBox(a.w * 0.75, 0.25, a.d * 0.75, M.chip, chipTexture(['intel', 'B760'])); die.position.set(a.x, 0.125, a.z); pch.add(die);
    [[-1, -1], [1, 1]].forEach(([sx, sz]) => { const pin = cyl(0.18, 0.3, M.steel); pin.position.set(a.x + sx * (a.w / 2 - 0.3), 1.2, a.z + sz * (a.d / 2 - 0.3)); pch.add(pin); });
  }
  root.add(reg(pch, 'chipset'));
  lab('chipset', 'Chipsatz B760', 'pch', R(...FP.chipset).x, 1.6, R(...FP.chipset).z);

  // ---------------- SATA (gewinkelt, Öffnungen nach rechts)
  const sata = new THREE.Group();
  {
    const tex = portFaceSata();
    [[700, 700, 778, 742], [700, 750, 778, 792]].forEach(f => {
      const a = R(...f);
      const b = texFaceBox(a.w, 1.35, a.d, M.plastic, tex, 0, { metalness: 0 }); b.position.set(a.x, 0.675, a.z); sata.add(b);
    });
  }
  root.add(reg(sata, 'sata'));
  lab('sata', 'SATA 6 Gb/s', 'storage', R(...FP.sata).x, 1.8, R(...FP.sata).z);

  // ---------------- CMOS-Batteriehalter
  const bat = new THREE.Group();
  const bc = L(660, 830);
  {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.22, 40, 1, true), M.plastic); ring.position.set(bc.x, 0.11, bc.z); bat.add(ring);
    const floor = cyl(1.2, 0.05, M.plastic, 40); floor.position.set(bc.x, 0.025, bc.z); bat.add(floor);
    const clip = box(0.5, 0.06, 0.9, M.steel); clip.position.set(bc.x + 1.0, 0.36, bc.z); bat.add(clip);
  }
  root.add(reg(bat, 'cmos'));
  slots.bat = { type: 'bat', pos: new THREE.Vector3(bc.x, 0.06, bc.z), rot: 0 };

  // ---------------- Chips
  chip(root, 521, 827, 0.55, 0.5, 0.15, ['25Q128', 'SPI'], 'bios', reg);
  lab('bios', 'BIOS-Chip (UEFI)', 'rom', L(521, 827).x, 0.7, L(521, 827).z);
  chip(root, 72, 675, 1.25, 1.25, 0.15, ['iTE', 'IT8689E'], 'superio', reg, true);
  lab('superio', 'Super-I/O', 'io', L(72, 675).x, 0.8, L(72, 675).z);
  chip(root, 62, 777, 0.7, 0.7, 0.12, ['Realtek', 'ALC897'], 'codec', reg, true);
  lab('codec', 'Audio-Codec', 'io', L(62, 777).x, 0.7, L(62, 777).z);
  chip(root, 92, 580, 0.6, 0.6, 0.12, ['Realtek', '8111H'], 'lan', reg, true);
  lab('lan', 'LAN-Chip', 'io', L(92, 580).x, 0.7, L(92, 580).z);
  chip(root, 430, 840, 0.45, 0.45, 0.1, ['GL850G'], 'usbhub', reg);
  // Quarze
  const xtal = (px, py, id) => { const p = L(px, py); const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 6, 12), M.steel); c.rotation.z = Math.PI / 2; c.position.set(p.x, 0.17, p.z); c.castShadow = true; g.add(c); root.add(reg(g, id)); };
  xtal(612, 812, 'crystal'); xtal(545, 712, 'crystal');
  lab('crystal', 'Quarz (Takt)', 'clk', L(545, 712).x, 0.6, L(545, 712).z);
  // Audio-Kondensatoren (gold)
  [[60, 830], [74, 830], [60, 845], [74, 845]].forEach(([x, y]) => { const p = L(x, y); const c = cyl(0.22, 0.6, M.brass); c.position.set(p.x, 0.3, p.z); root.add(c); });
  // weitere kleine ICs
  [[254, 51, 0.5], [205, 410, 0.45], [700, 385, 0.5], [660, 740, 0.5], [600, 760, 0.45], [380, 445, 0.4], [700, 560, 0.45], [150, 650, 0.5], [130, 760, 0.45], [580, 540, 0.4]]
    .forEach(([x, y, s]) => chip(root, x, y, s, s, 0.09, ['', ''], null));

  // ---------------- Rückseitige I/O-Blende
  const io = new THREE.Group();
  {
    const stacks = [
      [38, 78, 'ps2usb', 2.4], [150, 195, 'hdmi', 1.3], [215, 260, 'dp', 1.4], [290, 335, 'usbc_a', 1.6], [360, 420, 'lanusb', 2.9], [435, 470, 'audio', 2.5],
    ];
    for (const [y0, y1, kind, h] of stacks) {
      const a = L(22, y0), b = L(22, y1);
      const d = b.z - a.z, w = 2.0;
      const m = texFaceBox(w, h, d, M.steel, portFaceTexture(kind), 1, { metalness: 0.85, roughness: 0.3 });
      m.position.set(-BOARD.w / 2 + w / 2 - 0.35, h / 2, (a.z + b.z) / 2);
      io.add(m);
    }
  }
  root.add(reg(io, 'io'));
  lab('io', 'I/O-Anschlüsse', 'io', -BOARD.w / 2 + 0.6, 3.2, L(0, 250).z);

  // ---------------- Stiftleisten / Header
  const hdr = (id, px, py, cols, rows, opts = {}) => {
    const p = L(px, py); const g = new THREE.Group();
    const pitch = 0.254, w = cols * pitch + 0.08, d = rows * pitch + 0.08;
    const vert = opts.vertical;
    const W = vert ? d : w, D = vert ? w : d;
    if (opts.shroud) {
      const s = box(W + 0.35, 0.9, D + 0.35, opts.shroudMat || M.plastic); s.position.set(p.x, 0.45, p.z); g.add(s);
    } else {
      const bse = box(W, 0.25, D, opts.mat || M.plastic); bse.position.set(p.x, 0.125, p.z); g.add(bse);
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (opts.skip && opts.skip(i, j)) continue;
      const lx = -(cols - 1) * pitch / 2 + i * pitch, lz = -(rows - 1) * pitch / 2 + j * pitch;
      const mx = vert ? lz : lx, mz = vert ? lx : lz;
      const mtx = new THREE.Matrix4().makeTranslation(p.x + mx, opts.shroud ? 0.45 : 0.5, p.z + mz);
      pinMatrices.push(mtx);
    }
    if (opts.wall) { const wl = box(vert ? 0.08 : W, 0.6, vert ? D : 0.08, M.plasticWhite); wl.position.set(p.x + (vert ? -W / 2 : 0), 0.3, p.z + (vert ? 0 : -D / 2)); g.add(wl); }
    root.add(id ? reg(g, id) : g);
    return g;
  };
  const fan = (px, py, vertical) => hdr('fans', px, py, 4, 1, { vertical, wall: true, mat: M.plasticGrey });
  fan(130, 94); fan(548, 34); fan(583, 34); fan(722, 312, true); fan(720, 348, true); fan(555, 882);
  lab('fans', 'Lüfteranschluss', 'io', L(130, 94).x, 0.9, L(130, 94).z);
  hdr('rgb', 618, 32, 4, 1, { skip: (i) => i === 2 }); hdr('rgb', 675, 32, 4, 1); hdr('rgb', 262, 885, 4, 1, { skip: (i) => i === 2 }); hdr('rgb', 304, 885, 4, 1);
  hdr('fpanel', 672, 893, 10, 2, { skip: (i, j) => i === 9 && j === 0 });
  lab('fpanel', 'Front-Panel', 'io', L(672, 893).x, 0.9, L(672, 893).z);
  hdr('faudio', 95, 893, 5, 2, { skip: (i, j) => i === 3 && j === 1 });
  hdr('com', 162, 893, 5, 2, { skip: (i, j) => i === 4 && j === 1 });
  hdr('tpm', 344, 893, 6, 2, { skip: (i, j) => i === 5 && j === 1 });
  hdr('fusb', 393, 893, 5, 2, { skip: (i, j) => i === 4 && j === 0 });
  hdr('fusb', 442, 893, 5, 2, { skip: (i, j) => i === 4 && j === 0 });
  hdr('fu32', 720, 450, 10, 2, { vertical: true, shroud: true, shroudMat: M.plastic });
  hdr('spdif', 128, 857, 3, 1, { vertical: true });
  hdr('clrcmos', 625, 877, 2, 1);
  hdr('rst', 580, 880, 2, 1);
  lab('clrcmos', 'Clear CMOS', 'rom', L(625, 877).x, 0.8, L(625, 877).z - 0.6);
  // USB-C-Header (intern)
  { const g = new THREE.Group(); const p = L(674, 515); const b = box(0.45, 0.55, 1.4, M.steelDark); b.position.set(p.x, 0.275, p.z); g.add(b); root.add(reg(g, 'fu32c')); }
  // Taster
  const btn = (px, py, id) => { const p = L(px, py); const g = new THREE.Group(); const b = box(0.6, 0.3, 0.6, M.steel); b.position.set(p.x, 0.15, p.z); g.add(b); const k = cyl(0.17, 0.2, M.plastic, 16); k.position.set(p.x, 0.38, p.z); g.add(k); root.add(reg(g, id)); };
  btn(497, 890, 'qflash'); btn(600, 885, 'rstsw');
  // Debug-LEDs (CPU, DRAM, VGA, BOOT)
  const debugLeds = {};
  {
    const g = new THREE.Group();
    [['CPU', 720, 885], ['DRAM', 734, 885], ['VGA', 720, 905], ['BOOT', 734, 905]].forEach(([n, x, y]) => {
      const p = L(x, y);
      const mat = new THREE.MeshStandardMaterial({ color: 0x3a1010, emissive: 0x000000, roughness: 0.3 });
      const led = box(0.3, 0.14, 0.18, mat); led.position.set(p.x, 0.07, p.z); g.add(led);
      debugLeds[n] = mat;
    });
    const q = L(518, 870); const qm = new THREE.MeshStandardMaterial({ color: 0x103a10, emissive: 0x000000, roughness: 0.3 }); debugLeds.QFLED = qm; const ql = box(0.25, 0.12, 0.15, qm); ql.position.set(q.x, 0.06, q.z); g.add(ql);
    root.add(reg(g, 'debugled'));
  }
  lab('debugled', 'Debug-LEDs', 'rom', L(727, 895).x, 0.8, L(727, 895).z);

  // Gesammelte Pins
  {
    const pinGeo = new THREE.BoxGeometry(0.064, 0.62, 0.064);
    const im = new THREE.InstancedMesh(pinGeo, M.gold, pinMatrices.length);
    pinMatrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = true; root.add(im);
  }

  // ---------------- Kleinteile (SMD-Widerstände/Kondensatoren) + Kondensatoren
  {
    const n = 450, geo = new THREE.BoxGeometry(0.1, 0.05, 0.05);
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
    // Feststoffkondensatoren an verschiedenen Stellen
    [[180, 120], [205, 120], [690, 270], [690, 295], [660, 560], [690, 760], [620, 720], [120, 520], [120, 545], [528, 728], [560, 840]].forEach(([x, y]) => cap(root, x, y, 0.25, 0.8));   // (früher 300/700 – saß unter der SSD in M2P_SB)
  }

  scene.add(root);
  return { root, pick, labels, slots, socket, debugLeds, m2aOrigin: m2aInfo.o, m2pOrigin: m2pInfo.o };
}

// ---------------- Hilfsfunktionen
export function cap(parent, px, py, rad, h) {
  const p = L(px, py);
  const c = cyl(rad, h, M.capBody, 20); c.position.set(p.x, h / 2, p.z); parent.add(c);
  const t = cyl(rad * 1.01, 0.04, M.capTop, 20); t.position.set(p.x, h, p.z); parent.add(t);
}
export function chip(parent, px, py, w, d, h, lines, id, reg, legs = false) {
  const p = L(px, py);
  const g = new THREE.Group();
  const c = texTopBox(w, h, d, M.chip, chipTexture(lines, { dot: true }));
  c.position.set(p.x, h / 2 + 0.02, p.z); g.add(c);
  if (legs) {
    const n = Math.max(6, Math.round(w / 0.06));
    const lg = new THREE.BoxGeometry(0.025, 0.03, 0.12);
    const im = new THREE.InstancedMesh(lg, M.steel, n * 4);
    const m = new THREE.Matrix4(); let k = 0;
    for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
      const t = -w / 2 + 0.06 + i * (w - 0.12) / (n - 1);
      if (s < 2) m.makeTranslation(p.x + t, 0.02, p.z + (s ? 1 : -1) * (d / 2 + 0.05));
      else { m.makeRotationY(Math.PI / 2); m.setPosition(p.x + (s === 3 ? 1 : -1) * (w / 2 + 0.05), 0.02, p.z + t); }
      im.setMatrixAt(k++, m);
    }
    g.add(im);
  }
  parent.add(id && reg ? reg(g, id) : g);
}
export function frameMesh(ow, od, iw, id, t, mat) {
  const s = new THREE.Shape();
  s.moveTo(-ow / 2, -od / 2); s.lineTo(ow / 2, -od / 2); s.lineTo(ow / 2, od / 2); s.lineTo(-ow / 2, od / 2); s.closePath();
  const h = new THREE.Path();
  h.moveTo(-iw / 2, -id / 2); h.lineTo(-iw / 2, id / 2); h.lineTo(iw / 2, id / 2); h.lineTo(iw / 2, -id / 2); h.closePath();
  s.holes.push(h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function portFaceSata() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#16171a'; g.fillRect(0, 0, 256, 256);
  [[20, 30], [20, 150], [140, 30], [140, 150]].forEach(([x, y]) => {
    g.fillStyle = '#030303'; g.fillRect(x, y, 96, 70);
    g.fillStyle = '#1e1f22'; g.fillRect(x + 8, y + 10, 70, 18); g.fillRect(x + 70, y + 10, 8, 40);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
