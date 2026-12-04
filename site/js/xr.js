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

export function createCardboard({ renderer, scene, camera, controls, labelEl, pick, priority, nameOf, act, toast }) {
  // Eigene Stereo-Darstellung: Bildabstand (Mitte links ↔ Mitte rechts) passend zu den Linsen, Augenabstand einstellbar
  const stereo = new THREE.StereoCamera();
  const load = (k, d) => { try { const v = parseFloat(localStorage.getItem(k)); return isFinite(v) ? v : d; } catch { return d; } };
  const PX_PER_MM = 6.0;                                     // CSS-Pixel je mm (iPhone/Android ca. 6)
  let lensMM = load('mb3d-vr-lens2', 60), depth = load('mb3d-vr-depth2', 0.6), dist = load('mb3d-vr-dist2', 1.7);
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
    else if (kind === 'dist') { dist = Math.max(0.8, Math.min(3, +(dist + d).toFixed(1))); try { localStorage.setItem('mb3d-vr-dist2', dist); } catch { } if (on) placeCam(); }
    else { depth = Math.max(0.2, Math.min(2, +(depth + d).toFixed(1))); try { localStorage.setItem('mb3d-vr-depth2', depth); } catch { } }
    const el = document.getElementById('vr-val'); if (el) el.textContent = `Bildabstand ${lensMM} mm · 3D ${Math.round(depth * 100)} % · Abstand ${Math.round(dist * 100)} %`;
  }
  // Betrachtungsabstand: Blickpunkt Board-Mitte, Kamera schräg darüber; dist skaliert den Abstand
  const VR_T = new THREE.Vector3(6, 0, 4), VR_OFF = new THREE.Vector3(0, 24, 23);
  function placeCam() {
    camera.position.copy(VR_T).addScaledVector(VR_OFF, dist); camera.updateMatrixWorld();
    const z = VR_OFF.length() * dist * 0.9; hud.position.z = -z; hud.scale.setScalar(5 * z / 30);   // Fadenkreuz etwa in Board-Tiefe
  }
  let on = false, dev = null, yaw0 = null, saved = null, wake = null;
  let gaze = null, gazeT = 0;
  const DWELL = 1.6;
  const devQ = new THREE.Quaternion(), yawQ = new THREE.Quaternion();
  const ray = new THREE.Raycaster(), center = new THREE.Vector2(0, 0);

  // Fadenkreuz mit Fortschrittsring, hängt vor der Kamera
  const hud = new THREE.Group();
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.09, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }));
  const prog = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.19, 48, 1, 0, 0.001), new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false, transparent: true }));
  dot.renderOrder = prog.renderOrder = 999;
  const label = textSprite(); label.position.set(0, -0.75, 0);
  hud.add(dot, prog, label); hud.position.set(0, 0, -30); hud.scale.setScalar(5); hud.visible = false;
  camera.add(hud);

  const ui = document.createElement('div');
  ui.id = 'vr-ui'; ui.hidden = true;
  ui.innerHTML = `<div class="vr-mid"></div><button id="vr-exit">✕ Cardboard beenden</button><div id="vr-turn">📱↻ Handy quer halten</div>
    <div id="vr-set"><button data-a="lens:-1">◀▶ enger</button><button data-a="lens:1">◀ ▶ weiter</button><span id="vr-val"></span><button data-a="depth:-0.1">3D −</button><button data-a="depth:0.1">3D +</button><button data-a="dist:-0.2">näher</button><button data-a="dist:0.2">weiter weg</button></div>`;
  document.body.appendChild(ui);
  ui.addEventListener('click', e => {
    const a = e.target.closest?.('[data-a]');
    if (a) { const [k, d] = a.dataset.a.split(':'); adj(k, +d); return; }
    if (e.target.id === 'vr-exit') exit(); else if (gaze) { fire(gaze); }
  });

  const onOrient = e => { if (e.alpha == null) return; dev = e; };

  function setProgress(k) {
    prog.geometry.dispose();
    prog.geometry = new THREE.RingGeometry(0.13, 0.19, 48, 1, Math.PI / 2, -Math.max(0.001, k) * Math.PI * 2);
  }
  function fire(g) {
    const r = act(g);
    gazeT = -0.8; setProgress(0);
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
    labelEl.style.display = 'none';
    document.body.classList.add('vr-on'); ui.hidden = false; on = true; adj('lens', 0);
    toast('Tipp: Siehst du zwei Bilder, oben „enger“/„weiter“ tippen, bis beide Bilder genau hinter den Linsen liegen. „3D −“ hilft, wenn es anstrengend ist.', 'info');
    try { wake = await navigator.wakeLock?.request('screen'); } catch { /* egal */ }
    document.documentElement.requestFullscreen?.().catch(() => {});
    setTimeout(() => { if (on && !dev) toast('Kein Lagesensor gefunden – Cardboard braucht ein Handy oder Tablet.', 'warn'); }, 1500);
  }
  function exit() {
    on = false; ui.hidden = true; hud.visible = false; document.body.classList.remove('vr-on');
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
        // Blickrichtung beim Start = Richtung zum Mainboard
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(devQ); fwd.y = 0;
        const want = new THREE.Vector3(6 - camera.position.x, 0, 4 - camera.position.z);
        yaw0 = Math.atan2(-want.x, -want.z) - Math.atan2(-fwd.x, -fwd.z);
        yawQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw0);
      }
      camera.quaternion.copy(yawQ).multiply(devQ);
    }
    camera.updateMatrixWorld();
    ray.setFromCamera(center, camera);
    const pri = priority?.() || [];
    const hit = (pri.length && ray.intersectObjects(pri, false)[0]) || ray.intersectObjects(pick(), false)[0];
    const g = hit ? hit.object.userData.cid ? 'cid:' + hit.object.userData.cid : (hit.object.userData.part ? 'part:' + hit.object.userData.part : 'id:' + hit.object.userData.id) : null;
    if (g !== gaze) {
      gaze = g; gazeT = 0; setProgress(0);
      const n = g ? nameOf(g) : ''; label.set(n, n ? tr(n) || '' : '');
    } else if (g) {
      gazeT += dt; if (gazeT > 0) setProgress(Math.min(1, gazeT / DWELL));
      if (gazeT >= DWELL) fire(g);
    }
    dot.material.color.set(g ? 0x38bdf8 : 0xffffff);
    renderer.setSize(innerWidth, innerHeight);
    stereoRender();
    return true;
  }
  return { enter, exit, update, get on() { return on; } };
}
