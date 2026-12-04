// Board-Auswahl: B760 DS3H GEN5 (Standard) oder B550 GAMING X V2 (Vergleichsboard)
export const BOARDS = {
  b760: { id: 'b760', name: 'GIGABYTE B760 DS3H GEN5', short: 'B760', platform: 'Intel · LGA1700 · DDR5', manual: 'handbuch/handbuch.pdf' },
  b550: { id: 'b550', name: 'GIGABYTE B550 GAMING X V2', short: 'B550', platform: 'AMD · AM4 · DDR4', manual: 'handbuch/GIGABYTE_B550_GAMING_X_V2.pdf' },
};
function pick() {
  try {
    const q = new URLSearchParams(location.search).get('board');
    if (q && BOARDS[q]) { localStorage.setItem('mb3d-board', q); return q; }
    const s = localStorage.getItem('mb3d-board');
    if (s && BOARDS[s]) return s;
  } catch (e) { }
  return 'b760';
}
export const BOARD_ID = pick();
export const IS_B550 = BOARD_ID === 'b550';
export const BD = BOARDS[BOARD_ID];
export function switchBoard(id) {
  try { localStorage.setItem('mb3d-board', id); } catch (e) { }
  const u = new URL(location.href); u.searchParams.set('board', id); u.hash = ''; location.href = u.toString();
}
// Funktionen, die es nur für das B760 gibt
export const B760_ONLY = 'Diese Funktion gibt es nur für das B760 DS3H GEN5. Wechsle mit dem Knopf „🔁 Board“ in der Leiste zurück zum B760.';
