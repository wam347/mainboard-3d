// Tablet- und Smartphone-Anpassung: Klassen am <body>, Bedienleiste als Leiste rechts,
// Seitenleiste als Schublade, Doppeltippen statt Doppelklick.
const $ = s => document.querySelector(s);

export function initMobile({ onDoubleTap } = {}) {
  // Bedienknöpfe in Symbol + Beschriftung aufteilen (Beschriftung wird auf dem Handy ausgeblendet)
  document.querySelectorAll('.controls button').forEach(b => {
    const t = b.textContent.trim(); const m = t.match(/^(\S+)\s+(.+)$/);
    if (!m) return;
    b.dataset.full = t;
    b.textContent = '';
    const ic = document.createElement('span'); ic.className = 'ic no-tl'; ic.textContent = m[1];
    const lb = document.createElement('span'); lb.className = 'lb'; lb.textContent = m[2];
    b.append(ic, lb);
    if (!b.title) b.title = m[2];
  });

  const coarse = matchMedia('(pointer: coarse)').matches;
  const apply = () => {
    const w = innerWidth, h = innerHeight, b = document.body.classList;
    const phone = Math.min(w, h) <= 540;
    const compact = true;   // seit v27: Werkzeugleiste immer als Leiste rechts, Bereiche als Tabs oben
    b.toggle('ui-touch', coarse);
    b.toggle('ui-compact', compact);
    b.toggle('ui-phone', phone);
    b.toggle('ui-portrait', h > w);
    b.toggle('ui-narrow', compact && w < 900);
  };
  apply();
  const top = document.querySelector('header.top');
  if (top) new ResizeObserver(() => document.documentElement.style.setProperty('--hdr', top.offsetHeight + 'px')).observe(top);
  addEventListener('resize', apply);
  addEventListener('orientationchange', () => setTimeout(apply, 200));

  // Auf dem Handy startet die Seitenleiste geschlossen
  const sideBtn = document.querySelector('[data-toggle="side"]');
  const closeSide = () => { $('#side').classList.remove('open'); sideBtn?.classList.remove('active'); };
  if (document.body.classList.contains('ui-phone')) closeSide();

  // Wenig Platz: Seitenleiste und Info-Fenster schließen sich gegenseitig
  const crowded = () => document.body.classList.contains('ui-phone') || document.body.classList.contains('ui-narrow');
  new MutationObserver(() => {
    if (crowded() && $('#inspector').classList.contains('open') && $('#side').classList.contains('open')) closeSide();
  }).observe($('#inspector'), { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => {
    if (crowded() && $('#side').classList.contains('open')) $('#btn-close')?.click();
  }).observe($('#side'), { attributes: true, attributeFilter: ['class'] });

  // Doppeltippen (iOS löst auf Touch kein dblclick aus)
  let last = { t: 0, x: 0, y: 0 };
  document.querySelector('#canvas-container').addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch') return;
    const now = performance.now();
    if (now - last.t < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) { onDoubleTap?.(e); last.t = 0; }
    else last = { t: now, x: e.clientX, y: e.clientY };
  });
}
