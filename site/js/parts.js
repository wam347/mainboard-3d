// Herausnehmbare Komponenten. Ursprung jeder Gruppe = Einsteck-Bezugspunkt des Steckplatzes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { M, box, cyl, texTopBox, texFaceBox } from './layout.js';
import { chipTexture, ihsTexture, ramPcbTexture, labelTexture, goldFingerTexture, heatsinkTexture, portFaceTexture, gpuShroudTexture, amdIhsTexture } from './textures.js';

// ---------------------------------------------------------------- CPU
export function buildCPU(model) {
  if (model.socket === 'AM4') return buildCPUAM4(model);
  const g = new THREE.Group();
  const sub = box(3.75, 0.12, 4.5, M.greenPcb); sub.position.y = 0.06; g.add(sub);
  // goldene Ecke + Kerben
  const tri = new THREE.Mesh(new THREE.CircleGeometry(0.28, 3), M.gold); tri.rotation.x = -Math.PI / 2; tri.position.set(-1.62, 0.125, 2.0); g.add(tri);
  [-1, 1].forEach(s => { const n = box(0.2, 0.125, 0.35, M.plastic); n.position.set(s * 1.9, 0.06, -1.2); g.add(n); });
  // SMD-Kondensatoren auf dem Substrat
  for (let i = 0; i < 14; i++) { const c = box(0.12, 0.05, 0.06, M.smdCap); c.position.set(-1.6 + (i % 7) * 0.12, 0.14, (i < 7 ? -2.05 : 2.05)); g.add(c); }
  // Heatspreader (IHS)
  const ihsGeo = new RoundedBoxGeometry(3.1, 0.3, 3.75, 2, 0.08);
  const ihsMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd1, metalness: 1, roughness: 0.32 });
  const ihsTop = new THREE.MeshStandardMaterial({ map: ihsTexture(model), metalness: 0.85, roughness: 0.35 });
  const ihs = new THREE.Mesh(ihsGeo, [ihsMat, ihsMat, ihsTop, ihsMat, ihsMat, ihsMat]);
  ihs.position.y = 0.12 + 0.15; ihs.castShadow = ihs.receiveShadow = true; g.add(ihs);
  g.userData.setModel = (m) => { ihsTop.map.dispose(); ihsTop.map = ihsTexture(m); ihsTop.needsUpdate = true; };
  return g;
}

// AMD Ryzen für AM4: PGA – 1331 Pins an der Unterseite der CPU, quadratisch 4 × 4 cm
function buildCPUAM4(model) {
  const g = new THREE.Group();
  const sub = box(4.0, 0.12, 4.0, M.greenPcb); sub.position.y = 0.06; g.add(sub);
  // Pins nach unten
  const n = 30, pinGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 5);
  const im = new THREE.InstancedMesh(pinGeo, M.gold, n * n); let k = 0; const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i > 10 && i < 19 && j > 10 && j < 19) continue; m.makeTranslation(-1.85 + i * 3.7 / (n - 1), -0.1, -1.85 + j * 3.7 / (n - 1)); im.setMatrixAt(k++, m); }
  im.count = k; g.add(im);
  const tri = new THREE.Mesh(new THREE.CircleGeometry(0.25, 3), M.gold); tri.rotation.x = -Math.PI / 2; tri.position.set(-1.75, 0.125, 1.75); g.add(tri);
  const ihsGeo = new RoundedBoxGeometry(3.5, 0.3, 3.5, 2, 0.1);
  const ihsMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd1, metalness: 1, roughness: 0.32 });
  const ihsTop = new THREE.MeshStandardMaterial({ map: amdIhsTexture(model), metalness: 0.85, roughness: 0.35 });
  const ihs = new THREE.Mesh(ihsGeo, [ihsMat, ihsMat, ihsTop, ihsMat, ihsMat, ihsMat]);
  ihs.position.y = 0.12 + 0.15; ihs.castShadow = ihs.receiveShadow = true; g.add(ihs);
  g.userData.setModel = (mm) => { ihsTop.map.dispose(); ihsTop.map = amdIhsTexture(mm); ihsTop.needsUpdate = true; };
  return g;
}

// ---------------------------------------------------------------- Boxed-Kühler
export function buildCooler() {
  const g = new THREE.Group();
  const base = 0.77;
  const slug = cyl(1.6, 0.35, new THREE.MeshStandardMaterial({ color: 0xc87a45, metalness: 1, roughness: 0.35 }), 40);
  slug.position.y = base + 0.175; g.add(slug);
  const paste = cyl(1.5, 0.02, new THREE.MeshStandardMaterial({ color: 0x9da3aa, roughness: 0.9 }), 32); paste.position.y = base + 0.01; g.add(paste);
  // Radiale Lamellen (Aluminium)
  const n = 56, finGeo = new THREE.BoxGeometry(2.9, 2.5, 0.05);
  const fins = new THREE.InstancedMesh(finGeo, M.alu, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + 0.35);
    m.compose(new THREE.Vector3(Math.cos(a) * 2.75, base + 1.6, Math.sin(a) * 2.75), q, new THREE.Vector3(1, 1, 1));
    fins.setMatrixAt(i, m);
  }
  fins.castShadow = true; g.add(fins);
  const core = cyl(1.4, 2.5, M.alu, 32); core.position.y = base + 1.6; g.add(core);
  // Lüfterrahmen + Arme zu den Push-Pins (78 x 78 mm Lochabstand)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.18, 10, 64), M.plastic); ring.rotation.x = Math.PI / 2; ring.position.y = base + 2.95; g.add(ring);
  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 4.45, 0.55, 64, 1, true), M.plastic); shroud.position.y = base + 3.0; g.add(shroud);
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    const arm = box(1.6, 0.25, 0.6, M.plastic); arm.position.set(sx * 3.4, base + 2.9, sz * 3.4); arm.rotation.y = Math.atan2(sz, -sx) + Math.PI; g.add(arm);
    const pin = cyl(0.22, base + 3.1, M.plastic, 16); pin.position.set(sx * 3.9, (base + 3.1) / 2, sz * 3.9); g.add(pin);
    const cap = cyl(0.3, 0.2, M.plasticWhite, 16); cap.position.set(sx * 3.9, base + 3.2, sz * 3.9); g.add(cap);
  });
  // Rotor
  const rotor = new THREE.Group(); rotor.position.y = base + 3.05; g.add(rotor);
  const hub = cyl(1.25, 0.5, M.plastic, 32); rotor.add(hub);
  const sticker = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32), new THREE.MeshStandardMaterial({ map: chipTexture(['CPU', 'FAN', '12V'], { bg: '#202226', fg: '#cfd3d8', dot: false }) }));
  sticker.rotation.x = -Math.PI / 2; sticker.position.y = 0.26; rotor.add(sticker);
  for (let i = 0; i < 9; i++) {
    const blade = box(2.9, 0.05, 1.05, M.plastic);
    const holder = new THREE.Group(); holder.rotation.y = i / 9 * Math.PI * 2;
    blade.position.x = 2.65; blade.rotation.x = 0.45; holder.add(blade); rotor.add(holder);
  }
  // Lüfterkabel
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.0, base + 2.9, -3.2), new THREE.Vector3(3.6, base + 3.4, -5.0), new THREE.Vector3(4.6, 1.2, -7.0)]), 24, 0.08, 8), M.rubber);
  g.add(cable);
  g.userData.rotor = rotor;
  return g;
}

// ---------------------------------------------------------------- DDR5-Modul
export function buildRAM(idx = 0, ddr4 = false) {
  const g = new THREE.Group();
  const Lz = 13.33, H = 3.1, T = 0.12;
  const pcbTex = ramPcbTexture();
  const side = new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.5, metalness: 0.15 });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(T, H, Lz), [side, side, M.greenPcb, M.greenPcb, M.greenPcb, M.greenPcb]);
  pcb.position.y = H / 2; pcb.castShadow = pcb.receiveShadow = true; g.add(pcb);
  // Kerbe (Notch) – leicht außermittig
  const notch = box(T + 0.02, 0.4, 0.25, new THREE.MeshStandardMaterial({ color: 0x0a0a0a })); notch.position.set(0, 0.1, 0.55); notch.visible = false; g.add(notch);
  // 8 DRAM-Chips (1Rx8) + PMIC + SPD-Hub
  const dramTex = chipTexture(ddr4 ? ['DDR4', '8Gb', 'x8'] : ['DDR5', '16Gb', 'x8'], { dot: true });
  for (let i = 0; i < 8; i++) {
    const z = (i < 4 ? -5.6 : 1.35) + (i % 4) * 1.42;
    const c = texFaceBox(0.1, 1.1, 1.0, M.chip, dramTex, 0, { metalness: 0.1, roughness: 0.5 });
    c.position.set(T / 2 + 0.05, 1.55, z); g.add(c);
  }
  if (!ddr4) { const pmic = texFaceBox(0.08, 0.5, 0.5, M.chip, chipTexture(['PMIC'], { dot: true }), 0); pmic.position.set(T / 2 + 0.04, 1.6, -0.4); g.add(pmic); }
  const spd = texFaceBox(0.06, 0.25, 0.3, M.chip, chipTexture(['SPD'], { dot: false }), 0); spd.position.set(T / 2 + 0.03, 2.7, 0.2); g.add(spd);
  // Aufkleber auf der Rückseite
  const lbl = texFaceBox(0.02, 1.1, 5.5, M.plasticWhite, labelTexture(ddr4 ? ['16GB 2Rx8 PC4-25600', 'DDR4-3200 CL16 1.2V', 'Modul #' + (idx + 1)] : ['16GB 1Rx8 PC5-5600', 'DDR5-5600 CL40 1.1V', 'Modul #' + (idx + 1)], { w: 768, h: 160, barcode: true }), 1, { metalness: 0 });
  lbl.position.set(-T / 2 - 0.01, 1.7, 0); g.add(lbl);
  return g;
}

// ---------------------------------------------------------------- Grafikkarte
export function buildGPU() {
  const g = new THREE.Group();
  const x0 = -9.3, len = 24, h = 11, x1 = x0 + len, cx = (x0 + x1) / 2;
  const pcb = box(len - 0.2, h, 0.16, M.blackPcb); pcb.position.set(cx + 0.1, 1.1 + h / 2, 0); g.add(pcb);
  // PCIe-Kontaktleiste
  const tab = texFaceBox(8.4, 0.9, 0.17, M.blackPcb, goldFingerTexture(40), 4); tab.position.set(0.25, 0.75, 0); g.add(tab);
  // Kühler-Abdeckung (Shroud) auf der +Z-Seite
  const shroudTex = gpuShroudTexture();
  const shroudMat = new THREE.MeshStandardMaterial({ map: shroudTex, metalness: 0.4, roughness: 0.5 });
  const sh = new THREE.Mesh(new RoundedBoxGeometry(len - 1.2, h - 0.6, 3.1, 3, 0.25), [M.heatsink, M.heatsink, M.heatsink, M.heatsink, shroudMat, M.heatsink]);
  sh.position.set(cx + 0.4, 1.1 + h / 2, 1.85); sh.castShadow = sh.receiveShadow = true; g.add(sh);
  // Kühlrippen sichtbar an Ober-/Unterkante
  for (let i = 0; i < 40; i++) { const f = box(0.04, 0.35, 2.6, M.alu); f.position.set(x0 + 1.2 + i * 0.55, 1.1 + h - 0.15, 1.6); g.add(f); }
  // Lüfter
  const fans = [];
  [cx - 5.4, cx + 5.4].forEach(fx => {
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.15, 8, 48), M.heatsinkGrey); ringM.position.set(fx, 1.1 + h / 2, 3.42); g.add(ringM);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(4.25, 48), new THREE.MeshStandardMaterial({ color: 0x050506 })); hole.position.set(fx, 1.1 + h / 2, 3.41); g.add(hole);
    const rot = new THREE.Group(); rot.position.set(fx, 1.1 + h / 2, 3.45); g.add(rot);
    const hub = cyl(1.2, 0.3, M.plastic, 32); hub.rotation.x = Math.PI / 2; rot.add(hub);
    const st = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32), new THREE.MeshStandardMaterial({ color: 0x8a9098, metalness: 0.6, roughness: 0.4 })); st.position.z = 0.16; rot.add(st);
    for (let i = 0; i < 11; i++) {
      const hld = new THREE.Group(); hld.rotation.z = i / 11 * Math.PI * 2;
      const b = box(3.0, 1.05, 0.05, M.plastic); b.position.x = 2.65; b.rotation.x = 0.5; hld.add(b); rot.add(hld);
    }
    fans.push(rot);
  });
  // Backplate (-Z)
  const bp = box(len - 0.8, h - 0.4, 0.12, M.heatsinkGrey); bp.position.set(cx + 0.4, 1.1 + h / 2, -0.25); g.add(bp);
  // Slotblech (2 Slots breit) mit Anschlüssen (HDMI/DP): sitzt bündig vor der Platine,
  // oben zur Karte hin umgebogen – dort greifen die Schrauben am Gehäuse
  const BRZ = 2.0, BRW = 4.0;                       // Mitte und Breite (deckt genau 2 Slotblenden ab)
  const br = texFaceBox(0.1, 12.4, BRW, M.steel, portFaceTexture('gpuio', 256, 512), 1, { metalness: 0.9, roughness: 0.3 });
  br.position.set(x0 - 0.1, 6.9, BRZ); g.add(br);
  const steelB = new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.9, roughness: 0.3 });
  const fold = box(0.75, 0.08, BRW, steelB); fold.position.set(x0 - 0.1 + 0.37, 13.06, BRZ); g.add(fold);
  // Schraubschlitze in der Umbiegung
  [BRZ - 1.0, BRZ + 1.0].forEach(z => { const sl = box(0.3, 0.1, 0.36, M.plastic); sl.position.set(x0 + 0.42, 13.07, z); g.add(sl); });
  // Halterungswinkel: verbinden Slotblech und Platine / Kühler
  [2.2, 10.2].forEach(y => { const t = box(1.3, 0.9, 0.08, steelB); t.position.set(x0 + 0.55, y, 0.13); g.add(t); });
  const sideFoot = box(0.9, 10.8, 0.1, steelB); sideFoot.position.set(x0 + 0.4, 1.1 + h / 2, 3.45); g.add(sideFoot);
  // 8-Pin-PCIe-Stromanschluss oben: Buchse mit Rastnase und 2×4 Kontaktöffnungen
  const PW = new THREE.Vector3(x1 - 4.5, 1.1 + h, 0.6);
  const pw = box(2.0, 1.0, 0.95, M.plastic); pw.position.set(PW.x, PW.y + 0.5, PW.z); g.add(pw);
  const holeM = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1 });
  for (let i = 0; i < 8; i++) { const hh = box(0.32, 0.03, 0.3, holeM); hh.position.set(PW.x - 0.72 + (i % 4) * 0.48, PW.y + 1.005, PW.z + (i < 4 ? -0.22 : 0.22)); g.add(hh); }
  const nose = box(0.5, 0.35, 0.18, M.plastic); nose.position.set(PW.x, PW.y + 0.65, PW.z + 0.56); g.add(nose);
  g.userData.plug = PW.clone().setY(PW.y + 1.0);   // Oberkante der Buchse (für das PCIe-Kabel)
  // GPU-Chip & VRAM auf der Rückseite angedeutet (durch Backplate verdeckt)
  g.userData.fans = fans;
  return g;
}

// ---------------------------------------------------------------- NVMe-SSD (M.2 2280)
export function buildNVMe(n = 1) {
  const g = new THREE.Group();
  const len = 8.0, w = 2.2;
  const pcb = box(len, 0.08, w, M.blackPcb); pcb.position.set(-len / 2 + 0.4, 0, 0); g.add(pcb);
  const gold = texTopBox(0.42, 0.085, 2.0, M.blackPcb, goldFingerTexture(30)); gold.position.set(0.2, 0.002, 0); g.add(gold);
  const ctrl = texTopBox(0.9, 0.12, 0.9, M.chip, chipTexture(['PCIe 4.0', 'NVMe', 'CTRL'])); ctrl.position.set(-1.3, 0.1, 0); g.add(ctrl);
  const dram = texTopBox(0.8, 0.1, 0.6, M.chip, chipTexture(['DRAM', 'Cache'])); dram.position.set(-2.6, 0.09, 0); g.add(dram);
  [-4.1, -5.9].forEach(x => { const nand = texTopBox(1.4, 0.12, 1.3, M.chip, chipTexture(['3D TLC', 'NAND', '512GB'])); nand.position.set(x, 0.1, 0); g.add(nand); });
  const lbl = texTopBox(2.0, 0.01, 1.9, M.plasticWhite, labelTexture(['NVMe SSD ' + (n === 1 ? '1 TB' : '512 GB'), 'M.2 2280', 'PCIe 4.0 x4'], { w: 256, h: 256, bar: '#3b82f6' }), { metalness: 0 });
  lbl.position.set(-7.0, 0.05, 0); g.add(lbl);
  const notch = box(0.4, 0.09, 0.4, M.brass); notch.position.set(-7.45, 0.03, 0); g.add(notch);
  const screw = new THREE.Group(); screw.position.set(-7.45, 0.1, 0); g.add(screw);
  const sh = cyl(0.28, 0.12, M.steelDark, 16); screw.add(sh);
  const x1 = box(0.36, 0.03, 0.06, M.plastic); x1.position.y = 0.07; screw.add(x1); const x2 = box(0.06, 0.03, 0.36, M.plastic); x2.position.y = 0.07; screw.add(x2);
  g.userData.screw = screw;
  return g;
}

// ---------------------------------------------------------------- M.2-Kühlkörper
export function buildM2Heatsink() {
  const g = new THREE.Group();
  const x0 = -9.55, x1 = 1.48, w = 2.4, len = x1 - x0;
  const t = heatsinkTexture(1024, 224, { sx: 0.22, sy: 0.5, stripes: [[-80, 40, '#8b9096'], [-26, 16, '#6c7177'], [6, 8, '#a1a7ad']] });
  const hs = texTopBox(len, 0.6, w, M.heatsink, t, { metalness: 0.7, roughness: 0.4 });
  hs.position.set((x0 + x1) / 2, 0.85, 0); g.add(hs);
  const pad = box(8.2, 0.12, 2.0, new THREE.MeshStandardMaterial({ color: 0x8c96a0, roughness: 0.9 })); pad.position.set(-3.6, 0.5, 0); g.add(pad);
  [x0 + 0.5, x1 - 0.4].forEach(x => { const s = cyl(0.22, 0.12, M.steelDark, 16); s.position.set(x, 1.18, 0); g.add(s); });
  return g;
}

// ---------------------------------------------------------------- CMOS-Batterie CR2032
export function buildBattery() {
  const g = new THREE.Group();
  const top = new THREE.MeshStandardMaterial({ map: chipTexture(['CR2032', '3V', 'Lithium'], { bg: '#c9ccd0', fg: '#3a3c40', dot: false }), metalness: 0.9, roughness: 0.3 });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.32, 48), [M.steel, top, M.steel]);
  c.position.y = 0.16; c.castShadow = true; g.add(c);
  return g;
}

// ---------------------------------------------------------------- Netzteil-Stecker
const ATX_COLORS = ['#f28c28', '#f28c28', '#151515', '#d62828', '#151515', '#d62828', '#151515', '#8a8f96', '#8e44ad', '#f5d000', '#f5d000', '#f28c28',
  '#f28c28', '#2a6dd6', '#151515', '#2e9e44', '#151515', '#151515', '#151515', null, '#d62828', '#d62828', '#d62828', '#151515'];
export function buildATXPlug() {
  const g = new THREE.Group();
  const hs = box(1.2, 1.5, 5.15, M.plastic); hs.position.y = 0.75; g.add(hs);
  const latch = box(0.25, 0.9, 0.55, M.plastic); latch.position.set(0.72, 0.9, 0); g.add(latch);
  for (let i = 0; i < 24; i++) {
    const col = ATX_COLORS[i]; if (!col) continue;
    const row = i < 12 ? 1 : -1, k = i < 12 ? i : 23 - i;
    const x = row * 0.21, z = 2.3 - k * 0.42;
    const pts = [new THREE.Vector3(x, 1.5, z), new THREE.Vector3(x, 2.5, z), new THREE.Vector3(x + 1.6, 2.9, z * 0.6), new THREE.Vector3(x + 3.4, 1.9, z * 0.45), new THREE.Vector3(x + 5.0, -1.4, z * 0.35)]   // rechts um ca. 1/3 gekürzt;
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.075, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
    t.castShadow = true; t.userData.wire = true; g.add(t);
  }
  return g;
}
export function buildEPSPlug() {
  const g = new THREE.Group();
  const hs = box(2.0, 1.4, 1.4, M.plastic); hs.position.y = 0.7; g.add(hs);
  const latch = box(0.5, 0.9, 0.25, M.plastic); latch.position.set(0, 0.85, -0.82); g.add(latch);
  for (let i = 0; i < 8; i++) {
    const x = -0.72 + (i % 4) * 0.48, z = i < 4 ? -0.3 : 0.3;
    const col = i < 4 ? '#f5d000' : '#151515';
    const pts = [new THREE.Vector3(x, 1.4, z), new THREE.Vector3(x, 2.4, z), new THREE.Vector3(x * 0.7, 3.0, z - 2.0), new THREE.Vector3(x * 0.5, 2.0, z - 4.5), new THREE.Vector3(x * 0.4, -1.6, z - 6.5)];
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.08, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
    t.castShadow = true; t.userData.wire = true; g.add(t);
  }
  return g;
}
