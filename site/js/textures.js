// Canvas-Texturen: Platine (Siebdruck, Leiterbahnen), Chip-Aufdrucke, Anschlüsse
import * as THREE from 'three';
import { C, CS, TEX, rng } from './layout.js';

let maxAniso = 8;
export function setAniso(a) { maxAniso = a; }

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function toTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

// ---------------------------------------------------------------- PCB
export function pcbTexture(footprints, silk) {
  const [c, g] = canvas(TEX.w, TEX.h);
  const r = rng(7);
  g.fillStyle = '#131417';
  g.fillRect(0, 0, TEX.w, TEX.h);

  // dezente Rauschstruktur (Lötstopplack)
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(255,255,255,${r() * 0.025})`;
    g.fillRect(r() * TEX.w, r() * TEX.h, 2, 2);
  }

  // Design-Streifen (diagonal wie beim Original: x + y = const in Layout-Pixeln)
  const band = (c0, c1, color, clip) => {
    g.save();
    if (clip) { const [a, b] = C(clip[0], clip[1]); const [d, e] = C(clip[2], clip[3]); g.beginPath(); g.rect(a, b, d - a, e - b); g.clip(); }
    const p = (x, y) => C(x, y);
    g.beginPath();
    const pts = [p(c0 - 1000, 1000), p(c0 + 1000, -1000), p(c1 + 1000, -1000), p(c1 - 1000, 1000)];
    g.moveTo(...pts[0]); pts.slice(1).forEach(q => g.lineTo(...q)); g.closePath();
    g.fillStyle = color; g.fill();
    g.restore();
  };
  band(540, 640, '#45484d');
  band(660, 672, '#6d7076');
  band(1040, 1260, '#3c3f44', [22, 560, 330, 920]);
  band(1270, 1282, '#6d7076', [22, 560, 330, 920]);
  band(900, 990, '#3f4247', [480, 0, 778, 600]);
  band(1010, 1018, '#6d7076', [480, 0, 778, 600]);
  band(1380, 1460, '#3d4045', [480, 560, 700, 920]);
  band(1500, 1720, '#44474c', [640, 540, 778, 920]);
  band(1740, 1750, '#6d7076', [640, 540, 778, 920]);
  band(300, 340, '#3a3d42', [22, 0, 300, 400]);

  // Leiterbahnen
  g.lineCap = 'round';
  const trace = (pts, w = 1.6, col = 'rgba(70,74,80,0.55)') => {
    g.strokeStyle = col; g.lineWidth = w; g.beginPath();
    pts.forEach((p, i) => { const q = C(p[0], p[1]); i ? g.lineTo(...q) : g.moveTo(...q); });
    g.stroke();
  };
  // CPU -> DIMM (Speicherkanäle)
  for (let y = 150; y < 470; y += 3.2) trace([[468, y], [490, y + (y - 310) * 0.05], [545, y + (y - 310) * 0.05]], 1.3);
  // CPU -> PCIe x16 / M.2
  for (let x = 330; x < 455; x += 3.4) trace([[x, 398], [x, 440], [x - 20, 470], [x - 20, 548]], 1.3);
  // Chipsatz -> SATA / PCIe x1 / USB
  for (let i = 0; i < 26; i++) trace([[628, 620 + i * 2.6], [660, 620 + i * 2.6], [700, 700 + i * 2.6]], 1.2);
  for (let i = 0; i < 30; i++) trace([[545, 630 + i * 2], [500, 630 + i * 2], [470, 720 + i * 3], [470, 880]], 1.1);
  for (let i = 0; i < 22; i++) trace([[560 + i * 3, 685], [560 + i * 3, 760], [520 + i * 3, 800]], 1.1);
  // DMI CPU <-> PCH
  for (let i = 0; i < 16; i++) trace([[455 + i * 3, 400], [520 + i * 3, 470], [520 + i * 3, 560], [560 + i * 2, 612]], 1.2, 'rgba(80,84,92,0.6)');
  // I/O
  for (let i = 0; i < 40; i++) trace([[60, 100 + i * 9], [120, 100 + i * 9], [140, 90 + i * 9]], 1.1);
  // zufällige 45°-Bahnen
  for (let i = 0; i < 380; i++) {
    const x = 30 + r() * 740, y = 30 + r() * 880;
    if (inside(footprints, x, y, 6)) continue;
    const l = 8 + r() * 30, d = r() < 0.5 ? 1 : -1;
    trace([[x, y], [x + l, y], [x + l + 6, y + 6 * d], [x + l + 6, y + 6 * d + l * 0.6]], 1.2, 'rgba(62,66,72,0.5)');
  }
  // Vias
  for (let i = 0; i < 2600; i++) {
    const x = 26 + r() * 748, y = 22 + r() * 894;
    if (inside(footprints, x, y, 2)) continue;
    const [cx, cy] = C(x, y);
    g.fillStyle = 'rgba(120,124,130,0.55)'; g.beginPath(); g.arc(cx, cy, 2.6, 0, 7); g.fill();
    g.fillStyle = '#0d0e10'; g.beginPath(); g.arc(cx, cy, 1.1, 0, 7); g.fill();
  }
  // SMD-Lötflächen (sehr kleine Bauteile als Druck)
  for (let i = 0; i < 1100; i++) {
    const x = 26 + r() * 748, y = 22 + r() * 894;
    if (inside(footprints, x, y, 3)) continue;
    const [cx, cy] = C(x, y);
    const hor = r() < 0.5;
    g.fillStyle = r() < 0.5 ? '#2c2b29' : '#4a3f33';
    g.fillRect(cx, cy, hor ? 7 : 3.5, hor ? 3.5 : 7);
    g.fillStyle = '#6d7074';
    if (hor) { g.fillRect(cx - 1.5, cy, 2, 3.5); g.fillRect(cx + 6.5, cy, 2, 3.5); }
    else { g.fillRect(cx, cy - 1.5, 3.5, 2); g.fillRect(cx, cy + 6.5, 3.5, 2); }
  }

  // Montagelöcher
  for (const [x, y] of silk.holes) {
    const [cx, cy] = C(x, y);
    g.fillStyle = '#111316'; g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill();
  }

  // Siebdruck: Umrisse
  g.strokeStyle = 'rgba(225,227,230,0.85)'; g.lineWidth = 2.2;
  for (const f of silk.outlines) {
    const [a, b] = C(f[0], f[1]); const [d, e] = C(f[2], f[3]);
    g.strokeRect(a, b, d - a, e - b);
  }
  // Siebdruck: Texte
  g.fillStyle = 'rgba(230,232,235,0.92)';
  for (const t of silk.texts) {
    const [x, y] = C(t.x, t.y);
    g.save(); g.translate(x, y); if (t.rot) g.rotate(t.rot);
    g.font = `${t.bold ? 'bold ' : ''}${(t.size || 9) * CS}px Arial, Helvetica, sans-serif`;
    g.textAlign = t.align || 'left'; g.textBaseline = 'middle';
    g.fillStyle = t.color || 'rgba(230,232,235,0.92)';
    g.fillText(t.text, 0, 0);
    g.restore();
  }
  const tex = toTex(c);
  return tex;
}

function inside(fps, x, y, pad) {
  for (const f of fps) if (x > f[0] - pad && x < f[2] + pad && y > f[1] - pad && y < f[3] + pad) return true;
  return false;
}

// ---------------------------------------------------------------- Chips
export function chipTexture(lines, opts = {}) {
  const W = opts.w || 256, H = opts.h || 256;
  const [c, g] = canvas(W, H);
  g.fillStyle = opts.bg || '#1a1b1d'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; g.fillRect(Math.random() * W, Math.random() * H, 1, 1); }
  g.fillStyle = opts.fg || '#a4a7ab';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length, lh = H / (n + 1.4);
  lines.forEach((l, i) => {
    const big = i === 0 && opts.bigFirst !== false;
    g.font = `${big ? 'bold ' : ''}${Math.round(lh * (big ? 0.62 : 0.48))}px Arial, sans-serif`;
    g.fillText(l, W / 2, lh * (i + 1.1));
  });
  if (opts.dot !== false) { g.beginPath(); g.arc(W * 0.12, H * 0.88, W * 0.035, 0, 7); g.fillStyle = 'rgba(120,120,120,0.6)'; g.fill(); }
  return toTex(c);
}

// Kühlkörper mit Streifendesign
export function heatsinkTexture(w = 512, h = 512, opts = {}) {
  const [c, g] = canvas(w, h);
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, opts.base || '#232529'); grad.addColorStop(1, opts.base2 || '#16181b');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  // gebürstet
  for (let i = 0; i < h; i += 2) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; g.fillRect(0, i, w, 1); }
  g.save();
  g.translate(w * (opts.sx ?? 0.55), h * (opts.sy ?? 0.5)); g.rotate(-Math.PI / 4);
  const stripes = opts.stripes || [[-60, 28, '#8e9399'], [-20, 12, '#6b7076'], [10, 6, '#9aa0a6']];
  for (const [o, sw, col] of stripes) { g.fillStyle = col; g.fillRect(-w * 2, o * (w / 256), w * 4, sw * (w / 256)); }
  g.restore();
  if (opts.text) {
    g.fillStyle = 'rgba(235,237,240,0.95)'; g.font = `bold ${opts.textSize || w * 0.11}px Arial`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(w * (opts.tx ?? 0.5), h * (opts.ty ?? 0.8)); if (opts.trot) g.rotate(opts.trot);
    g.fillText(opts.text, 0, 0); g.restore();
  }
  return toTex(c);
}

// ---------------------------------------------------------------- Sockel / CPU
export function pgaSocketTexture() {
  const W = 512, H = 512;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#1d1e21'; g.fillRect(0, 0, W, H);
  const n = 37;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (i > 12 && i < 24 && j > 12 && j < 24) continue;
    if ((i === 0 && j === n - 1)) continue;
    const x = 24 + i * (W - 48) / (n - 1), y = 24 + j * (H - 48) / (n - 1);
    g.fillStyle = '#050506'; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill();
  }
  g.fillStyle = '#2b2c30'; g.fillRect(W * 0.4, W * 0.4, W * 0.2, W * 0.2);
  g.fillStyle = '#cfa64a'; g.beginPath(); g.moveTo(10, H - 10); g.lineTo(46, H - 10); g.lineTo(10, H - 46); g.fill();
  return toTex(c);
}
export function amdIhsTexture(model) {
  const W = 512, H = 512;
  const [c, g] = canvas(W, H);
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#d9dce0'); grad.addColorStop(0.5, '#b8bcc2'); grad.addColorStop(1, '#cfd2d6');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 1); }
  g.fillStyle = '#2b2d31'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = 'bold 44px Arial'; g.fillText('AMD', 60, 150);
  g.font = 'bold 42px Arial'; g.fillText(model.family, 60, 210);
  g.font = 'bold 54px Arial'; g.fillText(model.name, 60, 275);
  g.font = '30px Arial'; g.fillText(model.code, 60, 335);
  g.font = '24px monospace'; g.fillText('100-000000' + Math.floor(Math.random() * 900 + 100), 60, 390);
  g.fillStyle = '#7a6a3a'; g.beginPath(); g.moveTo(16, H - 16); g.lineTo(70, H - 16); g.lineTo(16, H - 70); g.fill();
  return toTex(c);
}
export function lgaTexture() {
  const W = 512, H = 614;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#26272a'; g.fillRect(0, 0, W, H);
  const cols = 40, rows = 48;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = 20 + i * (W - 40) / (cols - 1), y = 20 + j * (H - 40) / (rows - 1);
    // Mittelfeld frei (Kondensatoren der CPU-Unterseite)
    if (i > 12 && i < 27 && j > 10 && j < 37) continue;
    g.fillStyle = (i + j) % 2 ? '#c99a46' : '#b98a3c';
    g.fillRect(x - 3, y - 3, 6, 6);
  }
  g.fillStyle = '#3a3b3f'; g.fillRect(W * 0.36, H * 0.25, W * 0.28, H * 0.5);
  for (let k = 0; k < 18; k++) { g.fillStyle = '#7a5d3a'; g.fillRect(W * 0.38 + (k % 3) * 40, H * 0.28 + Math.floor(k / 3) * 44, 18, 9); }
  return toTex(c);
}

export function ihsTexture(model) {
  const W = 512, H = 616;
  const [c, g] = canvas(W, H);
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#d9dce0'); grad.addColorStop(0.5, '#b8bcc2'); grad.addColorStop(1, '#cfd2d6');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 1); }
  g.fillStyle = '#2b2d31'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = 'bold 40px Arial'; g.fillText(model.family, 60, 190);
  g.font = 'bold 54px Arial'; g.fillText(model.name, 60, 250);
  g.font = '34px Arial';
  g.fillText(model.code, 60, 320);
  g.fillText(`${model.pBase} GHz`, 60, 365);
  g.font = '26px monospace'; g.fillText('X3' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0') + ' e4', 60, 420);
  // Dreieck (Pin-1-Markierung)
  g.fillStyle = '#7a6a3a'; g.beginPath(); g.moveTo(16, H - 16); g.lineTo(70, H - 16); g.lineTo(16, H - 70); g.fill();
  return toTex(c);
}

// ---------------------------------------------------------------- RAM / SSD
export function ramPcbTexture() {
  const W = 1024, H = 240;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#1e5d3c'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) { g.strokeStyle = 'rgba(40,120,80,0.6)'; g.lineWidth = 1.5; g.beginPath(); const x = Math.random() * W; g.moveTo(x, H - 40); g.lineTo(x + (Math.random() - 0.5) * 40, 40 + Math.random() * 100); g.stroke(); }
  // Goldkontakte (288 Pins, 144 pro Seite)
  const notch = W * 0.5 + 18;
  for (let i = 0; i < 144; i++) {
    const x = 12 + i * (W - 24) / 144;
    if (Math.abs(x - notch) < 9) continue;
    g.fillStyle = '#d7a548'; g.fillRect(x, H - 30, (W - 24) / 144 - 1.5, 30);
  }
  return toTex(c);
}
export function labelTexture(lines, opts = {}) {
  const W = opts.w || 512, H = opts.h || 128;
  const [c, g] = canvas(W, H);
  g.fillStyle = opts.bg || '#f2f2ef'; g.fillRect(0, 0, W, H);
  if (opts.bar) { g.fillStyle = opts.bar; g.fillRect(0, 0, W * 0.08, H); }
  g.fillStyle = opts.fg || '#1b1c1f'; g.textBaseline = 'middle';
  const lh = H / (lines.length + 0.6);
  lines.forEach((l, i) => {
    g.font = `${i === 0 ? 'bold ' : ''}${Math.round(lh * (i === 0 ? 0.62 : 0.5))}px Arial`;
    g.fillText(l, W * (opts.bar ? 0.12 : 0.05), lh * (i + 0.8));
  });
  if (opts.barcode) for (let i = 0; i < 60; i++) { g.fillStyle = '#111'; g.fillRect(W * 0.62 + i * 3, H * 0.62, Math.random() < 0.5 ? 1 : 2, H * 0.3); }
  return toTex(c);
}
export function goldFingerTexture(n = 30) {
  const W = 256, H = 64;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#15171a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) { g.fillStyle = '#d8a64a'; g.fillRect(i * W / n + 1, 0, W / n - 2, H); }
  return toTex(c);
}

// ---------------------------------------------------------------- I/O-Blende
export function portFaceTexture(kind, wPx = 256, hPx = 256) {
  const [c, g] = canvas(wPx, hPx);
  const W = wPx, H = hPx;
  const metal = g.createLinearGradient(0, 0, 0, H);
  metal.addColorStop(0, '#d4d7db'); metal.addColorStop(1, '#a9adb3');
  g.fillStyle = metal; g.fillRect(0, 0, W, H);
  const hole = (x, y, w, h, col = '#0b0b0c', rad = 6) => { g.fillStyle = col; roundRect(g, x, y, w, h, rad); g.fill(); };
  const usbA = (x, y, w, h, tongue = '#1d1f23') => { hole(x, y, w, h, '#0c0d0f', 4); g.fillStyle = tongue; g.fillRect(x + w * 0.1, y + h * 0.18, w * 0.8, h * 0.34); };
  switch (kind) {
    case 'ps2usb': {
      g.fillStyle = '#0c0d0f'; g.beginPath(); g.arc(W / 2, H * 0.26, W * 0.22, 0, 7); g.fill();
      g.fillStyle = '#7d4bb5'; g.beginPath(); g.arc(W / 2, H * 0.26, W * 0.18, Math.PI / 2, Math.PI * 1.5); g.fill();
      g.fillStyle = '#3d9a4a'; g.beginPath(); g.arc(W / 2, H * 0.26, W * 0.18, -Math.PI / 2, Math.PI / 2); g.fill();
      g.fillStyle = '#111'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(W / 2 + Math.cos(i) * 18, H * 0.26 + Math.sin(i) * 18, 3, 0, 7); g.fill(); }
      usbA(W * 0.18, H * 0.53, W * 0.64, H * 0.17); usbA(W * 0.18, H * 0.76, W * 0.64, H * 0.17);
      break;
    }
    case 'hdmi': {
      g.fillStyle = '#0c0d0f'; g.beginPath();
      g.moveTo(W * 0.08, H * 0.35); g.lineTo(W * 0.92, H * 0.35); g.lineTo(W * 0.92, H * 0.55); g.lineTo(W * 0.82, H * 0.66); g.lineTo(W * 0.18, H * 0.66); g.lineTo(W * 0.08, H * 0.55); g.fill();
      g.fillStyle = '#25272b'; g.fillRect(W * 0.16, H * 0.42, W * 0.68, H * 0.1);
      g.fillStyle = '#333'; g.font = `${H * 0.09}px Arial`; g.textAlign = 'center'; g.fillText('HDMI', W / 2, H * 0.84);
      break;
    }
    case 'dp': {
      g.fillStyle = '#0c0d0f'; g.beginPath();
      g.moveTo(W * 0.1, H * 0.35); g.lineTo(W * 0.9, H * 0.35); g.lineTo(W * 0.9, H * 0.66); g.lineTo(W * 0.24, H * 0.66); g.lineTo(W * 0.1, H * 0.54); g.fill();
      g.fillStyle = '#25272b'; g.fillRect(W * 0.2, H * 0.43, W * 0.62, H * 0.1);
      g.fillStyle = '#333'; g.font = `${H * 0.09}px Arial`; g.textAlign = 'center'; g.fillText('DP', W / 2, H * 0.84);
      break;
    }
    case 'usbc_a': {
      hole(W * 0.25, H * 0.16, W * 0.5, H * 0.17, '#0c0d0f', H * 0.08);
      g.fillStyle = '#2a2c30'; g.fillRect(W * 0.32, H * 0.22, W * 0.36, H * 0.05);
      usbA(W * 0.15, H * 0.5, W * 0.7, H * 0.25, '#c62828');
      break;
    }
    case 'lanusb': {
      hole(W * 0.14, H * 0.06, W * 0.72, H * 0.44, '#0c0d0f', 3);
      g.fillStyle = '#ffc533'; g.fillRect(W * 0.17, H * 0.08, W * 0.12, H * 0.06);
      g.fillStyle = '#4caf50'; g.fillRect(W * 0.71, H * 0.08, W * 0.12, H * 0.06);
      g.fillStyle = '#1a1b1d'; g.fillRect(W * 0.38, H * 0.38, W * 0.24, H * 0.12);
      usbA(W * 0.17, H * 0.58, W * 0.66, H * 0.15); usbA(W * 0.17, H * 0.78, W * 0.66, H * 0.15);
      break;
    }
    case 'audio': {
      const cols = ['#3a78d8', '#55b04a', '#e26fa5'];
      cols.forEach((col, i) => {
        const y = H * (0.2 + i * 0.3);
        g.fillStyle = col; g.beginPath(); g.arc(W / 2, y, W * 0.17, 0, 7); g.fill();
        g.fillStyle = '#0b0b0c'; g.beginPath(); g.arc(W / 2, y, W * 0.07, 0, 7); g.fill();
      });
      break;
    }
    case 'dvi': {
      g.fillStyle = '#e8e8e4'; roundRect(g, W * 0.12, H * 0.3, W * 0.76, H * 0.4, 8); g.fill();
      g.fillStyle = '#0c0d0f'; for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) g.fillRect(W * 0.18 + i * W * 0.065, H * 0.36 + j * H * 0.1, W * 0.035, H * 0.05);
      g.fillRect(W * 0.74, H * 0.44, W * 0.1, H * 0.05);
      [0.06, 0.94].forEach(x => { g.fillStyle = '#5b5f66'; g.beginPath(); g.arc(W * x, H / 2, W * 0.04, 0, 7); g.fill(); });
      g.fillStyle = '#333'; g.font = `${H * 0.08}px Arial`; g.textAlign = 'center'; g.fillText('DVI-D', W / 2, H * 0.86);
      break;
    }
    case 'usb2x': {
      usbA(W * 0.17, H * 0.22, W * 0.66, H * 0.2); usbA(W * 0.17, H * 0.58, W * 0.66, H * 0.2);
      break;
    }
    case 'gpuio': {
      g.fillStyle = '#7f858c'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 3; i++) hole(W * 0.12 + i * W * 0.27, H * 0.22, W * 0.2, H * 0.12, '#0c0d0f', 3);
      hole(W * 0.12, H * 0.48, W * 0.24, H * 0.12, '#0c0d0f', 3);
      for (let i = 0; i < 10; i++) hole(W * 0.45 + (i % 5) * W * 0.1, H * 0.5 + Math.floor(i / 5) * H * 0.18, W * 0.06, H * 0.12, '#25272a', 2);
      break;
    }
  }
  return toTex(c);
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ---------------------------------------------------------------- Stecker-Öffnungen (ATX, Header)
export function socketHolesTexture(cols, rows, opts = {}) {
  const W = cols * 32, H = rows * 32;
  const [c, g] = canvas(W, H);
  g.fillStyle = opts.bg || '#1b1c1f'; g.fillRect(0, 0, W, H);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    g.fillStyle = '#050506';
    const sq = (i + j) % 3 === 0;
    roundRect(g, i * 32 + 5, j * 32 + 5, 22, 22, sq ? 2 : 8); g.fill();
    g.fillStyle = '#b08f4a'; g.fillRect(i * 32 + 13, j * 32 + 13, 6, 6);
  }
  return toTex(c);
}

export function gpuShroudTexture() {
  const W = 1024, H = 512;
  const [c, g] = canvas(W, H);
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#26292e'); grad.addColorStop(1, '#1a1c20');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#5c6168'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(0, H * 0.12); g.lineTo(W, H * 0.12); g.stroke();
  g.beginPath(); g.moveTo(0, H * 0.88); g.lineTo(W, H * 0.88); g.stroke();
  g.fillStyle = '#9aa0a8'; g.font = 'bold 34px Arial'; g.fillText('GRAFIKKARTE · 8 GB GDDR6', 40, H * 0.07);
  return toTex(c);
}
