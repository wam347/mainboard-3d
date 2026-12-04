// Freischalten nach Unterrichtsstand: Die Lehrkraft stellt pro Klasse eine Stufe ein.
// Alles bis zu dieser Stufe ist frei, der Rest ist sichtbar, aber mit Schloss versehen.
export const ALL = 99;
export const STAGES = [
  { n: 1, title: 'Zentraleinheit & Mainboard', ref: '2.4.1 / 2.4.2' },
  { n: 2, title: 'Prozessoren', ref: '2.4.3' },
  { n: 3, title: 'Arbeitsspeicher', ref: '2.4.4' },
  { n: 4, title: 'Schnittstellen & Anschlüsse', ref: '2.4.5' },
  { n: 5, title: 'Netzteile', ref: '2.4.6' },
  { n: 6, title: 'Festplatten & SSDs', ref: '2.4.7' },
  { n: 7, title: 'IT-Systeme anbieten (Konfigurator, Gehäuse)', ref: '2.4.14' },
  { n: 8, title: 'Betriebs- und Dateisysteme', ref: 'LF2 03' },
  { n: 9, title: 'Bootprozess, BIOS und UEFI', ref: 'LF2 04' },
  { n: 10, title: 'Betriebssysteme installieren', ref: 'LF2 05' },
];
// Bauteile (Typ) → Stufe
const PART = { cpu: 2, cooler: 2, ram: 3, gpu: 4, atx24: 5, eps8: 5, nvme: 6, m2hs: 6, bat: 9 };
// Lexikon-Seiten und Quiz-Themen (gleiche IDs) → Stufe
const TOPIC = { board: 1, chipset: 1, clock: 1, cpu: 2, cooling: 2, ram: 3, pcie: 4, io: 4, power: 5, storage: 6, firmware: 9, cmos: 9, diag: 9, case: 7, bench: 5, os: 10, compare: 1, mix: 10 };
// Szenarien → Stufe
const SCEN = {
  heat: 2, ram: 3, channel: 3, pins: 3, nogfx: 4, gpuslot: 4, fpanel: 4,
  eps: 5, psu: 5, short: 5, boot: 6, build: 6, case: 7, airflow: 7, gpupower: 7, win11: 8, vm: 8,
  cmos: 9, bios: 9, fan: 9, bootorder: 9, clrcmos: 9, xmp: 9, noise: 9, legacy: 9, mystery: 10,
};
// Funktionen → Stufe
const FEAT = { flow: 4, routes: 4, psu: 5, konfig: 7, case: 7, bios: 9, os: 10 };

let stage = ALL, bypass = false;
export const setStage = (s) => { stage = s == null ? ALL : +s; };
export const getStage = () => stage;
export const setBypass = (v) => { bypass = !!v; };   // z. B. während eines Wettkampfs / einer Prüfung

function need(kind, id) {
  if (kind === 'stage') return +id;
  const m = { part: PART, topic: TOPIC, scen: SCEN, feat: FEAT }[kind];
  return m?.[id] ?? 1;
}
/** null = frei, sonst { stage, title, msg } */
export function locked(kind, id) {
  if (bypass || stage >= ALL) return null;
  const n = need(kind, id);
  if (n <= stage) return null;
  const s = STAGES.find(x => x.n === n);
  return { stage: n, title: s?.title || '', msg: `🔒 Kommt später im Unterricht: „${s?.title}“ – deine Lehrkraft schaltet es frei.` };
}
export const stageLabel = (n) => +n >= ALL || n == null ? 'alles frei' : `${n} · ${STAGES.find(s => s.n === +n)?.title || ''}`;
