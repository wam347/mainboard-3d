// Datenstrom: Busse als leuchtende Wege mit wandernden Partikeln
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { L } from './layout.js';

export const BUS_TYPES = {
  power:   { name: 'Stromversorgung', color: '#facc15' },
  signal:  { name: 'Steuersignal', color: '#f472b6' },
  clock:   { name: 'Takt', color: '#fb923c' },
  spi:     { name: 'Firmware (SPI)', color: '#22d3ee' },
  dmi:     { name: 'DMI (CPU ↔ Chipsatz)', color: '#f97316' },
  ram:     { name: 'Arbeitsspeicher', color: '#22c55e' },
  pcie:    { name: 'PCI Express', color: '#a855f7' },
  storage: { name: 'Massenspeicher', color: '#3b82f6' },
  io:      { name: 'Peripherie', color: '#cbd5e1' },
  video:   { name: 'Bildsignal', color: '#e879f9' },
};

// Wege in Layout-Pixeln (wie board.js). Ein Bus kann mehrere Teilwege haben.
export const BUSES = [
  { id: '5vsb', type: 'power', name: '5 V Standby', bw: 'liegt immer an', paths: [[[722, 252], [700, 330], [700, 560], [640, 625]]] },
  { id: 'rtc', type: 'power', name: 'Batterie → RTC/CMOS', bw: '3 V, wenige µA', paths: [[[660, 815], [645, 760], [625, 698]], [[612, 812], [630, 760]]] },
  { id: 'pwrbtn', type: 'signal', name: 'Einschalttaster', bw: 'Kontakt geschlossen', paths: [[[672, 880], [672, 780], [645, 698]]] },
  { id: 'pson', type: 'signal', name: 'PS_ON → Netzteil', bw: 'Netzteil einschalten', paths: [[[600, 612], [640, 560], [690, 300], [712, 252]]] },
  { id: 'psu24', type: 'power', name: '24-Pin: 12 V / 5 V / 3,3 V', bw: 'Hauptversorgung', paths: [[[725, 185], [680, 185], [680, 560], [640, 610]], [[703, 160], [650, 120], [560, 60]], [[703, 220], [480, 520], [300, 545]]] },
  { id: 'eps', type: 'power', name: '8-Pin: 12 V für die CPU', bw: 'bis ca. 300 W', paths: [[[170, 62], [175, 110], [200, 125]], [[200, 42], [300, 60], [340, 80]]] },
  { id: 'vcore', type: 'power', name: 'Vcore (VRM → CPU)', bw: 'ca. 0,7–1,5 V, >100 A', paths: [[[262, 240], [330, 270]], [[285, 160], [340, 200]], [[405, 135], [395, 185]], [[340, 135], [360, 185]]] },
  { id: 'xtal', type: 'clock', name: 'Quarz → Chipsatz', bw: 'Referenztakt', paths: [[[545, 712], [570, 690]]] },
  { id: 'bclk', type: 'clock', name: 'BCLK → CPU', bw: '100 MHz', paths: [[[590, 612], [540, 540], [470, 360]]] },
  { id: 'spi', type: 'spi', name: 'SPI (BIOS-Chip ↔ Chipsatz)', bw: 'ca. 50 MB/s', paths: [[[521, 827], [521, 760], [585, 700]]] },
  { id: 'dmi', type: 'dmi', name: 'DMI 4.0 x4', bw: 'ca. 8 GB/s', bidir: true, paths: [[[570, 612], [520, 545], [520, 470], [462, 385]]] },
  { id: 'ddrA', type: 'ram', name: 'DDR5 Kanal A', bw: 'ca. 45 GB/s (DDR5-5600)', bidir: true, paths: [[[470, 230], [555, 230], [555, 140]], [[470, 245], [582, 245], [582, 420]]] },
  { id: 'ddrB', type: 'ram', name: 'DDR5 Kanal B', bw: 'ca. 45 GB/s (DDR5-5600)', bidir: true, paths: [[[470, 330], [610, 330], [610, 160]], [[470, 345], [637, 345], [637, 440]]] },
  { id: 'pcie16', type: 'pcie', name: 'PCIe 5.0 x16 (CPU → Grafik)', bw: 'ca. 64 GB/s', bidir: true, paths: [[[380, 402], [380, 460], [300, 530], [300, 559]]] },
  { id: 'm2a', type: 'storage', name: 'PCIe 4.0 x4 (CPU ↔ M2A_CPU)', bw: 'ca. 8 GB/s', bidir: true, paths: [[[445, 402], [470, 450], [470, 505], [380, 505]]] },
  { id: 'm2p', type: 'storage', name: 'PCIe 4.0 x4 (Chipsatz ↔ M2P_SB)', bw: 'ca. 8 GB/s', bidir: true, paths: [[[556, 662], [470, 668], [380, 668]]] },
  { id: 'sata', type: 'storage', name: 'SATA 6 Gb/s', bw: 'ca. 0,6 GB/s', bidir: true, paths: [[[668, 660], [700, 700], [740, 722]], [[668, 680], [700, 770], [740, 770]]] },
  { id: 'pcie1', type: 'pcie', name: 'PCIe 3.0 x1 (Chipsatz)', bw: 'ca. 1 GB/s', bidir: true, paths: [[[556, 690], [470, 739], [300, 739]], [[540, 700], [470, 800], [300, 800]], [[530, 700], [460, 860], [300, 860]], [[556, 600], [520, 617], [300, 617]]] },
  { id: 'usb', type: 'io', name: 'USB', bw: '0,48–20 Gbit/s', bidir: true, paths: [[[556, 625], [505, 590], [120, 590], [110, 320], [45, 312]], [[110, 320], [100, 60], [45, 58]], [[600, 700], [430, 840], [442, 893]]] },
  { id: 'lan', type: 'io', name: 'LAN (PCIe x1 → Netzwerkchip)', bw: '1 Gbit/s', bidir: true, paths: [[[556, 640], [505, 600], [100, 600], [92, 580]], [[92, 580], [70, 420], [45, 392]]] },
  { id: 'audio', type: 'io', name: 'HD Audio', bw: 'Audiodaten', bidir: true, paths: [[[556, 680], [480, 785], [62, 785]], [[62, 770], [55, 470], [45, 452]]] },
  { id: 'espi', type: 'io', name: 'eSPI (Chipsatz ↔ Super-I/O)', bw: 'Lüfter, Sensoren, PS/2', bidir: true, paths: [[[556, 670], [480, 715], [72, 715], [72, 690]]] },
  { id: 'display', type: 'video', name: 'Bild (integrierte Grafik)', bw: 'HDMI / DisplayPort', paths: [[[320, 300], [285, 395], [120, 400], [70, 210], [45, 172]], [[70, 230], [45, 237]]] },
  { id: 'gpuout', type: 'video', name: 'Bild (Grafikkarte)', bw: 'HDMI / DisplayPort', paths: [[[200, 559], [60, 559], [10, 559]]] },
];

export function createFlow(scene, list = BUSES) {
  const root = new THREE.Group(); root.name = 'flow'; scene.add(root);
  const sphere = new THREE.SphereGeometry(0.24, 10, 8);
  const buses = {};
  const H = 0.9; // Höhe über der Platine
  for (const def of list) {
    const color = new THREE.Color(BUS_TYPES[def.type].color);
    const b = { ...def, color, level: 0, target: 0, dir: 1, error: false, t: Math.random(), curves: [], tubes: [], ims: [] };
    const tubeMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false, blending: THREE.AdditiveBlending, depthWrite: false });
    const dotMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    b.tubeMat = tubeMat; b.dotMat = dotMat;
    let longest = null;
    for (const pts of def.paths) {
      const cp = new THREE.CurvePath();
      const v = pts.map(([x, y]) => { const p = L(x, y); return new THREE.Vector3(p.x, H, p.z); });
      for (let i = 0; i < v.length - 1; i++) cp.add(new THREE.LineCurve3(v[i], v[i + 1]));
      const len = cp.getLength();
      const tube = new THREE.Mesh(new THREE.TubeGeometry(cp, Math.max(8, v.length * 12), 0.11, 6), tubeMat);
      tube.renderOrder = 20; tube.visible = false; root.add(tube);
      const n = Math.max(3, Math.ceil(len / 1.3));
      const im = new THREE.InstancedMesh(sphere, dotMat, n); im.renderOrder = 21; im.visible = false; im.frustumCulled = false; root.add(im);
      b.curves.push({ cp, len, n }); b.tubes.push(tube); b.ims.push(im);
      if (!longest || len > longest.len) longest = { cp, len };
    }
    // Beschriftung am Bus
    const el = document.createElement('div'); el.className = 'bus-label'; el.style.setProperty('--c', BUS_TYPES[def.type].color);
    el.innerHTML = `<b>${def.name}</b><span>${def.bw}</span>`;
    const lo = new CSS2DObject(el); lo.position.copy(longest.cp.getPointAt(0.5)); lo.position.y += 0.4; lo.visible = false; root.add(lo);
    b.label = lo; b.labelEl = el;
    buses[def.id] = b;
  }

  const m = new THREE.Matrix4(), pos = new THREE.Vector3();
  let showLabels = true;
  function update(dt) {
    for (const b of Object.values(buses)) {
      b.level += (b.target - b.level) * Math.min(1, dt * 5);
      const vis = b.level > 0.01;
      b.tubeMat.opacity = b.level * (b.error ? 0.7 : 0.5);
      b.dotMat.opacity = b.level;
      b.tubeMat.color.copy(b.error ? ERR : b.color); b.dotMat.color.copy(b.error ? ERR : b.color);
      b.label.visible = vis && b.target > 0 && showLabels && b.showLabel !== false;
      b.labelEl.classList.toggle('err', b.error);
      if (!b.error) b.t += dt * (b.speed || 0.35);
      b.tubes.forEach(t => t.visible = vis); b.ims.forEach(i => i.visible = vis);
      if (!vis) continue;
      b.curves.forEach((c, ci) => {
        const im = b.ims[ci];
        const step = 1 / c.n;
        for (let i = 0; i < c.n; i++) {
          const back = b.bidir && b.dir === 0 ? i % 2 === 1 : b.dir === -1;
          let u = ((b.t * 4 / Math.max(2, c.len)) * 6 + i * step) % 1;
          if (b.error) u = Math.min(u, 0.55 + (i % 3) * 0.05);
          if (back) u = 1 - u;
          c.cp.getPointAt(u, pos);
          const s = b.error ? 1.2 : 1;
          m.makeScale(s, s, s); m.setPosition(pos);
          im.setMatrixAt(i, m);
        }
        im.instanceMatrix.needsUpdate = true;
      });
    }
  }
  const ERR = new THREE.Color('#ef4444');
  return {
    buses, update,
    set(ids, opts = {}) {
      for (const b of Object.values(buses)) {
        const on = ids.includes(b.id);
        if (on) { b.target = 1; b.error = !!(opts.error && opts.error.includes(b.id)); b.dir = opts.dir?.[b.id] ?? (b.bidir ? 0 : 1); b.showLabel = opts.labels ? opts.labels.includes(b.id) : true; }
        else if (!opts.keep) { b.target = 0; b.error = false; }
        else if (opts.keep && b.target > 0 && !ids.includes(b.id)) { b.target = opts.dim ?? 0.25; b.showLabel = false; b.error = false; }
      }
    },
    off() { for (const b of Object.values(buses)) { b.target = 0; b.error = false; } },
    setLabels(v) { showLabels = v; },
  };
}
