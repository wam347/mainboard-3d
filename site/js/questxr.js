// Mixed Reality (WebXR immersive-ar mit Passthrough) für Meta Quest: Hand-Tracking und Controller.
// Das ganze Modell (Einheit cm) liegt während der Sitzung in einer Gruppe "world", die auf Meter skaliert
// und vor die Person auf Tischhöhe gestellt wird. Hände, Zeigestrahlen und Tafeln liegen direkt in der Szene (Meter).
import * as THREE from 'three';
import { tr, currentLang } from './i18n.js';

const $ = s => document.querySelector(s);
const PINCH_ON = 0.02, PINCH_OFF = 0.035;

// ------------------------------------------------------------ Canvas-Tafeln
function canvasPlane(w, h, px = 1024) {
  const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.renderOrder = 50; m.userData.cv = cv; m.userData.tex = tex;
  return m;
}
function wrap(c, text, x, y, maxW, lh, maxLines = 99) {
  const words = String(text || '').split(/\s+/); let line = '', n = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines) return y; }
    else line = t;
  }
  if (line) { c.fillText(line, x, y); y += lh; }
  return y;
}
const deText = el => el ? [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join('').trim() : '';

export function createQuestXR(app) {
  const { renderer, scene, camera, controls, labelEl, parts, pickParts, boardPick, DATA, toast } = app;
  let session = null, world = null, placed = false, waitFrames = 0, scale = 0.02, lastInfo = '';
  const own = new Set();                 // Objekte, die in Metern direkt in der Szene liegen
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const ray = new THREE.Raycaster();

  // ---------- Tafeln
  const info = canvasPlane(0.46, 0.30); info.visible = false;
  const bar = new THREE.Group(); bar.visible = false;
  const BTN = [
    { id: 'power', w: 0.1, text: () => app.powered() ? '⏻ Aus' : '⏻ Ein' },
    { id: 'smaller', w: 0.05, text: () => '−' },
    { id: 'bigger', w: 0.05, text: () => '+' },
    { id: 'place', w: 0.1, text: () => '↺ Platz' },
    { id: 'strip', w: 0.13, text: () => '⬆ Alle aus' },
    { id: 'reset', w: 0.13, text: () => '⬇ Alle ein' },
    { id: 'exit', w: 0.1, text: () => '✕ Ende' },
  ];
  let bx = 0;
  const buttons = BTN.map(b => {
    const m = canvasPlane(b.w, 0.045, Math.round(b.w * 4000)); m.userData.btn = b; m.position.x = bx + b.w / 2; bx += b.w + 0.01;
    bar.add(m); return m;
  });
  buttons.forEach(m => m.position.x -= bx / 2);
  function drawButton(m, hot) {
    const { cv, tex, btn } = m.userData, c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = hot ? '#38bdf8' : 'rgba(15,23,42,.92)'; c.strokeStyle = '#38bdf8'; c.lineWidth = 6;
    c.beginPath(); c.roundRect(4, 4, cv.width - 8, cv.height - 8, 22); c.fill(); c.stroke();
    c.fillStyle = hot ? '#04121c' : '#fff'; c.font = `700 ${Math.round(cv.height * 0.5)}px Calibri, system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(btn.text(), cv.width / 2, cv.height / 2 + 2, cv.width - 20);
    tex.needsUpdate = true;
  }
  function drawInfo(title, sub, desc) {
    const { cv, tex } = info.userData, c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = 'rgba(11,15,25,.9)'; c.beginPath(); c.roundRect(4, 4, cv.width - 8, cv.height - 8, 34); c.fill();
    c.strokeStyle = '#38bdf8'; c.lineWidth = 5; c.stroke();
    const L = currentLang?.(); const t2 = (s) => (L ? tr(s) : null);
    let y = 70; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = '#fff'; c.font = '700 46px Calibri, system-ui, sans-serif'; y = wrap(c, title, 40, y, cv.width - 80, 50, 2);
    if (t2(title)) { c.fillStyle = '#7dd3fc'; c.font = 'italic 32px Calibri, system-ui, sans-serif'; y = wrap(c, t2(title), 40, y, cv.width - 80, 36, 2); }
    if (sub) { c.fillStyle = '#94a3b8'; c.font = '28px Calibri, system-ui, sans-serif'; y = wrap(c, sub, 40, y + 4, cv.width - 80, 32, 1); }
    y += 14; c.fillStyle = '#dbe3ee'; c.font = '30px Calibri, system-ui, sans-serif';
    y = wrap(c, desc, 40, y, cv.width - 80, 36, t2(desc) ? 6 : 12);
    if (t2(desc)) { c.fillStyle = '#7dd3fc'; c.font = 'italic 26px Calibri, system-ui, sans-serif'; wrap(c, t2(desc), 40, y + 6, cv.width - 80, 30, 6); }
    tex.needsUpdate = true;
  }

  // ---------- Eingaben: zwei Hände + zwei Controller
  const tipGeo = new THREE.SphereGeometry(0.008, 12, 8);
  const inputs = [0, 1].map(i => {
    const hand = renderer.xr.getHand(i), ctrl = renderer.xr.getController(i);
    const tipI = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const tipT = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
    tipI.visible = tipT.visible = false;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: .8 }));
    line.scale.z = 2; line.visible = false; ctrl.add(line);
    const inp = { i, hand, ctrl, tipI, tipT, line, kind: null, pressed: false, pos: new THREE.Vector3(), start: new THREE.Vector3(), t0: 0, grab: null, rayDist: 0.5, btnCool: 0, hist: [], maxMove: 0 };
    hand.addEventListener('connected', e => { if (e.data.hand) inp.kind = 'hand'; });
    ctrl.addEventListener('connected', e => { if (!e.data.hand) { inp.kind = 'ctrl'; line.visible = true; } });
    hand.addEventListener('disconnected', () => { if (inp.kind === 'hand') inp.kind = null; });
    ctrl.addEventListener('disconnected', () => { if (inp.kind === 'ctrl') { inp.kind = null; line.visible = false; } });
    ctrl.addEventListener('selectstart', () => { if (inp.kind === 'ctrl' || inp.kind === null) { inp.kind = inp.kind || 'ctrl'; press(inp, true); } });
    ctrl.addEventListener('selectend', () => { if (inp.kind !== 'hand') press(inp, false); });
    return inp;
  });

  // Strahl eines Controllers
  function ctrlRay(inp) {
    const m = inp.ctrl.matrixWorld;
    ray.ray.origin.setFromMatrixPosition(m);
    ray.ray.direction.set(0, 0, -1).transformDirection(m);
    return ray;
  }
  function partOfMesh(o) { return o?.userData?.part ? app.partById[o.userData.part] : null; }

  // ---------- Greifen / Loslassen
  function press(inp, down) {
    if (down === inp.pressed) return;
    inp.pressed = down;
    if (down) {
      inp.t0 = performance.now(); inp.maxMove = 0;
      if (inp.kind === 'ctrl') {
        const r = ctrlRay(inp);
        const bh = r.intersectObjects(buttons, false)[0]; if (bh) { hitButton(bh.object.userData.btn.id); inp.grab = { none: true }; return; }
        const h = r.intersectObjects([...pickParts, ...boardPick], false)[0];
        inp.rayDist = h ? h.distance : 0.6;
        inp.pos.copy(r.ray.origin).addScaledVector(r.ray.direction, inp.rayDist);
        inp.start.copy(inp.pos);
        const p = partOfMesh(h?.object);
        if (p && !p.moving) return beginGrab(inp, p);
        inp.grab = h ? { board: true, hitId: h.object.userData.id, off: world.position.clone().sub(inp.pos) } : { none: true };
        return;
      }
      inp.start.copy(inp.pos); inp.aim = inp.pos.clone();
      // nächstgelegenes Bauteil an der Greifstelle (auch kurz vor dem Zusammenführen der Finger)
      let best = null, bd = Infinity;
      const pts = [inp.pos, ...inp.hist.map(h => h.p)];
      for (const p of parts) {
        if (p.moving || !p.obj.visible) continue;
        const box = new THREE.Box3().setFromObject(p.obj), ctr = box.getCenter(new THREE.Vector3());
        for (const q of pts) {
          const d = box.distanceToPoint(q); if (d > 0.03) continue;
          const sc = d + 0.3 * Math.hypot(ctr.x - q.x, ctr.z - q.z);
          if (sc < bd) { bd = sc; best = p; }
        }
      }
      if (best) return beginGrab(inp, best);
      const nearBoard = new THREE.Box3().setFromObject(world).expandByScalar(0.03).containsPoint(inp.pos);
      inp.grab = nearBoard ? { board: true, off: world.position.clone().sub(inp.pos) } : { none: true };
    } else {
      const g = inp.grab; inp.grab = null;
      if (!g || g.none) return;
      const moved = inp.kind === 'hand' ? inp.maxMove : inp.pos.distanceTo(inp.start);
      const short = performance.now() - inp.t0 < 600 && moved < 0.015;
      if (g.part) {
        if (!g.started) { if (short) app.select(g.part.info); return; }
        const msg = app.dragEnd(g.part, g.snap);
        if (msg) say(msg);
        return;
      }
      if (g.board && short) {
        // Antippen ohne Bauteil: Element auf dem Board darunter anzeigen
        let id = g.hitId;
        if (!id) {
          ray.ray.origin.copy(inp.aim || inp.pos).add(tmp.set(0, 0.05, 0)); ray.ray.direction.set(0, -1, 0);
          id = ray.intersectObjects(boardPick, false)[0]?.object.userData.id;
        }
        if (id) app.select(id);
      }
    }
  }
  function beginGrab(inp, p) {
    const local = world.worldToLocal(inp.pos.clone());
    inp.grab = { part: p, started: false, off: local.sub(p.obj.position) };
  }
  function say(t) { drawInfo(t, '', ''); info.visible = true; lastInfo = '!' + t; setTimeout(() => { if (lastInfo === '!' + t) lastInfo = ''; }, 2500); }

  function hitButton(id) {
    if (id === 'power') app.powerOn();
    if (id === 'bigger' || id === 'smaller') setScale(id === 'bigger' ? Math.min(0.05, scale + 0.01) : Math.max(0.01, scale - 0.01));
    if (id === 'place') placed = false;
    if (id === 'strip') app.strip();
    if (id === 'reset') app.reset();
    if (id === 'exit') session?.end();
    setTimeout(() => buttons.forEach(b => drawButton(b, false)), 150);
  }
  function setScale(s) {
    const c = world.localToWorld(tmp.set(6, 0, 7));
    world.scale.setScalar(s); world.updateMatrixWorld();
    const c2 = world.localToWorld(tmp2.set(6, 0, 7));
    world.position.add(c.sub(c2)); scale = s;
    lastInfo = ''; say(`Größe: ${Math.round(s * 100)} : 1`);
  }

  // ---------- Platzieren vor der Person auf Tischhöhe
  function place() {
    const cam = renderer.xr.getCamera();
    const head = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const fwd = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld); fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize();
    world.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0);
    world.scale.setScalar(scale);
    world.updateMatrixWorld();
    const target = head.clone().addScaledVector(fwd, 0.55); target.y = Math.max(0.55, head.y - 0.5);
    const c = world.localToWorld(tmp.set(11, 1.2, 4));
    world.position.add(target.sub(c));
    world.updateMatrixWorld();
    // Tafeln: Infotafel rechts, Knopfleiste vorne
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    info.position.copy(head).addScaledVector(fwd, 0.6).addScaledVector(right, 0.42); info.position.y = head.y - 0.12;
    bar.position.copy(head).addScaledVector(fwd, 0.26);
    bar.position.y = target.y + 0.06;
    placed = true;
  }

  // ---------- Sitzung
  async function supported() {
    try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar')); } catch { return false; }
  }
  async function start() {
    if (session) return;
    if (!navigator.xr) { toast('Dieses Gerät/dieser Browser kann kein WebXR.', 'warn'); return; }
    try {
      session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor'] });
    } catch (e) { toast('Mixed Reality konnte nicht gestartet werden: ' + e.message, 'warn'); session = null; return; }
    world = new THREE.Group(); world.name = 'xr-world';
    [...scene.children].forEach(o => { if (o !== camera) world.add(o); });
    scene.add(world);
    own.clear();
    for (const inp of inputs) { scene.add(inp.hand, inp.ctrl, inp.tipI, inp.tipT); own.add(inp.hand).add(inp.ctrl).add(inp.tipI).add(inp.tipT); }
    scene.add(info, bar); own.add(info).add(bar); own.add(world);
    info.visible = false; bar.visible = true; buttons.forEach(b => drawButton(b, false));
    app.xrMode(true);
    labelEl.style.display = 'none'; controls.enabled = false;
    renderer.shadowMap.enabled = false;
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    renderer.xr.setFoveation?.(1);
    await renderer.xr.setSession(session);
    placed = false; lastInfo = '';
    session.addEventListener('end', stop);
  }
  function stop() {
    if (!world) return;
    for (const inp of inputs) { if (inp.grab?.part?.moving === false && inp.grab.started) app.dragEnd(inp.grab.part, null); inp.grab = null; inp.pressed = false; }
    [...world.children].forEach(o => scene.add(o));
    scene.remove(world); own.forEach(o => scene.remove(o)); world = null; session = null;
    renderer.xr.enabled = false; renderer.shadowMap.enabled = true;
    labelEl.style.display = ''; controls.enabled = true;
    app.xrMode(false);
    renderer.setSize(innerWidth, innerHeight);
  }

  // ---------- pro Bild
  function update(dt) {
    if (!session || !world) return;
    // neu hinzugekommene Szene-Objekte gehören ins Modell
    for (const o of [...scene.children]) if (!own.has(o) && o !== camera) world.add(o);
    if (!placed) { if (++waitFrames > 15) { place(); waitFrames = 0; } return; }
    for (const inp of inputs) {
      inp.tipI.visible = inp.tipT.visible = false;
      if (inp.kind === 'hand') {
        const ji = inp.hand.joints?.['index-finger-tip'], jt = inp.hand.joints?.['thumb-tip'];
        if (!ji || !jt || !ji.visible) { if (inp.pressed) press(inp, false); continue; }
        ji.getWorldPosition(tmp); jt.getWorldPosition(tmp2);
        inp.tipI.position.copy(tmp); inp.tipT.position.copy(tmp2); inp.tipI.visible = inp.tipT.visible = true;
        const d = tmp.distanceTo(tmp2);
        // Beim Öffnen der Finger den Greifpunkt einfrieren, damit das Bauteil nicht mitwandert
        if (!inp.pressed || d < 0.025) inp.pos.copy(tmp).add(tmp2).multiplyScalar(0.5);
        if (inp.pressed && d < 0.025) inp.maxMove = Math.max(inp.maxMove, inp.pos.distanceTo(inp.start));
        if (!inp.pressed) { const now = performance.now(); inp.hist.push({ t: now, p: inp.pos.clone() }); while (inp.hist.length && now - inp.hist[0].t > 500) inp.hist.shift(); }
        // Knopf mit Zeigefinger antippen
        inp.btnCool -= dt;
        if (inp.btnCool <= 0) for (const b of buttons) {
          const lp = b.worldToLocal(tmp.clone());
          if (Math.abs(lp.z) < 0.015 && Math.abs(lp.x) < b.userData.btn.w / 2 && Math.abs(lp.y) < 0.025) { drawButton(b, true); hitButton(b.userData.btn.id); inp.btnCool = 0.8; break; }
        }
        if (!inp.pressed && d < PINCH_ON) press(inp, true);
        else if (inp.pressed && d > PINCH_OFF) press(inp, false);
      } else if (inp.kind === 'ctrl') {
        const r = ctrlRay(inp);
        if (inp.pressed) inp.pos.copy(r.ray.origin).addScaledVector(r.ray.direction, inp.rayDist);
        const h = r.intersectObjects([...buttons, ...pickParts, ...boardPick], false)[0];
        inp.line.scale.z = h ? h.distance : 2;
      }
      const g = inp.grab;
      if (!inp.pressed || !g) continue;
      if (g.part) {
        const p = g.part;
        if (!g.started) {
          if (inp.pos.distanceTo(inp.start) < 0.012) continue;
          const why = app.dragBegin(p); if (why) { say(why); inp.grab = { none: true }; continue; }
          g.started = true;
        }
        const local = world.worldToLocal(inp.pos.clone()).sub(g.off);
        g.snap = app.dragTo(p, local);
      } else if (g.board) {
        world.position.copy(inp.pos).add(g.off);
      }
    }
    // Infotafel: Start-Ablauf oder ausgewähltes Bauteil
    let key = '', t = '', s = '', d = '';
    if (lastInfo.startsWith('!')) key = lastInfo;
    else if ($('#seq-banner')?.classList.contains('open')) { t = deText($('#seq-title')); d = deText($('#seq-desc')); s = deText($('#seq-count')); key = 'seq' + t + s; }
    else if (app.selected()) { const it = DATA.items[app.selected()]; if (it) { t = it.title; s = it.subtitle || ''; d = it.desc; key = 'sel' + app.selected(); } }
    if (key !== lastInfo) {
      lastInfo = key;
      if (key && !key.startsWith('!')) { drawInfo(t, s, d); info.visible = true; } else if (!key) info.visible = false;
      buttons[0] && drawButton(buttons[0], false);
    }
    const head = new THREE.Vector3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld);
    info.lookAt(head.x, info.position.y, head.z);
    bar.lookAt(head.x, bar.position.y + 0.15, head.z);
  }

  return { start, update, supported, say: t => world && say(t), get active() { return !!session; }, hands: inputs.map(i => i.hand) };
}
