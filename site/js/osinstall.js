// LF2 05: Betriebssysteme installieren – Windows 11 (echter PC oder VM) und Ubuntu Server 24.04
// (VirtualBox oder echter PC), mit Auftrag, Partitionierung, Netzwerk, Konten, Treibern,
// Server-Konsole und automatisch erzeugtem Installationsprotokoll.
import { taskEvent } from './tasks.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const OS_ORDERS = [
  { id: 'win-kasse', os: 'win', target: 'pc', title: 'Kassen-PC für Marios Pizza (Windows 11)',
    text: 'Mario bekommt den neuen Theken-PC. Installiere Windows 11 Pro auf der 1-TB-SSD. Die zweite SSD enthält Marios Daten (Speisekarten, Fotos) – sie darf nicht gelöscht werden. PC-Name: MARIO-KASSE01. Lokales Konto „kasse“ (kein Microsoft-Konto). Alle optionalen Datenschutz-Einstellungen aus. Treiber und Updates installieren.',
    want: { edition: 'Pro', pcName: 'MARIO-KASSE01', account: 'local', user: 'kasse', keepData: true, privacyOff: true } },
  { id: 'ubu-srv', os: 'ubu', target: 'vm', title: 'Bestellserver für Marios Pizza (Ubuntu Server in VirtualBox)',
    text: 'Für die Online-Bestellungen soll ein Testserver in VirtualBox laufen. VM: 2 CPUs, 2048 MB RAM, 25 GB Festplatte, Netzwerkbrücke (damit er im Netz der Pizzeria erreichbar ist). Ubuntu Server 24.04 mit LVM. Hostname pizza-srv01, feste IP 192.168.10.20/24, Gateway und DNS 192.168.10.1, Benutzer „mario“, OpenSSH-Server installieren. Danach mit Befehlen prüfen und dokumentieren.',
    want: { vm: { cpus: 2, ram: 2048, disk: 25, net: 'bridged' }, host: 'pizza-srv01', ip: '192.168.10.20', prefix: 24, gw: '192.168.10.1', dns: '192.168.10.1', user: 'mario', ssh: true, lvm: true } },
  { id: 'free-win', os: 'win', target: 'pc', title: 'Freie Installation: Windows 11 auf diesem PC', text: 'Ohne Vorgaben – probiere die Installation aus.', want: {} },
  { id: 'free-ubu', os: 'ubu', target: 'pc', title: 'Freie Installation: Ubuntu Server auf diesem PC', text: 'Ohne Vorgaben – probiere die Installation aus.', want: {} },
  { id: 'free-ubuvm', os: 'ubu', target: 'vm', title: 'Freie Installation: Ubuntu Server in VirtualBox', text: 'Ohne Vorgaben – lege eine VM an und installiere.', want: {} },
];

const PRIVACY = ['Standort', 'Mein Gerät suchen', 'Optionale Diagnosedaten senden', 'Freihand- und Eingabeerkennung verbessern', 'Maßgeschneiderte Erfahrungen', 'Werbe-ID für Apps', 'Online-Spracherkennung'];
const DEVICES = [
  { id: 'lan', name: 'Ethernet-Controller', real: 'Realtek® GbE LAN (1 Gbit/s)', src: 'GIGABYTE-Support-Seite (per USB-Stick)' },
  { id: 'chip', name: 'PCI-Gerät / SM-Bus-Controller', real: 'Intel® B760 Chipsatz-Treiber (INF)', src: 'GIGABYTE Control Center (GCC) / Support-Seite' },
  { id: 'audio', name: 'High Definition Audio-Gerät', real: 'Realtek® High Definition Audio', src: 'GIGABYTE Control Center (GCC) / Support-Seite' },
  { id: 'me', name: 'PCI Simple Communications Controller', real: 'Intel® Management Engine', src: 'GIGABYTE Control Center (GCC) / Support-Seite' },
];
const validNetbios = (n) => /^[A-Za-z0-9-]{1,15}$/.test(n) && !/^\d+$/.test(n) && !/^-|-$/.test(n);
const validHost = (n) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(n);
const validUser = (n) => /^[a-z_][a-z0-9_-]{0,31}$/.test(n);
const ip2n = (ip) => { const p = String(ip).trim().split('.'); if (p.length !== 4 || p.some(x => !/^\d{1,3}$/.test(x) || +x > 255)) return null; return p.reduce((a, x) => a * 256 + +x, 0); };
const sameNet = (a, b, pre) => { const x = ip2n(a), y = ip2n(b); if (x == null || y == null) return false; const m = pre ? 2 ** 32 - 2 ** (32 - pre) : 0; return Math.floor(x / 2 ** (32 - pre)) === Math.floor(y / 2 ** (32 - pre)) || (m === 0); };

export function createOsInstall({ getEnv, onInstalled, toast, submit, onBios }) {
  let st = null;
  const ui = document.createElement('div'); ui.id = 'osui'; ui.hidden = true; document.body.appendChild(ui);

  function fresh(order) {
    const env = getEnv();
    const disks = env.target === 'vm' ? [] : env.disks;
    return {
      order, os: order.os, target: order.target, env, step: 0, log: [], t0: Date.now(),
      vm: { name: order.os === 'ubu' ? 'pizza-srv01' : 'Win11', type: order.os === 'ubu' ? 'Linux / Ubuntu (64-bit)' : 'Windows 11 (64-bit)', ram: 1024, cpus: 1, disk: 10, net: 'nat', efi: order.os === 'win', tpm: false, sb: false },
      w: { lang: 'Deutsch (Deutschland)', kbd: 'Deutsch', key: '', edition: '', type: '', disks: structuredClone(disks), target: null, deletedData: false, pcName: '', account: '', user: '', pw: '', pw2: '', privacy: PRIVACY.map(() => true), drivers: {}, updates: false },
      u: { lang: 'English', kbd: 'German', kind: 'server', ip: 'dhcp', addr: '', prefix: 24, gw: '', dns: '', disk: 0, lvm: true, fs: 'ext4', name: '', host: '', user: '', pw: '', pw2: '', ssh: false, snaps: [], cmds: [], hist: [], out: [] },
    };
  }

  // --------------------------------------------------- Ablauf
  const WIN = ['w-lang', 'w-key', 'w-req', 'w-type', 'w-disk', 'w-inst', 'w-name', 'w-acct', 'w-priv', 'w-desk', 'proto'];
  const UBU = ['u-lang', 'u-kbd', 'u-type', 'u-net', 'u-disk', 'u-prof', 'u-ssh', 'u-inst', 'u-con', 'proto'];
  const steps = () => [...(st.target === 'vm' ? ['vm'] : []), ...(st.os === 'win' ? WIN : UBU)];
  const cur = () => steps()[st.step];
  const L = (t) => st.log.push(t);
  function next() { st.step = Math.min(st.step + 1, steps().length - 1); render(); }
  function back() { if (st.step > 0) { st.step--; render(); } }
  function close() { ui.hidden = true; ui.innerHTML = ''; st = null; }

  function openOrder(id) { open(); ui.querySelector(`[data-o="${id}"]`)?.click(); }
  function open() {
    ui.hidden = false;
    const env = getEnv();
    ui.innerHTML = `<div class="os-pick"><div class="os-pick-box">
      <div class="modal-head"><h2>💿 Betriebssystem installieren</h2><button class="close-btn" id="os-x">✕</button></div>
      <p class="os-p">Wähle einen Auftrag. Bei „diesem PC“ gelten deine BIOS-Einstellungen und die eingebauten SSDs (${env.disks.map(d => esc(d.label)).join(', ') || 'keine SSD eingebaut!'}).</p>
      <div class="os-orders">${OS_ORDERS.map(o => `<button data-o="${o.id}"><span>${o.os === 'win' ? '🪟' : '🐧'} ${o.target === 'vm' ? '· VirtualBox' : '· dieser PC'}</span><b>${esc(o.title)}</b><small>${esc(o.text)}</small></button>`).join('')}</div></div></div>`;
    $('#os-x', ui).onclick = close;
    ui.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      const o = OS_ORDERS.find(x => x.id === b.dataset.o);
      if (o.target === 'pc' && !env.disks.length) return toast('In diesem PC steckt keine SSD – erst eine NVMe-SSD einbauen.', 'warn');
      if (o.target === 'vm' && !env.vtx && onBios) { if (confirm('VirtualBox meldet: „VT-x is disabled in the BIOS“.\n\nJetzt neu starten und im BIOS-Setup die Virtualisierung einschalten?\n(Settings → Miscellaneous → Intel Virtualization Technology)')) { close(); onBios(o.id); } return; }
      if (o.target === 'vm' && !env.vtx) return toast('VirtualBox: „VT-x is disabled in the BIOS“ – erst im BIOS (Settings → Miscellaneous → Intel Virtualization Technology) die Virtualisierung aktivieren.', 'warn');
      st = fresh({ ...o, target: o.target }); st.env.target = o.target; render();
    });
  }

  // --------------------------------------------------- Rahmen
  function frameWin(title, body, foot) {
    return `<div class="os-win"><div class="ow-dlg"><div class="ow-title"><span>🪟 ${esc(title)}</span><button class="ow-x" data-close>✕</button></div>
      <div class="ow-body">${body}</div><div class="ow-foot">${foot ?? `<button class="ow-btn" data-back ${st.step ? '' : 'disabled'}>Zurück</button><button class="ow-btn pri" data-next>Weiter</button>`}</div></div>${orderBox()}</div>`;
  }
  function frameUbu(title, body, foot) {
    return `<div class="os-ubu"><div class="ou-top">${esc(title)}<span>Ubuntu Server 24.04 LTS · Installer</span></div>
      <div class="ou-body">${body}</div><div class="ou-foot">${foot ?? `<button class="ou-btn" data-next>[ Done ]</button><button class="ou-btn" data-back ${st.step ? '' : 'disabled'}>[ Back ]</button>`}<button class="ou-btn" data-close>[ Abbrechen ]</button></div>${orderBox()}</div>`;
  }
  const orderBox = () => st.order.want && Object.keys(st.order.want).length ? `<details class="os-order" open><summary>📋 Auftrag</summary><p>${esc(st.order.text)}</p></details>` : '';
  const err = (t) => { const e = ui.querySelector('.os-err'); if (e) { e.textContent = t; e.hidden = !t; } else toast(t, 'warn'); return false; };

  // --------------------------------------------------- Schritte
  const S = {};
  S['vm'] = () => {
    const v = st.vm;
    return `<div class="os-vbox"><div class="ov-title">Oracle VirtualBox Manager – Neue virtuelle Maschine</div><div class="ov-body">
      <div class="ov-grid">
        <label>Name<input id="v-name" value="${esc(v.name)}"></label>
        <label>Typ / Version<input value="${esc(v.type)}" disabled></label>
        <label>Arbeitsspeicher (MB)<input id="v-ram" type="number" step="256" min="512" max="${st.env.ramGB * 1024}" value="${v.ram}"></label>
        <label>Prozessoren (CPUs)<input id="v-cpu" type="number" min="1" max="${st.env.threads}" value="${v.cpus}"></label>
        <label>Festplatte (VDI, dynamisch, GB)<input id="v-disk" type="number" min="5" max="500" value="${v.disk}"></label>
        <label>Netzwerk (Adapter 1)<select id="v-net"><option value="nat" ${v.net === 'nat' ? 'selected' : ''}>NAT</option><option value="bridged" ${v.net === 'bridged' ? 'selected' : ''}>Netzwerkbrücke</option><option value="intnet" ${v.net === 'intnet' ? 'selected' : ''}>Internes Netzwerk</option><option value="hostonly" ${v.net === 'hostonly' ? 'selected' : ''}>Host-only-Adapter</option></select></label>
        <label class="chk"><input type="checkbox" id="v-efi" ${v.efi ? 'checked' : ''}> EFI aktivieren</label>
        <label class="chk"><input type="checkbox" id="v-tpm" ${v.tpm ? 'checked' : ''}> TPM 2.0</label>
        <label class="chk"><input type="checkbox" id="v-sb" ${v.sb ? 'checked' : ''}> Secure Boot</label>
      </div>
      <p class="os-p">Wirt (dieser PC): ${st.env.cpuName}, ${st.env.threads} Threads, ${st.env.ramGB} GB RAM. Der Wirt braucht selbst noch genug Arbeitsspeicher.</p>
      <p class="os-err" hidden></p>
      <div class="ov-foot"><button class="ov-btn" data-close>Abbrechen</button><button class="ov-btn pri" data-next>Fertigstellen und starten ▶</button></div></div>${orderBox()}</div>`;
  };
  S['vm'].bind = () => ({ next: () => {
    const v = st.vm; v.name = $('#v-name').value.trim(); v.ram = +$('#v-ram').value; v.cpus = +$('#v-cpu').value; v.disk = +$('#v-disk').value; v.net = $('#v-net').value; v.efi = $('#v-efi').checked; v.tpm = $('#v-tpm').checked; v.sb = $('#v-sb').checked;
    if (v.ram > st.env.ramGB * 1024 - 4096) return err(`Zu viel RAM: Der Wirt hat nur ${st.env.ramGB} GB und braucht selbst mindestens 4 GB.`);
    if (v.cpus > st.env.threads - 1) return err('Mindestens ein Thread sollte für den Wirt frei bleiben.');
    if (st.os === 'win' && (v.ram < 4096 || v.disk < 64)) return err('Windows 11 braucht mindestens 4096 MB RAM und 64 GB Festplatte.');
    if (st.os === 'ubu' && v.ram < 1024) return err('Ubuntu Server braucht mindestens 1024 MB RAM (empfohlen 2048 MB).');
    st.w.disks = [{ id: 'vdi', label: `VBOX HARDDISK (${v.disk} GB)`, size: v.disk, parts: [] }]; st.env.disks = st.w.disks;
    L(`VM „${v.name}“ angelegt: ${v.cpus} CPU, ${v.ram} MB RAM, ${v.disk} GB VDI (dynamisch), Netzwerk: ${{ nat: 'NAT', bridged: 'Netzwerkbrücke', intnet: 'Internes Netzwerk', hostonly: 'Host-only' }[v.net]}${v.efi ? ', EFI' : ''}${v.tpm ? ', TPM 2.0' : ''}${v.sb ? ', Secure Boot' : ''}`);
    return true;
  } });

  // ---------- Windows
  S['w-lang'] = () => frameWin('Windows-Setup', `<div class="ow-logo">⊞ Windows 11</div>
    <label>Zu installierende Sprache<select id="w-l"><option>Deutsch (Deutschland)</option><option>English (United States)</option><option>Українська</option><option>Türkçe</option></select></label>
    <label>Uhrzeit- und Währungsformat<select><option>Deutsch (Deutschland)</option></select></label>
    <label>Tastatur oder Eingabemethode<select id="w-k"><option>Deutsch</option><option>US</option><option>Ukrainisch</option><option>Türkisch Q</option></select></label>`);
  S['w-lang'].bind = () => ({ next: () => { st.w.lang = $('#w-l').value; st.w.kbd = $('#w-k').value; L(`Sprache ${st.w.lang}, Tastatur ${st.w.kbd}`); return true; } });
  S['w-key'] = () => frameWin('Windows aktivieren', `<p>Wenn Sie Windows zum ersten Mal installieren, müssen Sie einen gültigen Product Key eingeben.</p>
    <input id="w-key" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX" value="${esc(st.w.key)}" style="width:100%">
    <label class="chk"><input type="checkbox" id="w-nokey" ${!st.w.key ? 'checked' : ''}> Ich habe keinen Product Key (später aktivieren)</label>
    <p style="margin-top:12px">Wählen Sie das zu installierende Betriebssystem:</p>
    <div class="ow-list">${['Home', 'Pro', 'Education', 'Pro for Workstations'].map(e => `<label><input type="radio" name="ed" value="${e}" ${st.w.edition === e ? 'checked' : ''}> Windows 11 ${e}</label>`).join('')}</div>
    <p class="os-err" hidden></p>`);
  S['w-key'].bind = () => ({ next: () => {
    const ed = ui.querySelector('input[name=ed]:checked')?.value; if (!ed) return err('Bitte eine Edition wählen.');
    st.w.edition = ed; st.w.key = $('#w-nokey').checked ? '' : $('#w-key').value.trim(); L(`Edition Windows 11 ${ed}${st.w.key ? ', Product Key eingegeben' : ', ohne Product Key (spätere Aktivierung)'}`); return true;
  } });
  S['w-req'] = () => {
    const e = st.env, vm = st.target === 'vm', v = st.vm;
    const req = vm ? [['TPM 2.0', v.tpm], ['Secure Boot', v.sb], ['UEFI', v.efi], ['Arbeitsspeicher ≥ 4 GB', v.ram >= 4096], ['Speicher ≥ 64 GB', v.disk >= 64], ['Prozessor (2 Kerne, 64 Bit)', v.cpus >= 2]]
      : [['TPM 2.0 (Intel PTT)', e.tpm], ['Secure Boot', e.secureBoot], ['UEFI-Start (CSM aus)', !e.csm], ['Arbeitsspeicher ≥ 4 GB', e.ramGB >= 4], ['Speicher ≥ 64 GB', e.disks.some(d => d.size >= 64)], ['Prozessor (Intel 13. Gen.)', true]];
    st.reqOk = req.every(r => r[1]);
    if (!st.reqOk) return frameWin('Windows 11-Setup', `<h3>Dieser PC kann Windows 11 nicht ausführen</h3><p>Dieser PC erfüllt nicht die Mindestsystemanforderungen für die Installation dieser Windows-Version.</p>
      <ul class="ow-req">${req.map(([n, ok]) => `<li class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✕'} ${n}</li>`).join('')}</ul>
      <p class="os-p">${vm ? 'Ändere die VM-Einstellungen (EFI, TPM 2.0, Secure Boot, RAM, Festplatte).' : 'Im BIOS-Setup (Entf beim Start): <b>Settings → Miscellaneous → Intel Platform Trust Technology (PTT)</b> auf Enabled, im Reiter <b>Boot</b> CSM Support auf Disabled und Secure Boot auf Enabled.'}</p>`,
      `${vm || !onBios ? '' : '<button class="ow-btn pri" data-bios>⚙ Neu starten ins BIOS-Setup</button>'}<button class="ow-btn" data-close>Setup beenden</button>`);
    return frameWin('Windows 11-Setup', `<h3>Systemanforderungen geprüft</h3><ul class="ow-req">${req.map(([n]) => `<li class="ok">✓ ${n}</li>`).join('')}</ul>`);
  };
  S['w-req'].bind = () => ({ next: () => { L('Systemanforderungen erfüllt (TPM 2.0, Secure Boot, UEFI)'); return true; } });
  S['w-type'] = () => frameWin('Windows-Setup', `<h3>Wählen Sie eine Installationsart aus</h3>
    <div class="ow-list big"><label><input type="radio" name="ty" value="upgrade" ${st.w.type === 'upgrade' ? 'checked' : ''}> <b>Upgrade:</b> Windows installieren, Dateien, Einstellungen und Anwendungen behalten</label>
    <label><input type="radio" name="ty" value="custom" ${st.w.type === 'custom' ? 'checked' : ''}> <b>Benutzerdefiniert:</b> nur Windows installieren (für fortgeschrittene Benutzer) – Neuinstallation</label></div><p class="os-err" hidden></p>`);
  S['w-type'].bind = () => ({ next: () => {
    const t = ui.querySelector('input[name=ty]:checked')?.value; if (!t) return err('Bitte eine Installationsart wählen.');
    if (t === 'upgrade') return err('Ein Upgrade ist nur aus einem laufenden Windows heraus möglich. Vom USB-Stick gestartet: „Benutzerdefiniert“ wählen.');
    st.w.type = t; L('Installationsart: Benutzerdefiniert (Neuinstallation)'); return true;
  } });
  // Partitionierung
  const gb = (n) => n >= 1 ? `${n.toLocaleString('de-DE', { maximumFractionDigits: 1 })} GB` : `${Math.round(n * 1024)} MB`;
  function diskRows() {
    const rows = [];
    st.w.disks.forEach((d, di) => {
      const used = d.parts.reduce((a, p) => a + p.size, 0), free = +(d.size - used).toFixed(1);
      d.parts.forEach((p, pi) => rows.push({ key: `${di}:${pi}`, di, pi, name: `Laufwerk ${di} Partition ${pi + 1}${p.label ? ': ' + p.label : ''}`, size: p.size, type: p.type, p }));
      if (free > 0.05) rows.push({ key: `${di}:free`, di, name: `Nicht zugewiesener Speicher auf Laufwerk ${di}`, size: free, type: 'Nicht zugewiesen', free: true });
    });
    return rows;
  }
  S['w-disk'] = () => {
    const rows = diskRows(), sel = st.w.sel;
    return frameWin('Windows-Setup', `<h3>Wo möchten Sie Windows installieren?</h3>
      <div class="ow-disks"><table><thead><tr><th>Name</th><th>Gesamtgröße</th><th>Freier Speicher</th><th>Typ</th></tr></thead><tbody>
      ${rows.map(r => `<tr data-r="${r.key}" class="${sel === r.key ? 'sel' : ''}"><td>${r.free ? '◻' : '▣'} ${esc(r.name)}</td><td>${gb(r.size)}</td><td>${r.free ? gb(r.size) : r.p.type === 'Primär' && r.p.label ? gb(r.size * 0.6) : gb(r.size)}</td><td>${esc(r.type)}</td></tr>`).join('')}</tbody></table></div>
      <div class="ow-tools"><button data-act="del">✕ Löschen</button><button data-act="fmt">⟲ Formatieren</button><button data-act="new">✱ Neu</button><button data-act="info">ℹ Laufwerke</button></div>
      <p class="os-p">${st.w.disks.map((d, i) => `Laufwerk ${i}: ${esc(d.label)}`).join(' · ')}</p><p class="os-err" hidden></p>`);
  };
  S['w-disk'].bind = () => {
    ui.querySelectorAll('[data-r]').forEach(tr => tr.onclick = () => { st.w.sel = tr.dataset.r; render(); });
    ui.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const r = diskRows().find(x => x.key === st.w.sel); const a = b.dataset.act;
      if (a === 'info') return toast(st.w.disks.map((d, i) => `Laufwerk ${i} = ${d.label}`).join(' · '), 'info');
      if (!r) return err('Erst eine Zeile auswählen.');
      const d = st.w.disks[r.di];
      if (a === 'del') { if (r.free) return; if (r.p.data) { st.w.deletedData = true; L(`⚠ Partition „${r.p.label}“ mit Kundendaten gelöscht!`); } else L(`Laufwerk ${r.di} Partition ${r.pi + 1} (${r.p.label || r.p.type}) gelöscht`); d.parts.splice(r.pi, 1); st.w.sel = null; render(); }
      else if (a === 'fmt') { if (r.free) return; if (r.p.data) { st.w.deletedData = true; L(`⚠ Partition „${r.p.label}“ mit Kundendaten formatiert!`); } r.p.data = false; r.p.label = ''; L(`Laufwerk ${r.di} Partition ${r.pi + 1} formatiert`); render(); }
      else if (a === 'new') { if (!r.free) return err('„Neu“ geht nur auf nicht zugewiesenem Speicher.'); autoParts(d, r.size); L(`Laufwerk ${r.di}: neue Partitionen angelegt (EFI, MSR, Primär, Wiederherstellung)`); toast('Windows legt zusätzliche Partitionen für Systemdateien an (EFI, MSR, Wiederherstellung).', 'info'); render(); }
    });
    return { next: () => {
      const r = diskRows().find(x => x.key === st.w.sel);
      if (!r) return err('Bitte eine Partition oder den nicht zugewiesenen Speicher auswählen.');
      const d = st.w.disks[r.di];
      if (r.free) { autoParts(d, r.size); const i = d.parts.findIndex(p => p.type === 'Primär' && p.win); st.w.target = { di: r.di, pi: i }; }
      else if (r.p.type !== 'Primär') return err('Windows kann auf dieser Partition nicht installiert werden (System-/Wiederherstellungspartition).');
      else if (r.p.data) return err('Auf dieser Partition liegen Daten – Windows würde sie in einen Ordner „Windows.old“ verschieben. Nimm den nicht zugewiesenen Speicher oder eine leere Partition.');
      else { r.p.win = true; st.w.target = { di: r.di, pi: r.pi }; }
      st.w.targetDisk = d; L(`Windows wird auf ${d.label} installiert (GPT, NTFS)`); return true;
    } };
  };
  function autoParts(d, size) {
    d.parts.push({ type: 'System', label: 'EFI', size: 0.1 }, { type: 'MSR (reserviert)', label: '', size: 0.016 }, { type: 'Primär', label: 'Windows', size: +(size - 0.84).toFixed(1), win: true }, { type: 'Wiederherstellung', label: '', size: 0.7 });
  }
  S['w-inst'] = () => frameWin('Windows 11 wird installiert', `<div class="ow-prog"><div><span>Windows-Dateien werden kopiert</span><b id="p0">0 %</b></div><div><span>Dateien werden für die Installation vorbereitet</span><b id="p1"></b></div><div><span>Features werden installiert</span><b id="p2"></b></div><div><span>Updates werden installiert</span><b id="p3"></b></div><div><span>Fertigstellen</span><b id="p4"></b></div><div class="ow-bar"><i id="pb"></i></div></div><p class="os-p">Der Computer wird während der Installation mehrmals neu gestartet.</p>`, `<button class="ow-btn pri" data-next disabled id="w-go">Weiter</button>`);
  S['w-inst'].bind = () => { progress(['#p0', '#p1', '#p2', '#p3', '#p4'], '#pb', () => { $('#w-go').disabled = false; L('Installation abgeschlossen, Neustart'); }); return {}; };
  S['w-name'] = () => frameWin('Windows einrichten (OOBE)', `<h3>Möchten Sie Ihrem Gerät einen Namen geben?</h3><p>Höchstens 15 Zeichen, Buchstaben, Ziffern und Bindestrich, nicht nur Ziffern, keine Leerzeichen.</p>
    <input id="w-pc" value="${esc(st.w.pcName)}" placeholder="z. B. FIRMA-PC01"><p class="os-err" hidden></p>`);
  S['w-name'].bind = () => ({ next: () => { const n = $('#w-pc').value.trim(); if (!validNetbios(n)) return err('Ungültiger Name: max. 15 Zeichen, nur A–Z, 0–9 und Bindestrich, nicht nur Ziffern.'); st.w.pcName = n.toUpperCase(); L(`PC-Name: ${st.w.pcName}`); return true; } });
  S['w-acct'] = () => frameWin('Windows einrichten (OOBE)', `<h3>Wie möchten Sie dieses Gerät einrichten?</h3>
    <div class="ow-list big"><label><input type="radio" name="ac" value="ms" ${st.w.account === 'ms' ? 'checked' : ''}> Mit einem <b>Microsoft-Konto</b> anmelden (Online)</label>
    <label><input type="radio" name="ac" value="local" ${st.w.account === 'local' ? 'checked' : ''}> <b>Lokales Konto</b> (Offline-Konto, nur auf diesem PC)</label>
    <label><input type="radio" name="ac" value="domain" ${st.w.account === 'domain' ? 'checked' : ''}> Für Arbeit/Schule: <b>Domäne</b> beitreten (nur Pro/Education)</label></div>
    <div class="ow-acc"><label>Benutzername<input id="w-u" value="${esc(st.w.user)}"></label><label>Kennwort<input id="w-p" type="password" value="${esc(st.w.pw)}"></label><label>Kennwort bestätigen<input id="w-p2" type="password" value="${esc(st.w.pw2)}"></label></div>
    <p class="os-p">Für ein lokales Konto fragt Windows zusätzlich drei Sicherheitsfragen ab.</p><p class="os-err" hidden></p>`);
  S['w-acct'].bind = () => ({ next: () => {
    const a = ui.querySelector('input[name=ac]:checked')?.value; if (!a) return err('Bitte eine Kontoart wählen.');
    if (a === 'domain' && st.w.edition === 'Home') return err('Windows 11 Home kann keiner Domäne beitreten – dafür braucht man Pro oder Education.');
    const u = $('#w-u').value.trim(), p = $('#w-p').value, p2 = $('#w-p2').value;
    if (!/^[^\\/"[\]:|<>+=;,?*@ ]{1,20}$/.test(u)) return err('Ungültiger Benutzername (max. 20 Zeichen, keine Sonderzeichen wie \\ / : * ? " < > |).');
    if (p.length < 8) return err('Das Kennwort sollte mindestens 8 Zeichen haben.');
    if (p !== p2) return err('Die Kennwörter stimmen nicht überein.');
    Object.assign(st.w, { account: a, user: u, pw: p, pw2: p2 }); L(`Konto: ${{ ms: 'Microsoft-Konto', local: 'lokales Konto', domain: 'Domänenkonto' }[a]} „${u}“`); return true;
  } });
  S['w-priv'] = () => frameWin('Datenschutzeinstellungen für Ihr Gerät', `<p>Wählen Sie die Datenschutzeinstellungen für Ihr Gerät.</p><div class="ow-priv">${PRIVACY.map((n, i) => `<label class="tg"><input type="checkbox" data-pv="${i}" ${st.w.privacy[i] ? 'checked' : ''}><span></span>${n}</label>`).join('')}</div>`);
  S['w-priv'].bind = () => ({ next: () => { ui.querySelectorAll('[data-pv]').forEach(c => st.w.privacy[+c.dataset.pv] = c.checked); const on = st.w.privacy.filter(Boolean).length; L(`Datenschutz: ${on} von ${PRIVACY.length} optionalen Einstellungen an`); return true; } });
  S['w-desk'] = () => {
    const allDrv = DEVICES.every(d => st.w.drivers[d.id]);
    return `<div class="os-desk"><div class="od-win"><div class="ow-title"><span>🖥 Geräte-Manager – ${esc(st.w.pcName)}</span></div><div class="od-body">
      <ul class="od-tree">${DEVICES.map(d => `<li class="${st.w.drivers[d.id] ? 'ok' : 'warn'}">${st.w.drivers[d.id] ? '✓' : '⚠'} ${esc(st.w.drivers[d.id] ? d.real : d.name)} ${st.w.drivers[d.id] ? '' : `<button data-drv="${d.id}">Treiber installieren</button>`}</li>`).join('')}
        <li class="ok">✓ Intel UHD 730 / Grafikkarte (Microsoft Basic Display → über Windows Update)</li><li class="ok">✓ NVMe-Controller (Standardtreiber)</li></ul>
      <div class="od-up"><b>Windows Update</b> ${st.w.updates ? '✓ Ihr Gerät ist auf dem neuesten Stand.' : `<button data-upd>Nach Updates suchen</button>`}</div>
      <p class="os-p">Treiberquelle: laut Handbuch (S. 34) über GIGABYTE Control Center (GCC) – das braucht aber Internet. Den LAN-Treiber deshalb zuerst von der GIGABYTE-Support-Seite per USB-Stick installieren.</p><p class="os-err" hidden></p>
      <div class="ow-foot"><button class="ow-btn pri" data-next>Fertig → Installationsprotokoll</button></div></div></div>${orderBox()}</div>`;
  };
  S['w-desk'].bind = () => {
    ui.querySelectorAll('[data-drv]').forEach(b => b.onclick = () => { const d = DEVICES.find(x => x.id === b.dataset.drv); st.w.drivers[d.id] = true; L(`Treiber installiert: ${d.real} (Quelle: ${d.src})`); render(); });
    const u = ui.querySelector('[data-upd]'); if (u) u.onclick = () => { if (!st.w.drivers.lan) return err('Keine Internetverbindung – zuerst den Netzwerktreiber (Ethernet-Controller) installieren.'); st.w.updates = true; L('Windows Update ausgeführt: kumulatives Update, Defender-Signaturen, Grafiktreiber'); render(); };
    return { next: () => { if (!DEVICES.every(d => st.w.drivers[d.id])) toast('Hinweis: Es fehlen noch Treiber (gelbe Warnsymbole).', 'warn'); finishInstall(); return true; } };
  };

  // ---------- Ubuntu
  const sel = (id, opts, v) => `<div class="ou-sel" id="${id}">${opts.map(o => `<button data-v="${esc(o)}" class="${o === v ? 'on' : ''}">${o === v ? '(X)' : '( )'} ${esc(o)}</button>`).join('')}</div>`;
  const bindSel = (id, cb) => ui.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => { cb(b.dataset.v); render(); });
  const nic = () => st.target === 'vm' ? 'enp0s3' : 'enp3s0';
  const dhcpAddr = () => st.target === 'vm' && st.vm.net === 'nat' ? '10.0.2.15/24' : st.target === 'vm' && (st.vm.net === 'intnet' || st.vm.net === 'hostonly') ? (st.vm.net === 'hostonly' ? '192.168.56.101/24' : '– (kein DHCP)') : '192.168.10.57/24';
  S['u-lang'] = () => frameUbu('Willkommen! / Welcome!', `<p>Please choose your preferred language.</p>${sel('ul', ['English', 'Deutsch', 'Українська', 'Türkçe'], st.u.lang)}`);
  S['u-lang'].bind = () => { bindSel('ul', v => st.u.lang = v); return { next: () => { L(`Ubuntu: Sprache ${st.u.lang}`); return true; } }; };
  S['u-kbd'] = () => frameUbu('Keyboard configuration', `<p>Please select your keyboard layout below.</p><label>Layout: ${sel('uk', ['English (US)', 'German', 'Ukrainian', 'Turkish'], st.u.kbd)}</label><label>Variant: <span class="ou-v">${st.u.kbd === 'German' ? 'German' : 'default'}</span></label>`);
  S['u-kbd'].bind = () => { bindSel('uk', v => st.u.kbd = v); return { next: () => { L(`Tastatur ${st.u.kbd}`); return true; } }; };
  S['u-type'] = () => frameUbu('Choose type of installation', `${sel('ut', ['Ubuntu Server', 'Ubuntu Server (minimized)'], st.u.kind === 'min' ? 'Ubuntu Server (minimized)' : 'Ubuntu Server')}<p class="os-p">„minimized“ enthält weniger Pakete – für Server ohne Benutzer an der Konsole.</p><label class="chk"><input type="checkbox" checked disabled> Search for third-party drivers</label>`);
  S['u-type'].bind = () => { bindSel('ut', v => st.u.kind = v.includes('minim') ? 'min' : 'server'); return { next: () => { L(`Installationsart: ${st.u.kind === 'min' ? 'Ubuntu Server (minimized)' : 'Ubuntu Server'}`); return true; } }; };
  S['u-net'] = () => frameUbu('Network configuration', `<p>Configure at least one interface this server can use to talk to other machines.</p>
    <table class="ou-t"><tr><th>NAME</th><th>TYPE</th><th>NOTES</th></tr><tr><td>[ ${nic()} ▸ ]</td><td>eth</td><td>${st.target === 'vm' ? 'Intel 82540EM (VirtualBox)' : 'Realtek GbE (1 Gbit/s)'}</td></tr>
    <tr><td colspan="3">${st.u.ip === 'dhcp' ? `DHCPv4  ${dhcpAddr()}` : `static  ${esc(st.u.addr)}/${st.u.prefix}`}</td></tr></table>
    ${sel('un', ['Automatic (DHCP)', 'Manual'], st.u.ip === 'dhcp' ? 'Automatic (DHCP)' : 'Manual')}
    ${st.u.ip === 'static' ? `<div class="ou-form"><label>Subnet<input id="u-sub" placeholder="192.168.10.0/24" value="${esc(st.u.sub || '')}"></label><label>Address<input id="u-addr" placeholder="192.168.10.20" value="${esc(st.u.addr)}"></label>
      <label>Gateway<input id="u-gw" placeholder="192.168.10.1" value="${esc(st.u.gw)}"></label><label>Name servers<input id="u-dns" placeholder="IP addresses, comma separated" value="${esc(st.u.dns)}"></label><label>Search domains<input id="u-sd" value="${esc(st.u.sd || '')}"></label></div>` : ''}
    <p class="os-err" hidden></p>`);
  S['u-net'].bind = () => {
    bindSel('un', v => { saveNet(); st.u.ip = v === 'Manual' ? 'static' : 'dhcp'; });
    return { next: () => {
      if (st.u.ip === 'dhcp') { L(`Netzwerk ${nic()}: DHCP (${dhcpAddr()})`); return true; }
      saveNet();
      const m = String(st.u.sub).match(/^([\d.]+)\/(\d{1,2})$/); if (!m || ip2n(m[1]) == null || +m[2] > 30) return err('Subnet im Format 192.168.10.0/24 angeben.');
      st.u.prefix = +m[2];
      if (ip2n(st.u.addr) == null) return err('Ungültige IP-Adresse.');
      if (!sameNet(st.u.addr, m[1], st.u.prefix)) return err('Die Adresse liegt nicht im angegebenen Subnetz.');
      if (st.u.gw && (ip2n(st.u.gw) == null || !sameNet(st.u.gw, st.u.addr, st.u.prefix))) return err('Das Gateway muss im selben Subnetz liegen.');
      if (st.u.gw && st.u.gw === st.u.addr) return err('Gateway und Server dürfen nicht dieselbe Adresse haben.');
      L(`Netzwerk ${nic()}: statisch ${st.u.addr}/${st.u.prefix}, Gateway ${st.u.gw || '–'}, DNS ${st.u.dns || '–'}`); return true;
    } };
  };
  function saveNet() { if (!$('#u-addr')) return; st.u.sub = $('#u-sub').value.trim(); st.u.addr = $('#u-addr').value.trim(); st.u.gw = $('#u-gw').value.trim(); st.u.dns = $('#u-dns').value.trim(); st.u.sd = $('#u-sd').value.trim(); }
  S['u-disk'] = () => {
    const d = st.env.disks[st.u.disk] || st.env.disks[0];
    const efi = 1, boot = st.u.lvm ? 2 : 0, rest = +(d.size - efi - boot).toFixed(1), root = st.u.lvm ? Math.min(100, +(rest / 2).toFixed(1)) : rest;
    return frameUbu('Guided storage configuration', `<p>Configure a guided storage layout, or create a custom one:</p>
      <label class="chk">(X) Use an entire disk</label>
      <div class="ou-sel">${st.env.disks.map((x, i) => `<button data-disk="${i}" class="${i === st.u.disk ? 'on' : ''}">${i === st.u.disk ? '(X)' : '( )'} ${esc(x.label)}${x.parts?.some(p => p.data) ? ' ⚠ enthält Daten' : ''}</button>`).join('')}</div>
      <label class="chk"><input type="checkbox" id="u-lvm" ${st.u.lvm ? 'checked' : ''}> Set up this disk as an LVM group</label>
      <label>Dateisystem für „/“: ${sel('ufs', ['ext4', 'xfs', 'btrfs'], st.u.fs)}</label>
      <table class="ou-t"><tr><th>MOUNT POINT</th><th>SIZE</th><th>TYPE</th><th>DEVICE TYPE</th></tr>
        <tr><td>/</td><td>${root} G</td><td>${st.u.fs}</td><td>${st.u.lvm ? 'new LVM logical volume' : 'new partition'}</td></tr>
        ${st.u.lvm ? `<tr><td>/boot</td><td>2.0 G</td><td>ext4</td><td>new partition</td></tr>` : ''}
        <tr><td>/boot/efi</td><td>1.0 G</td><td>fat32</td><td>new partition</td></tr></table>
      ${st.u.lvm ? `<p class="os-p">LVM: Volume Group „ubuntu-vg“ (${rest} G), davon ${root} G für „/“ – der Rest bleibt frei und kann später vergrößert werden.</p>` : ''}
      <p class="os-err" hidden></p>`);
  };
  S['u-disk'].bind = () => {
    ui.querySelectorAll('[data-disk]').forEach(b => b.onclick = () => { st.u.disk = +b.dataset.disk; render(); });
    $('#u-lvm').onchange = (e) => { st.u.lvm = e.target.checked; render(); };
    bindSel('ufs', v => st.u.fs = v);
    return { next: () => {
      const d = st.env.disks[st.u.disk];
      if (!confirm(`Confirm destructive action\n\nSelecting Continue will begin the installation process and result in the loss of data on the disks selected to be formatted:\n\n${d.label}\n\nWeiter?`)) return false;
      if (d.parts?.some(p => p.data)) { st.w.deletedData = true; L(`⚠ ${d.label} mit Kundendaten überschrieben!`); }
      st.u.targetDisk = d; L(`Speicher: ganze Festplatte ${d.label}, ${st.u.lvm ? 'LVM (ubuntu-vg)' : 'ohne LVM'}, Dateisystem ${st.u.fs}`); return true;
    } };
  };
  S['u-prof'] = () => frameUbu('Profile configuration', `<p>Enter the username and password you will use to log in to the system.</p>
    <div class="ou-form"><label>Your name<input id="u-n" value="${esc(st.u.name)}"></label><label>Your server's name<input id="u-h" value="${esc(st.u.host)}"><small>The name it uses when it talks to other computers.</small></label>
    <label>Pick a username<input id="u-u" value="${esc(st.u.user)}"></label><label>Choose a password<input id="u-p" type="password" value="${esc(st.u.pw)}"></label><label>Confirm your password<input id="u-p2" type="password" value="${esc(st.u.pw2)}"></label></div><p class="os-err" hidden></p>`);
  S['u-prof'].bind = () => ({ next: () => {
    const n = $('#u-n').value.trim(), h = $('#u-h').value.trim(), u = $('#u-u').value.trim(), p = $('#u-p').value, p2 = $('#u-p2').value;
    if (!n) return err('Name fehlt.');
    if (!validHost(h)) return err('Server name: nur Kleinbuchstaben, Ziffern und Bindestrich (kein Bindestrich am Anfang/Ende).');
    if (!validUser(u)) return err('Username: beginnt mit einem Kleinbuchstaben, nur a–z, 0–9, „-“ und „_“.');
    if (p.length < 8) return err('Passwort: mindestens 8 Zeichen.');
    if (p !== p2) return err('Passwords do not match.');
    Object.assign(st.u, { name: n, host: h, user: u, pw: p, pw2: p2 }); L(`Profil: Hostname ${h}, Benutzer ${u}`); return true;
  } });
  S['u-ssh'] = () => frameUbu('SSH configuration', `<p>You can choose to install the OpenSSH server package to enable secure remote access to your server.</p>
    <label class="chk"><input type="checkbox" id="u-ssh" ${st.u.ssh ? 'checked' : ''}> Install OpenSSH server</label><label class="chk"><input type="checkbox" disabled> Import SSH key</label>
    <p style="margin-top:14px">Featured server snaps:</p><div class="ou-snaps">${['docker', 'nextcloud', 'microk8s', 'powershell', 'etcd', 'prometheus'].map(sn => `<label class="chk"><input type="checkbox" data-snap="${sn}" ${st.u.snaps.includes(sn) ? 'checked' : ''}> ${sn}</label>`).join('')}</div>`);
  S['u-ssh'].bind = () => ({ next: () => { st.u.ssh = $('#u-ssh').checked; st.u.snaps = [...ui.querySelectorAll('[data-snap]:checked')].map(c => c.dataset.snap); L(`OpenSSH-Server ${st.u.ssh ? 'installiert' : 'nicht installiert'}${st.u.snaps.length ? ', Snaps: ' + st.u.snaps.join(', ') : ''}`); return true; } });
  S['u-inst'] = () => frameUbu('Installing system', `<pre class="ou-log" id="u-log"></pre>`, `<button class="ou-btn" data-next disabled id="u-go">[ Reboot Now ]</button>`);
  S['u-inst'].bind = () => {
    const lines = ['configuring apt', 'curtin command install', '  preparing for installation', '  configuring storage', `    running 'curtin block-meta simple'`, `    formatting ${st.u.fs} on /`, `  ${st.u.lvm ? 'creating volume group ubuntu-vg' : 'partitioning disk'}`, '  installing system', '    curtin command extract', '  configuring installed system', '    configuring netplan', `    setting hostname ${st.u.host}`, st.u.ssh ? '    installing openssh-server' : '', '  finalizing installation', 'downloading and installing security updates', 'copying logs to installation target', 'Installation complete!'].filter(Boolean);
    let i = 0; const log = $('#u-log');
    const tick = () => { if (!st || cur() !== 'u-inst') return; log.textContent += lines[i] + '\n'; log.scrollTop = 1e6; i++; if (i < lines.length) setTimeout(tick, 280); else { $('#u-go').disabled = false; L('Installation abgeschlossen, Neustart'); } };
    tick(); return {};
  };
  // Konsole
  const ipShown = () => st.u.ip === 'static' ? `${st.u.addr}/${st.u.prefix}` : dhcpAddr();
  const gwShown = () => st.u.ip === 'static' ? st.u.gw : (st.target === 'vm' && st.vm.net === 'nat' ? '10.0.2.2' : '192.168.10.1');
  function online() {
    if (st.target === 'vm' && (st.vm.net === 'intnet' || st.vm.net === 'hostonly')) return false;
    if (st.u.ip === 'static') return !!st.u.gw && sameNet(st.u.gw, st.u.addr, st.u.prefix) && (st.order.id !== 'ubu-srv' || st.vm.net === 'bridged' || st.target !== 'vm');
    return true;
  }
  const dnsOk = () => online() && (st.u.ip === 'dhcp' || !!st.u.dns);
  function shell(cmd) {
    const c = cmd.trim().replace(/\s+/g, ' '); const u = st.u; u.cmds.push(c); taskEvent('os-cmd', { cmd: c });
    const disk = u.targetDisk, dz = disk?.size || 25, dev = st.target === 'vm' ? 'sda' : 'nvme0n1', p = (n) => st.target === 'vm' ? `sda${n}` : `nvme0n1p${n}`;
    const root = u.lvm ? Math.min(100, +((dz - 3) / 2).toFixed(1)) : +(dz - 1).toFixed(1);
    const out = {
      'help': 'Befehle: ip a, ip r, hostname, hostnamectl, whoami, lsblk, df -h, free -h, nproc, cat /etc/os-release, cat /etc/netplan/50-cloud-init.yaml, systemctl status ssh, ping -c 2 8.8.8.8, ping -c 2 ubuntu.com, sudo apt update, sudo apt upgrade -y, sudo vgs, sudo lvs, clear',
      'whoami': u.user, 'hostname': u.host, 'nproc': String(st.target === 'vm' ? st.vm.cpus : st.env.threads),
      'hostnamectl': ` Static hostname: ${u.host}\n       Icon name: computer-${st.target === 'vm' ? 'vm' : 'desktop'}\n  Virtualization: ${st.target === 'vm' ? 'oracle' : '-'}\nOperating System: Ubuntu 24.04.1 LTS\n          Kernel: Linux 6.8.0-45-generic\n    Architecture: x86-64`,
      'ip a': `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536\n    inet 127.0.0.1/8 scope host lo\n2: ${nic()}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500\n    link/ether 08:00:27:3a:5c:91 brd ff:ff:ff:ff:ff:ff\n    ${ipShown().includes('/') ? `inet ${ipShown()} ${u.ip === 'dhcp' ? 'metric 100 brd … scope global dynamic' : 'brd … scope global'} ${nic()}` : '(keine IPv4-Adresse)'}`,
      'ip r': gwShown() && ipShown().includes('/') ? `default via ${gwShown()} dev ${nic()} proto ${u.ip === 'dhcp' ? 'dhcp' : 'static'}\n${ipShown().replace(/\.\d+\//, '.0/')} dev ${nic()} proto kernel scope link` : '(keine Route)',
      'lsblk': `NAME${' '.repeat(Math.max(1, 22 - 4))}SIZE TYPE MOUNTPOINTS\n${dev}${' '.repeat(Math.max(1, 22 - dev.length))}${dz}G disk\n├─${p(1)}${' '.repeat(Math.max(1, 20 - p(1).length))}1G part /boot/efi\n${u.lvm ? `├─${p(2)}${' '.repeat(Math.max(1, 20 - p(2).length))}2G part /boot\n└─${p(3)}${' '.repeat(Math.max(1, 20 - p(3).length))}${(dz - 3).toFixed(1)}G part\n  └─ubuntu--vg-ubuntu--lv ${root}G lvm  /` : `└─${p(2)}${' '.repeat(Math.max(1, 20 - p(2).length))}${(dz - 1).toFixed(1)}G part /`}`,
      'df -h': `Filesystem                          Size  Used Avail Use% Mounted on\n${u.lvm ? '/dev/mapper/ubuntu--vg-ubuntu--lv' : '/dev/' + p(2)}  ${root}G  ${(root * 0.12).toFixed(1)}G  ${(root * 0.83).toFixed(1)}G  13% /\n${u.lvm ? `/dev/${p(2)}                          2.0G  98M  1.7G   6% /boot\n` : ''}/dev/${p(1)}                          1.1G  6.1M  1.1G   1% /boot/efi`,
      'free -h': `               total        used        free\nMem:           ${st.target === 'vm' ? (st.vm.ram / 1024).toFixed(1) : st.env.ramGB}Gi       310Mi       ${st.target === 'vm' ? (st.vm.ram / 1024 - 0.4).toFixed(1) : st.env.ramGB - 0.4}Gi\nSwap:          ${st.target === 'vm' ? '2.0' : '4.0'}Gi          0B`,
      'cat /etc/os-release': 'PRETTY_NAME="Ubuntu 24.04.1 LTS"\nNAME="Ubuntu"\nVERSION_ID="24.04"\nVERSION="24.04.1 LTS (Noble Numbat)"\nID=ubuntu',
      'cat /etc/netplan/50-cloud-init.yaml': u.ip === 'dhcp' ? `network:\n  version: 2\n  ethernets:\n    ${nic()}:\n      dhcp4: true` : `network:\n  version: 2\n  ethernets:\n    ${nic()}:\n      addresses:\n      - "${u.addr}/${u.prefix}"\n      nameservers:\n        addresses:\n        - ${u.dns || '(leer)'}\n      routes:\n      - to: "default"\n        via: "${u.gw}"`,
      'systemctl status ssh': u.ssh ? `● ssh.service - OpenBSD Secure Shell server\n     Loaded: loaded (/usr/lib/systemd/system/ssh.service; enabled)\n     Active: active (running)\n   Main PID: 912 (sshd)` : 'Unit ssh.service could not be found.',
      'sudo vgs': u.lvm ? `  VG        #PV #LV #SN Attr   VSize   VFree\n  ubuntu-vg   1   1   0 wz--n- ${(dz - 3).toFixed(1)}g ${(dz - 3 - root).toFixed(1)}g` : '  No volume groups found',
      'sudo lvs': u.lvm ? `  LV        VG        Attr       LSize\n  ubuntu-lv ubuntu-vg -wi-ao---- ${root}g` : '  No volume groups found',
    }[c];
    if (out !== undefined) return out;
    if (c === 'clear') { u.out = []; return null; }
    if (/^ping -c \d+ 8\.8\.8\.8$/.test(c)) return online() ? 'PING 8.8.8.8 56(84) bytes of data.\n64 bytes from 8.8.8.8: icmp_seq=1 ttl=117 time=14.2 ms\n64 bytes from 8.8.8.8: icmp_seq=2 ttl=117 time=13.9 ms\n--- 2 packets transmitted, 2 received, 0% packet loss' : `ping: connect: Network is unreachable${st.target === 'vm' && st.order.id === 'ubu-srv' && st.vm.net !== 'bridged' ? '   (Hinweis: Mit NAT/internem Netz ist 192.168.10.0/24 nicht erreichbar – Netzwerkbrücke nötig.)' : ''}`;
    if (/^ping -c \d+ ubuntu\.com$/.test(c)) return dnsOk() ? 'PING ubuntu.com (185.125.190.20) 56(84) bytes of data.\n64 bytes from 185.125.190.20: icmp_seq=1 ttl=52 time=24.8 ms\n--- 2 packets transmitted, 2 received, 0% packet loss' : online() ? 'ping: ubuntu.com: Temporary failure in name resolution   (kein DNS-Server eingetragen)' : 'ping: ubuntu.com: Temporary failure in name resolution';
    if (c === 'sudo apt update') { u.updated = dnsOk(); return dnsOk() ? 'Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nGet:2 http://security.ubuntu.com/ubuntu noble-security InRelease [126 kB]\nReading package lists... Done\n23 packages can be upgraded. Run \'apt list --upgradable\' to see them.' : 'Ign:1 http://archive.ubuntu.com/ubuntu noble InRelease\nErr:1 http://archive.ubuntu.com/ubuntu noble InRelease\n  Temporary failure resolving \'archive.ubuntu.com\'\nW: Some index files failed to download.'; }
    if (c === 'sudo apt upgrade -y') return u.updated ? 'Reading package lists... Done\nThe following packages will be upgraded: (23)\n…\nSetting up linux-image-6.8.0-48-generic ...\nDone.' : 'Erst „sudo apt update“ (mit funktionierender Verbindung) ausführen.';
    if (c === 'exit' || c === 'logout') return 'Zum Beenden „Fertig → Installationsprotokoll“ anklicken.';
    return `${c.split(' ')[0]}: command not found   (help zeigt die verfügbaren Befehle)`;
  }
  S['u-con'] = () => {
    const u = st.u;
    return `<div class="os-con"><div class="oc-term" id="oc-t"><pre>Ubuntu 24.04.1 LTS ${esc(u.host)} tty1\n\n${esc(u.host)} login: ${esc(u.user)}\nPassword:\nWelcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-45-generic x86_64)\n\n  System information:  IPv4 address for ${nic()}: ${esc(ipShown())}\n\n${u.out.map(esc).join('\n')}</pre>
      <div class="oc-in"><span>${esc(u.user)}@${esc(u.host)}:~$&nbsp;</span><input id="oc-cmd" autocomplete="off" spellcheck="false" placeholder="help eingeben …"></div></div>
      <div class="oc-side"><b>Prüfen und dokumentieren</b><p>Ermittle mit Befehlen: IP-Adresse, Gateway, Hostname, Partitionen/LVM, Speicherplatz, SSH-Dienst und Internetverbindung.</p>
      <div class="oc-quick">${['ip a', 'ip r', 'hostnamectl', 'lsblk', 'df -h', 'systemctl status ssh', 'ping -c 2 8.8.8.8', 'sudo apt update'].map(c => `<button data-q="${c}">${c}</button>`).join('')}</div>
      <button class="ou-btn" data-next>[ Fertig → Installationsprotokoll ]</button></div>${orderBox()}</div>`;
  };
  S['u-con'].bind = () => {
    const inp = $('#oc-cmd'); inp.focus();
    const run = (c) => { if (!c.trim()) return; const r = shell(c); if (r !== null) st.u.out.push(`${st.u.user}@${st.u.host}:~$ ${c}`, r); st.u.hist.push(c); render(); };
    inp.onkeydown = (e) => { if (e.key === 'Enter') run(inp.value); if (e.key === 'ArrowUp') { inp.value = st.u.hist[st.u.hist.length - 1] || ''; e.preventDefault(); } };
    ui.querySelectorAll('[data-q]').forEach(b => b.onclick = () => run(b.dataset.q));
    const t = $('#oc-t'); t.scrollTop = 1e6;
    return { next: () => { finishInstall(); return true; } };
  };

  // --------------------------------------------------- Abschluss, Bewertung, Protokoll
  function finishInstall() {
    if (st.done) return; st.done = true;
    const disk = st.os === 'win' ? st.w.targetDisk : st.u.targetDisk;
    if (st.target === 'pc' && disk?.id) onInstalled?.({ os: st.os, diskId: disk.id, name: st.os === 'win' ? 'Windows Boot Manager' : 'ubuntu', label: disk.label });
    taskEvent('os-done', { os: st.os, target: st.target, order: st.order.id });
  }
  function checks() {
    const w = st.order.want || {}, out = [];
    const add = (label, ok, info = '') => out.push({ label, ok: !!ok, info });
    if (st.target === 'vm' && w.vm) {
      add(`VM: ${w.vm.cpus} CPUs, ${w.vm.ram} MB RAM, ${w.vm.disk} GB`, st.vm.cpus === w.vm.cpus && st.vm.ram === w.vm.ram && st.vm.disk === w.vm.disk, `gewählt: ${st.vm.cpus} CPU, ${st.vm.ram} MB, ${st.vm.disk} GB`);
      add('VM-Netzwerk: Netzwerkbrücke', st.vm.net === w.vm.net, `gewählt: ${st.vm.net}`);
    }
    if (st.os === 'win') {
      add('Kundendaten auf der zweiten SSD erhalten', !st.w.deletedData && (!w.keepData || st.w.targetDisk?.id !== 'nvme2'));
      if (w.edition) add(`Edition Windows 11 ${w.edition}`, st.w.edition === w.edition, `gewählt: ${st.w.edition}`);
      if (w.pcName) add(`PC-Name ${w.pcName}`, st.w.pcName === w.pcName, `gewählt: ${st.w.pcName}`);
      if (w.account) add('Lokales Konto (kein Microsoft-Konto)', st.w.account === w.account, `gewählt: ${st.w.account}`);
      if (w.user) add(`Benutzer „${w.user}“`, st.w.user.toLowerCase() === w.user, `gewählt: ${st.w.user}`);
      if (w.privacyOff) add('Optionale Datenschutz-Einstellungen aus', st.w.privacy.every(v => !v), `${st.w.privacy.filter(Boolean).length} noch an`);
      add('Alle Treiber installiert (Geräte-Manager ohne Warnungen)', DEVICES.every(d => st.w.drivers[d.id]));
      add('Windows Update ausgeführt', st.w.updates);
    } else {
      if (w.host) add(`Hostname ${w.host}`, st.u.host === w.host, `gewählt: ${st.u.host}`);
      if (w.ip) add(`Feste IP ${w.ip}/${w.prefix}`, st.u.ip === 'static' && st.u.addr === w.ip && st.u.prefix === w.prefix, st.u.ip === 'static' ? `gewählt: ${st.u.addr}/${st.u.prefix}` : 'DHCP gewählt');
      if (w.gw) add(`Gateway ${w.gw}`, st.u.gw === w.gw, `gewählt: ${st.u.gw || '–'}`);
      if (w.dns) add(`DNS ${w.dns}`, st.u.dns.split(/[ ,]+/).includes(w.dns), `gewählt: ${st.u.dns || '–'}`);
      if (w.user) add(`Benutzer „${w.user}“`, st.u.user === w.user, `gewählt: ${st.u.user}`);
      if (w.ssh) add('OpenSSH-Server installiert', st.u.ssh);
      if (w.lvm) add('LVM eingerichtet', st.u.lvm);
      add('Kundendaten nicht überschrieben', !st.w.deletedData);
      const need = ['ip a', 'systemctl status ssh', 'lsblk'];
      add('Installation mit Befehlen geprüft (ip a, lsblk, systemctl status ssh)', need.every(n => st.u.cmds.includes(n)), `ausgeführt: ${[...new Set(st.u.cmds)].slice(0, 8).join(', ') || '–'}`);
      add('Server erreicht das Internet (ping/apt update)', st.u.cmds.some(c => c.startsWith('ping') || c.startsWith('sudo apt update')) && dnsOk());
    }
    return out;
  }
  function protoData() {
    const c = checks(), score = c.filter(x => x.ok).length;
    return { os: st.os, target: st.target, order: st.order.id, title: st.order.title, minutes: Math.round((Date.now() - st.t0) / 60000), log: st.log, checks: c, score, max: c.length,
      summary: st.os === 'win' ? { Edition: `Windows 11 ${st.w.edition}`, 'PC-Name': st.w.pcName, Konto: `${st.w.user} (${{ ms: 'Microsoft-Konto', local: 'lokal', domain: 'Domäne' }[st.w.account] || '–'})`, Ziel: st.w.targetDisk?.label || '–', Sprache: st.w.lang, Tastatur: st.w.kbd }
        : { Hostname: st.u.host, IPv4: st.u.ip === 'static' ? `${st.u.addr}/${st.u.prefix}` : 'DHCP', Gateway: st.u.ip === 'static' ? st.u.gw : 'DHCP', DNS: st.u.ip === 'static' ? st.u.dns : 'DHCP', Benutzer: st.u.user, Speicher: `${st.u.targetDisk?.label || '–'}, ${st.u.lvm ? 'LVM' : 'ohne LVM'}, ${st.u.fs}`, SSH: st.u.ssh ? 'ja' : 'nein', ...(st.target === 'vm' ? { VM: `${st.vm.cpus} CPU, ${st.vm.ram} MB, ${st.vm.disk} GB, ${st.vm.net}` } : {}) } };
  }
  S['proto'] = () => {
    const d = protoData();
    return `<div class="os-proto"><div class="op-box"><div class="modal-head"><h2>📄 Installationsprotokoll</h2><button class="close-btn" data-close>✕</button></div>
      ${protoHTML(d)}
      <label class="op-note">Eigene Bemerkungen (Probleme, Lösungen):<textarea id="op-note" rows="3" maxlength="2000"></textarea></label>
      <div class="op-btns"><button class="act-btn" id="op-print">🖨 Drucken / PDF</button><button class="act-btn" id="op-send">📤 An die Lehrkraft abgeben</button><button class="act-btn more" data-close>Schließen</button></div><p class="os-err" hidden></p></div></div>`;
  };
  S['proto'].bind = () => {
    $('#op-print').onclick = () => { const w = window.open('', '_blank'); if (!w) return; w.document.write(`<html><head><title>Installationsprotokoll</title><style>body{font-family:Calibri,sans-serif;font-size:14pt;margin:2cm}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 8px;text-align:left}.no{color:#b91c1c}.ok{color:#15803d}</style></head><body>${protoHTML(protoData())}<p><b>Bemerkungen:</b> ${esc($('#op-note').value)}</p></body></html>`); w.document.close(); w.print(); };
    $('#op-send').onclick = async () => {
      const d = protoData(); d.note = $('#op-note').value;
      try { const r = await submit(d); toast(r?.offline ? 'Ohne Anmeldung nicht gespeichert – bitte drucken.' : `Abgegeben: ${d.score} von ${d.max} Punkten.`, 'info'); taskEvent('os-submit', { os: d.os, score: d.score, max: d.max }); }
      catch (e) { err(e.message); }
    };
    return {};
  };

  // --------------------------------------------------- Render
  function render() {
    if (!st) return open();
    const k = cur(); ui.innerHTML = S[k]();
    const h = S[k].bind ? S[k].bind() : {};
    ui.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { if (k !== 'proto' && !st.done && !confirm('Installation abbrechen?')) return; close(); });
    ui.querySelectorAll('[data-bios]').forEach(b => b.onclick = () => { const id = st.order.id; close(); onBios?.(id); });
    ui.querySelectorAll('[data-back]').forEach(b => b.onclick = back);
    ui.querySelectorAll('[data-next]').forEach(b => b.onclick = () => { if (h?.next && h.next() === false) return; if (h?.next && h.next !== undefined) { /* ok */ } next(); });
  }
  function progress(ids, bar, done) {
    let i = 0, p = 0;
    const tick = () => { if (!st || !$(bar)) return; p += 9 + Math.random() * 14; if (p >= 100) { $(ids[i]).textContent = '✓'; i++; p = 0; } else $(ids[i]).textContent = Math.round(p) + ' %'; $(bar).style.width = Math.round((i * 100 + p) / ids.length) + '%'; if (i < ids.length) setTimeout(tick, 160); else done(); };
    tick();
  }
  return { open, openOrder, close, get open_() { return !ui.hidden; } };
}

export function protoHTML(d) {
  return `<p><b>${esc(d.title)}</b> · ${d.os === 'win' ? 'Windows 11' : 'Ubuntu Server 24.04 LTS'} · ${d.target === 'vm' ? 'VirtualBox-VM' : 'PC GIGABYTE B760 DS3H GEN5'}${d.minutes != null ? ` · ${d.minutes} min` : ''}</p>
    <table class="op-t"><tbody>${Object.entries(d.summary || {}).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
    <h3 style="margin:12px 0 6px">Prüfung ${d.checks?.length ? `(${d.score} / ${d.max})` : ''}</h3>
    <ul class="op-checks">${(d.checks || []).map(c => `<li class="${c.ok ? 'ok' : 'no'}">${c.ok ? '✓' : '✕'} ${esc(c.label)}${c.info && !c.ok ? ` <small>(${esc(c.info)})</small>` : ''}</li>`).join('')}</ul>
    <h3 style="margin:12px 0 6px">Ablauf</h3><ol class="op-log">${(d.log || []).map(l => `<li>${esc(l)}</li>`).join('')}</ol>${d.note ? `<p><b>Bemerkungen:</b> ${esc(d.note)}</p>` : ''}`;
}
