// Lernpfad: kleine Aufträge je Unterrichtsstufe, werden automatisch geprüft.
// Jeder Auftrag reagiert auf ein Ereignis (ev.type) und prüft ggf. den Zustand (st).
import { STAGES, locked } from './stages.js';

const ram = st => st.ram.slice().sort().join('+');
export const TASKS = [
  // 1 Mainboard
  { id: '1-lex', stage: 1, title: 'Formfaktor nachlesen', text: 'Öffne im Lexikon die Seite „Das Mainboard“ und finde heraus, welcher Formfaktor das Board hat.', on: 'page', test: e => e.page === 'board' },
  { id: '1-pch', stage: 1, title: 'Den Chipsatz finden', text: 'Klicke auf dem Board den Chipsatz (PCH) an und lies, wofür er zuständig ist.', on: 'select', test: e => e.id === 'chipset' },
  { id: '1-boot', stage: 1, title: 'PC starten', text: 'Schalte den PC ein und beobachte den Start-Ablauf bis zum Ende.', on: 'boot' },
  { id: '1-quiz', stage: 1, title: 'Quiz Mainboard', text: 'Löse das Quiz „Das Mainboard“ mit mindestens 4 richtigen Antworten.', on: 'quiz', test: e => e.topic === 'board' && e.correct >= 4 },
  // 2 CPU
  { id: '2-out', stage: 2, title: 'CPU ausbauen', text: 'Nimm den CPU-Kühler ab und baue die CPU aus dem Sockel aus.', on: 'remove', test: e => e.type2 === 'cpu' },
  { id: '2-sock', stage: 2, title: 'Sockel untersuchen', text: 'Prüfe den leeren Sockel, bevor die CPU wieder hineinkommt: Klicke ihn an und lies, wie viele Kontakte er hat und worauf man achten muss.', after: '2-out', on: 'select', test: e => e.id === 'socket' },
  { id: '2-in', stage: 2, title: 'CPU und Kühler einbauen', text: 'Erst nachdem du den Sockel geprüft hast: Setze die CPU wieder ein und montiere den Kühler.', after: '2-sock', on: 'insert', test: (e, st) => e.type2 === 'cooler' && st.cpu },
  { id: '2-quiz', stage: 2, title: 'Quiz Prozessor', text: 'Löse das Quiz „Prozessor (CPU)“ mit mindestens 5 richtigen Antworten.', on: 'quiz', test: e => e.topic === 'cpu' && e.correct >= 5 },
  { id: '2-scen', stage: 2, title: 'Fehler: PC geht aus', text: 'Löse das Szenario „PC geht nach Sekunden aus“.', on: 'scen', test: e => e.id === 'heat' },
  // 3 RAM
  { id: '3-out', stage: 3, title: 'RAM ausbauen', text: 'Baue alle RAM-Module aus.', on: 'remove', test: (e, st) => e.type2 === 'ram' && st.ram.length === 0 },
  { id: '3-dual', stage: 3, title: 'Dual-Channel richtig bestücken', text: 'Setze genau zwei Module so ein, wie es das Handbuch für Dual-Channel empfiehlt.', on: 'insert', test: (e, st) => e.type2 === 'ram' && ram(st) === 'dimmA2+dimmB2' },
  { id: '3-single', stage: 3, title: 'Start mit einem Modul', text: 'Starte den PC mit nur einem RAM-Modul. Was zeigt der Systemcheck?', on: 'boot', test: (e, st) => st.ram.length === 1 },
  { id: '3-quiz', stage: 3, title: 'Quiz Arbeitsspeicher', text: 'Löse das Quiz „Arbeitsspeicher (RAM)“ mit mindestens 4 richtigen Antworten.', on: 'quiz', test: e => e.topic === 'ram' && e.correct >= 4 },
  { id: '3-scen', stage: 3, title: 'Fehler: zu langsam', text: 'Löse das Szenario „PC ist langsamer als erwartet“.', on: 'scen', test: e => e.id === 'channel' },
  // 4 Schnittstellen
  { id: '4-bus', stage: 4, title: 'Alle Busse anzeigen', text: 'Lass dir alle Busse anzeigen. Welcher hat die höchste Bandbreite?', on: 'flow' },
  { id: '4-gpu', stage: 4, title: 'Grafikkarte richtig einbauen', text: 'Setze die Grafikkarte in den Steckplatz mit den meisten Lanes.', on: 'insert', test: e => e.type2 === 'gpu' && e.slot === 'pcie16' },
  { id: '4-route', stage: 4, title: 'Vom Tastendruck zum Bild', text: 'Spiele im Reiter „Datenfluss“ den Weg „Tastendruck bis zum Bild“ ab.', on: 'route', test: e => e.id === 'key' },
  { id: '4-quiz', stage: 4, title: 'Quiz PCI Express', text: 'Löse das Quiz „PCI Express & Grafikkarte“ mit mindestens 4 richtigen Antworten.', on: 'quiz', test: e => e.topic === 'pcie' && e.correct >= 4 },
  { id: '4-scen', stage: 4, title: 'Fehler: Spiele ruckeln', text: 'Löse das Szenario „Spiele ruckeln trotz guter Grafikkarte“.', on: 'scen', test: e => e.id === 'gpuslot' },
  // 5 Netzteil
  { id: '5-24', stage: 5, title: 'Hauptstrom anschließen', text: 'Ziehe den 24-Pin-Stecker ab und stecke ihn wieder an.', on: 'insert', test: e => e.type2 === 'atx24' },
  { id: '5-12v', stage: 5, title: '+12 V messen', text: 'Öffne die Netzteil-Werkbank, schalte das Netzteil ein (Büroklammer) und miss am 24-Pin-Stecker +12 V gegen Masse.', on: 'bench', test: e => e.act === '12v' },
  { id: '5-clip', stage: 5, title: 'Büroklammer-Trick', text: 'Starte ein Netzteil ohne Mainboard: PS_ON (grün) mit Masse brücken.', on: 'bench', test: e => e.act === 'clip' },
  { id: '5-diag', stage: 5, title: 'Defektes Netzteil finden', text: 'Hol dir in der Werkbank einen Prüfling, miss ihn und stelle die richtige Diagnose.', on: 'bench', test: e => e.act === 'diag' && e.fault !== 'ok' },
  { id: '5-eff', stage: 5, title: 'Effizienz berechnen', text: 'Berechne im Reiter „Effizienz“ der Werkbank, was ein Netzteil pro Jahr an Strom kostet – ändere dazu einen Wert (z. B. die Effizienzklasse).', on: 'bench', test: e => e.act === 'eff' },
  { id: '5-quiz', stage: 5, title: 'Quiz Stromversorgung', text: 'Löse das Quiz „Stromversorgung & VRM“ mit mindestens 4 richtigen Antworten.', on: 'quiz', test: e => e.topic === 'power' && e.correct >= 4 },
  { id: '5-scen', stage: 5, title: 'Fehler: Lüfter drehen', text: 'Löse das Szenario „Lüfter drehen, sonst passiert nichts“.', on: 'scen', test: e => e.id === 'eps' },
  // 6 Massenspeicher
  { id: '6-ssd', stage: 6, title: 'SSD einbauen', text: 'Setze eine NVMe-SSD in M2A_CPU und schraube sie fest (oder setze den Kühlkörper auf).', on: 'secure', test: e => e.slot === 'm2a' },
  { id: '6-cmp', stage: 6, title: 'M2A_CPU oder M2P_SB?', text: 'Spiele im Reiter „Datenfluss“ den Vergleich „M2A_CPU vs. M2P_SB“ ab.', on: 'route', test: e => e.id === 'm2cmp' },
  { id: '6-quiz', stage: 6, title: 'Quiz Massenspeicher', text: 'Löse das Quiz „Massenspeicher“ mit mindestens 4 richtigen Antworten.', on: 'quiz', test: e => e.topic === 'storage' && e.correct >= 4 },
  { id: '6-build', stage: 6, title: 'Grundaufbau', text: 'Löse das Szenario „Grundaufbau: einen PC zusammenbauen“.', on: 'scen', test: e => e.id === 'build' },
  // 7 IT-Systeme
  { id: '7-konfig', stage: 7, title: 'Kundenauftrag abgeben', text: 'Stelle im PC-Konfigurator einen Kundenauftrag zusammen, vergleiche die Varianten und gib ab.', on: 'konfig' },
  { id: '7-air', stage: 7, title: 'Luftstrom optimieren', text: 'Richte im Gehäuse die Lüfter so aus, dass vorne kühle Luft hinein- und hinten/oben warme Luft hinausströmt.', on: 'case-air', test: e => e.level === 'gut' },
  { id: '7-cable', stage: 7, title: 'Kabelmanagement', text: 'Verlege alle angeschlossenen Kabel hinter den Mainboard-Träger.', on: 'case-air', test: e => e.tidy && e.cables >= 3 },
  { id: '7-heat', stage: 7, title: 'Fehler: zu heiß', text: 'Löse das Szenario „Der Gaming-PC wird zu heiß“.', on: 'scen', test: e => e.id === 'airflow' },
  { id: '7-case', stage: 7, title: 'Einbau ins Gehäuse', text: 'Löse das Szenario „Umzug ins neue Gehäuse“.', on: 'scen', test: e => e.id === 'case' },
  // 8 Betriebssysteme
  { id: '8-win11', stage: 8, title: 'Windows 11 installieren', text: 'Löse das Szenario „Die Installation bricht ab“.', on: 'scen', test: e => e.id === 'win11' },
  { id: '8-vm', stage: 8, title: 'Virtuelle Maschine', text: 'Löse das Szenario „Die virtuelle Maschine will nicht“.', on: 'scen', test: e => e.id === 'vm' },
  // 9 BIOS/UEFI
  { id: '9-open', stage: 9, title: 'BIOS-Setup öffnen', text: 'Öffne beim Start mit Entf das BIOS-Setup.', on: 'bios-open' },
  { id: '9-xmp', stage: 9, title: 'XMP aktivieren', text: 'Aktiviere im BIOS das XMP-Profil und speichere mit F10.', on: 'bios-save', test: (e, st) => st.cmos.xmp },
  { id: '9-quiz', stage: 9, title: 'Quiz BIOS & UEFI', text: 'Löse das Quiz „BIOS, UEFI & Bootvorgang“ mit mindestens 4 richtigen Antworten.', on: 'quiz', test: e => e.topic === 'firmware' && e.correct >= 4 },
  { id: '9-order', stage: 9, title: 'Bootreihenfolge', text: 'Löse das Szenario „Windows ist verschwunden“.', on: 'scen', test: e => e.id === 'bootorder' },
  { id: '9-cmos', stage: 9, title: 'CMOS-Batterie', text: 'Löse das Szenario „Uhrzeit und Einstellungen sind weg“.', on: 'scen', test: e => e.id === 'cmos' },
  // 10 Abschluss
  { id: '10-win', stage: 10, title: 'Windows 11 installieren', text: 'Installiere über „💿 Installation“ Windows 11 auf diesem PC (Auftrag Kassen-PC). Tipp: Vorher im BIOS Secure Boot und TPM prüfen.', on: 'os-done', test: e => e.os === 'win' },
  { id: '10-vm', stage: 10, title: 'Ubuntu Server in VirtualBox', text: 'Lege eine VM an und installiere Ubuntu Server (Auftrag Bestellserver). VirtualBox braucht VT-x im BIOS.', on: 'os-done', test: e => e.os === 'ubu' && e.target === 'vm' },
  { id: '10-check', stage: 10, title: 'Server prüfen', text: 'Prüfe den Server in der Konsole mit „ip a“, „lsblk“ und „systemctl status ssh“.', on: 'os-cmd', test: e => e.cmd === 'systemctl status ssh' },
  { id: '10-doc', stage: 10, title: 'Installation dokumentieren', text: 'Gib ein Installationsprotokoll mit mindestens 80 % der Punkte bei der Lehrkraft ab.', on: 'os-submit', test: e => e.max && e.score / e.max >= 0.8 },
  { id: '10-mystery', stage: 10, title: 'Überraschungsfehler', text: 'Löse das Szenario „Überraschungsfehler“.', on: 'scen', test: e => e.id === 'mystery' },
  { id: '10-mix', stage: 10, title: 'Gemischtes Quiz', text: 'Löse das gemischte Quiz mit mindestens 10 richtigen Antworten.', on: 'quiz', test: e => e.topic === 'mix' && e.correct >= 10 },
];

export const taskEvent = (type, d = {}) => document.dispatchEvent(new CustomEvent('mb3d-task', { detail: { type, ...d } }));

/** Lernpfad-Steuerung: hört auf Ereignisse, merkt sich Erledigtes (Server oder lokal) und zeichnet die Liste */
export function createTasks({ getState, api, isOnline, currentUser, toast, esc, go}) {
  let done = new Set();
  const LS = 'mb3d-tasks';
  const loadLocal = () => { try { done = new Set(JSON.parse(localStorage.getItem(LS) || '[]')); } catch { done = new Set(); } };
  const saveLocal = () => { try { localStorage.setItem(LS, JSON.stringify([...done])); } catch { } };

  async function load() {
    if (isOnline() && currentUser()) { try { done = new Set((await api('tasks/mine')).done); } catch { } }
    else loadLocal();
    render();
  }
  async function complete(t) {
    if (done.has(t.id)) return;
    done.add(t.id); render();
    toast(`📋 Auftrag erledigt: ${t.title}`, 'info');
    if (isOnline() && currentUser()) { try { await api('tasks/done', { taskId: t.id }); } catch { } } else saveLocal();
  }
  document.addEventListener('mb3d-task', e => {
    const ev = e.detail; let st = null;
    for (const t of TASKS) {
      if (t.on !== ev.type || done.has(t.id) || locked('stage', t.stage)) continue;
      if (t.after && !done.has(t.after)) continue;   // Reihenfolge einhalten
      st = st || getState();
      try { if (!t.test || t.test(ev, st)) complete(t); } catch { }
    }
  });
  document.addEventListener('mb3d-user', load);

  // Sprungziel für einen Auftrag (Knopf „→“ neben dem Auftrag)
  function goOf(t) {
    const src = t.test ? String(t.test) : '';
    const m = (re) => (src.match(re) || [])[1];
    switch (t.on) {
      case 'page': return ['page', m(/e\.page === '(\w+)'/) || 'board', '📖'];
      case 'select': return ['select', m(/e\.id === '(\w+)'/), '🔍'];
      case 'quiz': return ['quiz', m(/e\.topic === '(\w+)'/), '🧠'];
      case 'scen': return ['scen', m(/e\.id === '(\w+)'/), '🛠'];
      case 'route': return ['route', m(/e\.id === '(\w+)'/), '🔀'];
      case 'bench': return ['bench', /eff/.test(src) ? 'eff' : /diag/.test(src) ? 'diag' : 'meter', '🔌'];
      case 'boot': return ['boot', null, '⏻'];
      case 'flow': return ['flow', null, '🔀'];
      case 'bios-open': case 'bios-save': return ['bios', null, '⚙'];
      case 'case-air': return ['case', null, '🖥'];
      case 'os-done': case 'os-cmd': case 'os-submit': return ['os', null, '💿'];
      case 'konfig': return ['konfig', null, '🧩'];
      default: return null;
    }
  }
  function render() {
    const box = document.querySelector('#task-list'); if (!box) return;
    const n = TASKS.filter(t => done.has(t.id)).length;
    const head = document.querySelector('#task-progress');
    if (head) head.innerHTML = `<b>${n}</b> von ${TASKS.length} erledigt<div class="tk-bar"><i style="width:${Math.round(n / TASKS.length * 100)}%"></i></div>`;
    box.innerHTML = STAGES.map(s => {
      const list = TASKS.filter(t => t.stage === s.n); if (!list.length) return '';
      const lk = locked('stage', s.n), k = list.filter(t => done.has(t.id)).length;
      return `<details class="tk-stage ${lk ? 'locked' : ''}" ${lk ? `data-lock="${esc(lk.msg)}"` : ''} ${!lk && k < list.length ? 'open' : ''}>
        <summary><span class="tk-n">${s.n}</span><b>${esc(s.title)}</b><em>${k}/${list.length}</em></summary>
        <ul>${list.map(t => `<li class="${done.has(t.id) ? 'ok' : ''}"><span class="tk-c">${done.has(t.id) ? '✓' : '○'}</span><div><b>${esc(t.title)}</b><small>${esc(t.text)}</small></div>${!done.has(t.id) && !lk && go && goOf(t) ? `<button class="tk-go" data-task="${t.id}" title="Direkt dorthin">${goOf(t)[2]} →</button>` : ''}</li>`).join('')}</ul></details>`;
    }).join('');
    box.querySelectorAll('.tk-go').forEach(b => b.onclick = (e) => { e.preventDefault(); const t = TASKS.find(x => x.id === b.dataset.task); const g = goOf(t); if (g) go(g[0], g[1]); });
  }
  return { load, render, done: () => done };
}
