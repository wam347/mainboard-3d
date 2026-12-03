// Zweisprachige Anzeige: Deutsch bleibt stehen, darunter (oder dahinter) klein die gewählte Sprache.
// Funktioniert automatisch für alle Texte, deren deutscher Wortlaut im Wörterbuch data/i18n.json steht.

const LANGS = { '': 'Nur Deutsch', en: 'Deutsch + English', uk: 'Deutsch + Українська', tr: 'Deutsch + Türkçe' };
const SKIP = new Set(['SCRIPT', 'STYLE', 'OPTION', 'TEXTAREA', 'INPUT', 'SELECT', 'svg', 'CANVAS']);
const INLINE_PARENT = new Set(['BUTTON', 'LABEL', 'TH', 'TD', 'A', 'SPAN', 'B', 'SMALL', 'STRONG', 'EM', 'I', 'SUMMARY']);
let lang = '', dict = null, all = null, pending = false, observer = null;
try { lang = localStorage.getItem('mb3d-lang') || ''; } catch { }

async function load() {
  if (!all) { try { all = await (await fetch('data/i18n.json')).json(); } catch { all = {}; } }
  dict = lang ? all[lang] || null : null;
}
const skipEl = (el) => {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    if (SKIP.has(e.tagName) || e.tagName === 'X-TL' || e.classList?.contains('tl') || e.id === 'biosui' || e.id === 'canvas-container' || e.classList?.contains('no-tl')) return true;
  }
  return false;
};
function apply(root = document.body) {
  if (!dict) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const todo = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const key = n.nodeValue.trim(); if (key.length < 3) continue;
    const t = dict[key]; if (!t) continue;
    const p = n.parentElement; if (!p || skipEl(p)) continue;
    const nx = n.nextSibling;
    if (nx && nx.nodeType === 1 && nx.classList.contains('tl')) { if (nx.dataset.k === key) continue; nx.remove(); }
    todo.push([n, key, t, p]);
  }
  for (const [n, key, t, p] of todo) {
    const s = document.createElement('x-tl');
    const inControls = !!p.closest('.controls, .b-keys, .sc-tabs, .kf-nav, .tabs');
    const inline = inControls || INLINE_PARENT.has(p.tagName) && key.length < 45;
    s.className = 'tl' + (inline ? ' in' : '') + (inControls ? ' tiny' : '');
    s.dataset.k = key; s.textContent = t; s.lang = lang;
    const disp = getComputedStyle(p).display;
    if ((disp.includes('flex') || disp.includes('grid')) && !p.classList.contains('tlw') && !inControls) {
      // Text ist direktes Flex-/Grid-Kind: Original + Übersetzung zusammen einpacken
      const w = document.createElement('x-tlw'); n.before(w); w.append(n, s); s.classList.remove('in');
    } else n.after(s);
  }
  // Tooltips
  root.querySelectorAll?.('[title]').forEach(el => {
    const de = el.dataset.titleDe ?? el.getAttribute('title'); const t = dict[de?.trim()];
    if (t) { el.dataset.titleDe = de; el.setAttribute('title', `${de}\n${t}`); }
  });
}
function clear() {
  document.querySelectorAll('.tl').forEach(e => e.remove());
  document.querySelectorAll('x-tlw').forEach(w => w.replaceWith(...w.childNodes));
  document.querySelectorAll('[data-title-de]').forEach(el => { el.setAttribute('title', el.dataset.titleDe); delete el.dataset.titleDe; });
}
function schedule() { if (pending || !dict) return; pending = true; requestAnimationFrame(() => { pending = false; observer.disconnect(); apply(); observe(); }); }
function observe() { observer.observe(document.body, { childList: true, subtree: true, characterData: true }); }

export async function initI18n() {
  observer = new MutationObserver(schedule);
  const sel = document.getElementById('lang');
  if (sel) {
    sel.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${v}</option>`).join('');
    sel.onchange = () => setLang(sel.value);
  }
  await setLang(lang);
}
export async function setLang(l) {
  lang = l; try { localStorage.setItem('mb3d-lang', l); } catch { }
  document.documentElement.classList.toggle('bilingual', !!l);
  observer.disconnect(); clear();
  await load();
  if (dict) { apply(); observe(); }
}
export const currentLang = () => lang;
/** Übersetzung eines Textes (oder null) – z. B. für Toasts, die nur kurz sichtbar sind */
export const tr = (de) => (dict && dict[de]) || null;
