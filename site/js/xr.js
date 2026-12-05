// AR (iPhone/iPad: AR Quick Look mit USDZ) und Cardboard (Stereo-Ansicht mit Lagesensor und Blicksteuerung)
import * as THREE from 'three';
import { USDZExporter } from 'three/addons/USDZExporter.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { tr } from './i18n.js';

const $ = s => document.querySelector(s);

// ------------------------------------------------------------ AR Quick Look
function visibleChain(o) { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }

// Baut eine flache Kopie (Welt-Matrizen, InstancedMesh zusammengeführt) in echter Größe: 1 Einheit = 1 cm → Meter
function buildExport(roots) {
  const flat = new THREE.Group();
  const m = new THREE.Matrix4();
  for (const r of roots) {
    r.updateMatrixWorld(true);
    r.traverse(o => {
      if (!o.isMesh || !visibleChain(o)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.every(x => x.visible === false || (x.transparent && x.opacity < 0.05))) return;
      let mesh;
      if (Array.isArray(o.material)) {
        // Mehrere Materialien (z. B. Platine: Oberseite mit Textur, Kanten): je Gruppe ein eigenes Teil
        const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        const groups = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
        for (const gr of groups) {
          const mat = o.material[gr.materialIndex]; if (!mat || mat.visible === false) continue;
          const g = new THREE.BufferGeometry();
          for (const [name, attr] of Object.entries(src.attributes)) {
            const n = attr.itemSize, end = Math.min(attr.count, gr.start + gr.count);
            g.setAttribute(name, new THREE.BufferAttribute(attr.array.slice(gr.start * n, end * n), n, attr.normalized));
          }
          const part = new THREE.Mesh(g, mat);
          o.matrixWorld.decompose(part.position, part.quaternion, part.scale);
          flat.add(part);
        }
        return;
      }
      if (o.isInstancedMesh) {
        const parts = [];
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          const g = o.geometry.clone(); g.applyMatrix4(m); parts.push(g);
        }
        if (!parts.length) return;
        const merged = mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g), false);
        if (!merged) return;
        mesh = new THREE.Mesh(merged, o.material);
      } else mesh = new THREE.Mesh(o.geometry, o.material);
      o.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
      flat.add(mesh);
    });
  }
  const box = new THREE.Box3().setFromObject(flat), c = box.getCenter(new THREE.Vector3());
  flat.position.set(-c.x, -box.min.y, -c.z);
  const root = new THREE.Group(); root.scale.setScalar(0.01); root.add(flat);
  const scene = new THREE.Group(); scene.add(root); scene.updateMatrixWorld(true);
  return scene;
}

export function createAR({ getRoots, toast }) {
  const canQuickLook = (() => { const a = document.createElement('a'); return !!a.relList?.supports?.('ar'); })();
  let url = null;

  const sheet = document.createElement('div');
  sheet.id = 'ar-sheet'; sheet.className = 'modal'; sheet.hidden = true;
  sheet.innerHTML = `<div class="modal-box glass ar-box">
      <div class="modal-head"><h2>📱 AR-Ansicht</h2><button class="close-btn" id="ar-close" title="Schließen">✕</button></div>
      <p id="ar-text" class="ar-text">Das Modell wird vorbereitet …</p>
      <a id="ar-link" rel="ar" class="ar-go" hidden><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="1" height="1"><span>▶ In AR öffnen</span></a>
      <a id="ar-dl" class="ar-dl" hidden download="mainboard-b760.usdz">⬇ USDZ-Datei herunterladen</a>
      <ul class="ar-tips">
        <li>Handy langsam über den Tisch bewegen, bis die Fläche erkannt ist.</li>
        <li>Das Mainboard erscheint in Originalgröße (24,4 × 30,5 cm).</li>
        <li>Zwei Finger: drehen und vergrößern. Ein Finger: verschieben.</li>
        <li>Was gerade eingebaut ist, ist auch im AR-Modell eingebaut.</li>
      </ul></div>`;
  document.body.appendChild(sheet);
  $('#ar-close').onclick = () => { sheet.hidden = true; };

  async function open() {
    sheet.hidden = false;
    $('#ar-link').hidden = true; $('#ar-dl').hidden = true;
    $('#ar-text').textContent = 'Das Modell wird vorbereitet …';
    try {
      await new Promise(r => setTimeout(r, 30));
      const model = buildExport(getRoots());
      const buf = await new USDZExporter().parseAsync(model, { quickLookCompatible: true, maxTextureSize: 2048 });
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(new Blob([buf], { type: 'model/vnd.usdz+zip' }));
      const mb = (buf.byteLength / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 });
      if (canQuickLook) {
        $('#ar-link').href = url; $('#ar-link').hidden = false;
        $('#ar-text').textContent = `Fertig (${mb} MB). Tippe auf „In AR öffnen“ und stelle das Mainboard auf den Tisch.`;
      } else {
        $('#ar-dl').href = url; $('#ar-dl').hidden = false;
        $('#ar-text').textContent = `AR Quick Look gibt es auf iPhone und iPad (Safari). Auf diesem Gerät kannst du die USDZ-Datei (${mb} MB) herunterladen.`;
      }
    } catch (e) {
      console.error(e);
      $('#ar-text').textContent = 'Das AR-Modell konnte nicht erstellt werden: ' + e.message;
    }
  }
  return { open, canQuickLook };
}

// ------------------------------------------------------------ Cardboard
const zee = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
function orientToQuat(q, a, b, g, orient) {
  q.setFromEuler(new THREE.Euler(b, a, -g, 'YXZ'));
  q.multiply(q1);
  q.multiply(new THREE.Quaternion().setFromAxisAngle(zee, -orient));
}

function textSprite() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.renderOrder = 999; sp.scale.set(4.4, 0.69, 1);
  sp.set = (t1, t2) => {
    const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
    if (!t1) { tex.needsUpdate = true; sp.visible = false; return; }
    sp.visible = true;
    c.fillStyle = 'rgba(10,14,24,.85)'; c.beginPath(); c.roundRect(4, 4, cv.width - 8, cv.height - 8, 40); c.fill();
    c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '600 56px Calibri, system-ui, sans-serif';
    c.fillText(t1, cv.width / 2, t2 ? 72 : 98, cv.width - 60);
    if (t2) { c.fillStyle = '#7dd3fc'; c.font = 'italic 40px Calibri, system-ui, sans-serif'; c.fillText(t2, cv.width / 2, 128, cv.width - 60); }
    tex.needsUpdate = true;
  };
  sp.set('');
  return sp;
}

// ---------------------------------------------------------------- Blick-Tafeln (Menü, Start-Ablauf, nächster Schritt)
// Eine Tafel zeichnet Abschnitte {title, head, text, buttons:[{label, run, active, dis}]} auf eine Canvas-Textur.
function vrPanel(widthU, cols) {
  const CW = 1024, PAD = 34, GAP = 16, BH = 118, FS = 54;
  let cv = document.createElement('canvas'); cv.width = CW; cv.height = 256;
  let tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.renderOrder = 990; mesh.visible = false;
  const P = { mesh, items: [], sig: '', hover: -1, cols };
  function wrap(c, text, maxW, maxLines) {
    const out = []; let line = '';
    for (const w of String(text).split(/\s+/)) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { out.push(line); line = w; if (out.length >= maxLines) break; } else line = t; }
    if (line && out.length < maxLines) out.push(line); else if (line && out.length === maxLines) out[maxLines - 1] += ' …';
    return out;
  }
  P.draw = (sections, hover = -1) => {
    const sig = JSON.stringify(sections.map(x => [x.title, x.head, x.text, (x.buttons || []).map(b => [b.label, !!b.active, !!b.dis])])) + '|' + hover;
    if (sig === P.sig) return; P.sig = sig; P.hover = hover;
    if (!sections.length) { mesh.visible = false; P.items = []; return; }
    // Höhe vorab berechnen
    const m = document.createElement('canvas').getContext('2d'); let H = PAD; const plan = [];
    for (const sc of sections) {
      const row = { sc, y: H };
      if (sc.title) H += 58;
      m.font = `700 ${FS + 6}px Calibri, system-ui, sans-serif`; row.head = sc.head ? wrap(m, sc.head, CW - 2 * PAD, 2) : []; H += row.head.length * (FS + 14);
      m.font = `${FS - 8}px Calibri, system-ui, sans-serif`; row.text = sc.text ? wrap(m, sc.text, CW - 2 * PAD, sc.maxLines || 4) : []; H += row.text.length * (FS + 2);
      const n = (sc.buttons || []).length, c = sc.cols || cols; if (n) { H += 12; row.by = H; H += Math.ceil(n / c) * (BH + GAP); }
      H += 18; plan.push(row);
    }
    H += PAD - 18;
    if (cv.height !== H) { cv = document.createElement('canvas'); cv.width = CW; cv.height = H; tex.dispose(); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; mat.map = tex; }
    const g = cv.getContext('2d'); g.clearRect(0, 0, CW, H);
    g.fillStyle = 'rgba(10,14,24,.92)'; g.beginPath(); g.roundRect(4, 4, CW - 8, H - 8, 44); g.fill();
    g.strokeStyle = 'rgba(56,189,248,.55)'; g.lineWidth = 5; g.stroke();
    P.items = []; let idx = 0;
    for (const row of plan) {
      const sc = row.sc; let y = row.y;
      if (sc.title) { g.fillStyle = '#7dd3fc'; g.font = `700 40px Calibri, system-ui, sans-serif`; g.textAlign = 'left'; g.fillText(sc.title.toUpperCase(), PAD, y + 42); y += 58; }
      g.fillStyle = '#fff'; g.font = `700 ${FS + 6}px Calibri, system-ui, sans-serif`; g.textAlign = 'left';
      for (const l of row.head) { y += FS + 14; g.fillText(l, PAD, y - 10); }
      g.fillStyle = '#cbd5e1'; g.font = `${FS - 8}px Calibri, system-ui, sans-serif`;
      for (const l of row.text) { y += FS + 2; g.fillText(l, PAD, y - 8); }
      const bs = sc.buttons || [], c = sc.cols || cols, bw = (CW - 2 * PAD - (c - 1) * GAP) / c;
      bs.forEach((b, i) => {
        const x = PAD + (i % c) * (bw + GAP), yy = row.by + Math.floor(i / c) * (BH + GAP), hov = idx === hover;
        g.fillStyle = b.dis ? 'rgba(71,85,105,.35)' : hov ? '#0ea5e9' : b.active ? 'rgba(34,197,94,.35)' : 'rgba(30,41,59,.95)';
        g.beginPath(); g.roundRect(x, yy, bw, BH, 24); g.fill();
        g.strokeStyle = hov ? '#e0f2fe' : b.active ? '#4ade80' : 'rgba(148,163,184,.5)'; g.lineWidth = hov ? 7 : 4; g.stroke();
        g.fillStyle = b.dis ? '#64748b' : '#fff'; g.font = `600 ${FS}px Calibri, system-ui, sans-serif`; g.textAlign = 'center';
        g.fillText(b.label, x + bw / 2, yy + BH / 2 + FS / 3, bw - 24);
        P.items.push({ ...b, x, y: yy, w: bw, h: BH, idx: idx++ });
      });
    }
    tex.needsUpdate = true;
    mesh.scale.set(widthU, widthU * H / CW, 1); mesh.visible = true;
    P.H = H; P.CW = CW;
  };
  // Treffer (uv) → Knopf
  P.at = uv => { const x = uv.x * P.CW, y = (1 - uv.y) * P.H; return P.items.find(b => !b.dis && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null; };
  return P;
}

export function createCardboard({ renderer, scene, camera, controls, labelEl, pick, priority, nameOf, act, peek, toast, vrModels, anchors, labels3d }) {
  // Eigene Stereo-Darstellung: Bildabstand (Mitte links ↔ Mitte rechts) passend zu den Linsen, Augenabstand einstellbar
  const stereo = new THREE.StereoCamera();
  const load = (k, d) => { try { const v = parseFloat(localStorage.getItem(k)); return isFinite(v) ? v : d; } catch { return d; } };
  const PX_PER_MM = 6.0;                                     // CSS-Pixel je mm (iPhone/Android ca. 6)
  let lensMM = load('mb3d-vr-lens2', 60), depth = load('mb3d-vr-depth2', 0.6), dist = load('mb3d-vr-dist3', 2.9);
  const vsize = new THREE.Vector2();
  function stereoRender() {
    renderer.getSize(vsize); const W = vsize.x, H = vsize.y;
    const sep = Math.min(W / 2, lensMM * PX_PER_MM);          // Abstand der Bildmitten in px
    const eyeW = Math.min(W / 2, sep);                         // Breite je Auge
    const cxL = W / 2 - sep / 2, cxR = W / 2 + sep / 2;
    stereo.aspect = (eyeW / H) / camera.aspect; stereo.eyeSep = 6.4 * depth;   // StereoCamera multipliziert mit camera.aspect     // Welt in cm → echter Augenabstand 6,4 cm
    camera.focus = VR_OFF.length() * dist;                    // Konvergenz in Board-Entfernung (sonst Doppelbilder)
    stereo.update(camera);
    const ac = renderer.autoClear; renderer.autoClear = false; renderer.setScissorTest(true);
    renderer.setScissor(0, 0, W, H); renderer.setViewport(0, 0, W, H); renderer.setClearColor(0x000000, 1); renderer.clear();
    renderer.setScissor(cxL - eyeW / 2, 0, eyeW, H); renderer.setViewport(cxL - eyeW / 2, 0, eyeW, H); renderer.render(scene, stereo.cameraL);
    renderer.setScissor(cxR - eyeW / 2, 0, eyeW, H); renderer.setViewport(cxR - eyeW / 2, 0, eyeW, H); renderer.render(scene, stereo.cameraR);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.autoClear = ac;
  }
  function adj(kind, d) {
    if (kind === 'lens') { lensMM = Math.max(50, Math.min(75, lensMM + d)); try { localStorage.setItem('mb3d-vr-lens2', lensMM); } catch { } }
    else if (kind === 'dist') { dist = Math.max(0.8, Math.min(4, +(dist + d).toFixed(1))); try { localStorage.setItem('mb3d-vr-dist3', dist); } catch { } if (on) { placeCam(); placePanels(); } }
    else { depth = Math.max(0.2, Math.min(2, +(depth + d).toFixed(1))); try { localStorage.setItem('mb3d-vr-depth2', depth); } catch { } }
    const el = document.getElementById('vr-val'); if (el) el.textContent = `Bildabstand ${lensMM} mm · 3D ${Math.round(depth * 100)} % · Abstand ${Math.round(dist * 100)} %`;
  }
  // Betrachtungsabstand: Blickpunkt (Board-Mitte + Verschiebung), Kamera auf einer Kugel darum (Drehung az, Neigung el); dist skaliert den Abstand
  const VR_T0 = new THREE.Vector3(6, 0, 4), VR_OFF = new THREE.Vector3(0, 24, 23), EL0 = Math.atan2(24, 23);
  // Ziel- und aktuelle Werte: die Kamera gleitet zum Ziel, der Blick bleibt dabei aufs Board gerichtet (kein Springen)
  const VR_T = VR_T0.clone(), camPos = new THREE.Vector3(), tgtT = VR_T0.clone();
  let az = 0, el = EL0, tgtAz = 0, tgtEl = EL0, azCal = 0, elCal = EL0;
  function placeCam() {
    const r = VR_OFF.length() * dist;
    camPos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r).add(VR_T);
    camera.position.copy(camPos); camera.updateMatrixWorld();
    const z = r * 0.9; hud.position.z = -z; hud.scale.setScalar(5 * z / 30);   // Fadenkreuz etwa in Board-Tiefe
  }
  // Bewegung in Schritten (Tafel-Knöpfe): drehen, neigen, verschieben, zurücksetzen
  function move(kind, v) {
    if (kind === 'az') tgtAz += v;   // um das Board herumgehen
    else if (kind === 'el') tgtEl = Math.max(0.25, Math.min(1.45, tgtEl + v));   // höher/tiefer, Blick neigt mit
    else if (kind === 'pan') { const side = new THREE.Vector3(Math.cos(tgtAz), 0, -Math.sin(tgtAz)); tgtT.addScaledVector(side, v); }   // seitlich gehen
    else { tgtAz = az = azCal; tgtEl = el = EL0; elCal = EL0; tgtT.copy(VR_T0); VR_T.copy(VR_T0); azCal = az = tgtAz = 0; placeCam(); yaw0 = null; placePanels(); }   // Mitte: alles zurück, Blick neu ausrichten
  }
  // pro Bild: weich zum Ziel gleiten
  function glide(dt) {
    const k = 1 - Math.exp(-dt * 5);
    const moving = Math.abs(tgtAz - az) > 1e-4 || Math.abs(tgtEl - el) > 1e-4 || tgtT.distanceToSquared(VR_T) > 1e-6;
    if (!moving) return;
    az += (tgtAz - az) * k; el += (tgtEl - el) * k; VR_T.lerp(tgtT, k);
    placeCam(); placePanels();
  }
  let on = false, dev = null, yaw0 = null, saved = null, wake = null;
  let gaze = null, gazeT = 0;
  const DWELL = 1.6;
  const devQ = new THREE.Quaternion(), yawQ = new THREE.Quaternion(), pitchQ = new THREE.Quaternion();
  const ray = new THREE.Raycaster(), center = new THREE.Vector2(0, 0);

  // Fadenkreuz mit Fortschrittsring, hängt vor der Kamera
  const hud = new THREE.Group();
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.09, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }));
  const prog = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.25, 48, 1, 0, 0.001), new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false, transparent: true, side: THREE.DoubleSide }));   // im Uhrzeigersinn gezeichnet → beidseitig, sonst unsichtbar
  const track = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.25, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.18 }));
  dot.renderOrder = track.renderOrder = 998; prog.renderOrder = 999; track.visible = false;
  const label = textSprite(); label.position.set(0, -0.75, 0);
  hud.add(dot, track, prog, label); hud.position.set(0, 0, -30); hud.scale.setScalar(5); hud.visible = false;
  camera.add(hud);

  // Tafeln im Hintergrund: links Menü, Mitte Start-Ablauf, rechts nächster Schritt / Bauteil
  const panels = { menu: vrPanel(34, 3), boot: vrPanel(40, 3), ctx: vrPanel(32, 1), case: vrPanel(32, 1) };
  const panelRoot = new THREE.Group(); panelRoot.visible = false; scene.add(panelRoot);
  Object.values(panels).forEach(p => panelRoot.add(p.mesh));
  function placePanels() {
    const cam = camera.position, d = new THREE.Vector3(VR_T.x - cam.x, 0, VR_T.z - cam.z).normalize(), side = new THREE.Vector3(-d.z, 0, d.x);
    const base = VR_T.clone().addScaledVector(d, 34);   // weit hinter dem Board, über allen Teilen
    const put = (p, s, up) => { p.mesh.position.copy(base).addScaledVector(side, s).setY(up + p.mesh.scale.y / 2); p.mesh.lookAt(cam.x, cam.y, cam.z); };   // up = Unterkante
    put(panels.menu, -42, 21); put(panels.boot, 0, 24); put(panels.ctx, 42, 21);   // Unterkanten über Gehäuse (17) und Teilen
    // Gehäuse-Tafel: hinter dem Gehäuse (oder ganz links, wenn das Gehäuse nicht bekannt ist)
    const c = anchors?.().case;
    if (c) { panels.case.mesh.position.copy(c).addScaledVector(d, 30).addScaledVector(side, -24).setY(21 + panels.case.mesh.scale.y / 2); panels.case.mesh.lookAt(cam.x, cam.y, cam.z); }
    else put(panels.case, -84, 21);
  }
  let models = { menu: [], boot: [], ctx: [], case: [] }, modelT = 0, panelGaze = null, lastCase = null, peeked = false;
  const R = Math.PI / 6;
  const vrExtra = () => [
    { label: '⟲ links', run: () => move('az', -R) }, { label: '▲ steiler', run: () => move('el', 0.17) }, { label: '⟳ rechts', run: () => move('az', R) },
    { label: '⇠ schieben', run: () => move('pan', -8) }, { label: '▼ flacher', run: () => move('el', -0.17) }, { label: 'schieben ⇢', run: () => move('pan', 8) },
    { label: '🔍 näher', run: () => adj('dist', -0.2) }, { label: '⌂ Mitte', run: () => move('reset') }, { label: '🔭 weiter', run: () => adj('dist', 0.2) },
  ];
  function refreshPanels(force) {
    if (!force && modelT > 0) return; modelT = 0.3;
    const m = vrModels ? vrModels() : { menu: [], boot: [], ctx: [], case: [] };
    m.menu = [...(m.menu || []), { title: 'Bewegen', buttons: vrExtra() }, { buttons: [{ label: '✕ Cardboard beenden', run: () => exit() }], cols: 1 }];
    models = m;
    const ck = JSON.stringify(anchors?.().case?.toArray?.() || null); if (ck !== lastCase) { lastCase = ck; placePanels(); }
    const hs = Object.values(panels).map(p => p.mesh.scale.y).join();
    for (const k of Object.keys(panels)) panels[k].draw(models[k] || [], panelGaze && panelGaze.k === k ? panelGaze.b.idx : -1);
    if (Object.values(panels).map(p => p.mesh.scale.y).join() !== hs) placePanels();   // Höhe geändert → Unterkante neu ausrichten
  }

  const ui = document.createElement('div');
  ui.id = 'vr-ui'; ui.hidden = true;
  ui.innerHTML = `<div class="vr-mid"></div><button id="vr-exit">✕ Cardboard beenden</button><div id="vr-turn">📱↻ Handy quer halten</div>
    <div id="vr-set"><button data-a="lens:-1">◀▶ enger</button><button data-a="lens:1">◀ ▶ weiter</button><span id="vr-val"></span><button data-a="depth:-0.1">3D −</button><button data-a="depth:0.1">3D +</button></div>`;
  document.body.appendChild(ui);
  ui.addEventListener('click', e => {
    const a = e.target.closest?.('[data-a]');
    if (a) { const [k, d] = a.dataset.a.split(':'); adj(k, +d); return; }
    if (e.target.id === 'vr-exit') exit(); else if (gaze) { fire(gaze); }
  });

  const onOrient = e => { if (e.alpha == null) return; dev = e; };

  function setProgress(k) {
    prog.geometry.dispose();
    prog.geometry = new THREE.RingGeometry(0.15, 0.25, 48, 1, Math.PI / 2, -Math.max(0.001, k) * Math.PI * 2);
  }
  // „Namen“ im Cardboard: die HTML-Beschriftungen sind hier unsichtbar → als 3D-Schilder nachbauen
  const lblRoot = new THREE.Group(); scene.add(lblRoot); lblRoot.visible = false;
  const lblMap = new Map(); let lblT = 0;
  function lblSprite(text) {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); c.font = '600 44px Calibri, system-ui, sans-serif';
    const w = Math.min(900, Math.ceil(c.measureText(text).width) + 40); cv.width = w; cv.height = 64;
    c.font = '600 44px Calibri, system-ui, sans-serif'; c.fillStyle = 'rgba(10,14,24,.82)'; c.beginPath(); c.roundRect(2, 2, w - 4, 60, 18); c.fill();
    c.strokeStyle = 'rgba(56,189,248,.7)'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(text, 20, 34);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); sp.renderOrder = 980;
    const h = 1.6; sp.scale.set(h * w / 64, h, 1); sp.center.set(0.5, 0); return sp;
  }
  function syncLabels(dt) {
    lblT -= dt; const list = labels3d?.();
    if (!list) { lblRoot.visible = false; return; }
    lblRoot.visible = true;
    if (lblT <= 0) {
      lblT = 0.5; const seen = new Set();
      for (const l of list) { seen.add(l.key); if (!lblMap.has(l.key)) { const sp = lblSprite(l.text); lblRoot.add(sp); lblMap.set(l.key, { sp, obj: l.obj, text: l.text }); } }
      for (const [k, v] of lblMap) if (!seen.has(k)) { lblRoot.remove(v.sp); v.sp.material.map.dispose(); v.sp.material.dispose(); lblMap.delete(k); }
    }
    const sc = Math.max(1, dist / 1.7);
    for (const v of lblMap.values()) { v.obj.getWorldPosition(v.sp.position); v.sp.position.y += 0.6; v.sp.scale.set(1.6 * sc * v.sp.material.map.image.width / 64, 1.6 * sc, 1); }
  }
  function fire(g) {
    if (g.startsWith('vr:')) {   // Knopf auf einer Tafel
      const b = panelGaze?.b; gazeT = -1e9; setProgress(1); setTimeout(() => setProgress(0), 250);   // Ring kurz voll; erst wieder auslösbar, wenn man kurz wegschaut
      if (b) { label.set(b.label, ''); try { b.run(); } catch (e) { console.warn(e); } }
      refreshPanels(true); return;
    }
    const r = act(g);
    gazeT = -0.8; setProgress(1); setTimeout(() => setProgress(0), 250);
    if (r) label.set(r.t, r.s);
  }

  async function enter() {
    if (!window.isSecureContext) { toast('Cardboard braucht eine sichere Verbindung (https://). Über http:// gibt Safari den Lagesensor nicht frei – bitte die Seite mit https:// öffnen.', 'warn'); return; }
    // iOS: Erlaubnis für den Lagesensor muss direkt im Tipp-Ereignis angefragt werden
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { toast('Der Zugriff auf Bewegung und Ausrichtung wurde abgelehnt. Safari fragt danach erst wieder, wenn der Tab geschlossen und die Seite neu geöffnet wird.', 'warn'); return; } }
      catch { toast('Bewegungssensor-Freigabe fehlgeschlagen.', 'warn'); return; }
    }
    addEventListener('deviceorientation', onOrient);
    saved = { pos: camera.position.clone(), quat: camera.quaternion.clone(), fov: camera.fov };
    controls.enabled = false;
    placeCam(); camera.fov = 70; camera.updateProjectionMatrix();
    if (!camera.parent) scene.add(camera);
    hud.visible = true; yaw0 = null; dev = null; gaze = null; gazeT = 0;
    panelRoot.visible = true; placePanels(); refreshPanels(true);
    labelEl.style.display = 'none';
    document.body.classList.add('vr-on'); ui.hidden = false; on = true; adj('lens', 0);
    toast('Tipp: Siehst du zwei Bilder, oben „enger“/„weiter“ tippen, bis beide Bilder genau hinter den Linsen liegen. „3D −“ hilft, wenn es anstrengend ist.', 'info');
    try { wake = await navigator.wakeLock?.request('screen'); } catch { /* egal */ }
    document.documentElement.requestFullscreen?.().catch(() => {});
    setTimeout(() => { if (on && !dev) toast('Kein Lagesensor gefunden – Cardboard braucht ein Handy oder Tablet.', 'warn'); }, 1500);
  }
  function exit() {
    on = false; ui.hidden = true; hud.visible = false; panelRoot.visible = false; lblRoot.visible = false; document.body.classList.remove('vr-on');
    removeEventListener('deviceorientation', onOrient);
    labelEl.style.display = '';
    if (saved) { camera.position.copy(saved.pos); camera.quaternion.copy(saved.quat); camera.fov = saved.fov; camera.updateProjectionMatrix(); }
    controls.enabled = true; controls.update();
    renderer.setSize(innerWidth, innerHeight);
    wake?.release?.(); wake = null;
    if (document.fullscreenElement) document.exitFullscreen?.();
  }

  function update(dt) {
    if (!on) return false;
    $('#vr-turn').style.display = innerHeight > innerWidth ? 'flex' : 'none';
    if (dev) {
      const orient = THREE.MathUtils.degToRad(screen.orientation?.angle ?? window.orientation ?? 0);
      orientToQuat(devQ, THREE.MathUtils.degToRad(dev.alpha), THREE.MathUtils.degToRad(dev.beta), THREE.MathUtils.degToRad(dev.gamma), orient);
      if (yaw0 === null) {
        azCal = az; elCal = el;
        // Blickrichtung beim Start = Richtung zum Mainboard
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(devQ); fwd.y = 0;
        const want = new THREE.Vector3(VR_T.x - camera.position.x, 0, VR_T.z - camera.position.z);
        yaw0 = Math.atan2(-want.x, -want.z) - Math.atan2(-fwd.x, -fwd.z);
        yawQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw0);
      }
      // Kopfdrehung + Ausgleich: wer um das Board geht oder höher steigt, behält das Board vor Augen
      yawQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw0 + (az - azCal));
      pitchQ.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(el - elCal));
      camera.quaternion.copy(yawQ).multiply(devQ).multiply(pitchQ);
    }
    glide(dt);
    camera.position.copy(camPos);   // Kamera-Flüge der normalen Ansicht hier ignorieren
    camera.updateMatrixWorld();
    modelT -= dt; refreshPanels(); syncLabels(dt);
    ray.setFromCamera(center, camera);
    // zuerst die Tafeln (liegen optisch vorne)
    let g = null; const prevPG = panelGaze; panelGaze = null;
    const ph = ray.intersectObjects(Object.values(panels).map(p => p.mesh).filter(m => m.visible), false)[0];
    if (ph) {
      const k = Object.keys(panels).find(k => panels[k].mesh === ph.object), b = panels[k].at(ph.uv);
      if (b) { panelGaze = { k, b }; g = `vr:${k}:${b.idx}`; }
      else g = 'vr:none';
    } else {
      const pri = priority?.() || [];
      const ph2 = pri.length ? ray.intersectObjects(pri, false)[0] : null, mh = ray.intersectObjects(pick(), false)[0];
      const hit = ph2 && (!mh || ph2.distance < mh.distance + 1.5) ? ph2 : mh;   // Schrauben vor der Platine darunter
      g = hit ? hit.object.userData.cid ? 'cid:' + hit.object.userData.cid : (hit.object.userData.part ? 'part:' + hit.object.userData.part : 'id:' + hit.object.userData.id) : null;
    }
    if (g === 'vr:none') g = null;
    if ((prevPG && prevPG.b.idx) !== (panelGaze && panelGaze.b.idx) || prevPG?.k !== panelGaze?.k) refreshPanels(true);
    if (g !== gaze) {
      gaze = g; gazeT = 0; peeked = false; setProgress(0); track.visible = !!g;
      const n = !g ? '' : g.startsWith('vr:') ? panelGaze.b.label : nameOf(g); label.set(n, n && !g.startsWith('vr:') ? tr(n) || '' : '');
    } else if (g) {
      gazeT += dt; if (gazeT > 0) setProgress(Math.min(1, gazeT / DWELL));
      // halber Ring: Info zum Bauteil öffnen; voller Ring: Aktion (Ein-/Ausbau)
      if (!peeked && gazeT >= DWELL / 2 && !g.startsWith('vr:')) { peeked = true; try { peek?.(g); } catch (e) { console.warn(e); } }
      track.visible = gazeT > -1;
      if (gazeT >= DWELL) fire(g);
    }
    dot.material.color.set(g ? 0x38bdf8 : 0xffffff);
    renderer.setSize(innerWidth, innerHeight);
    stereoRender();
    return true;
  }
  return { enter, exit, update, _panels: panels, get on() { return on; }, say: (t, s) => { if (on) { label.set(t, s || ''); gazeT = Math.min(gazeT, -1.5); } } };
}
