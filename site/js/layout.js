// Koordinatensystem: Layout-Pixel aus dem GIGABYTE-Handbuch (Layoutplan) -> Welt (cm)
// Board: 24,4 cm breit (X) x 30,5 cm hoch (Z). Oberseite der Platine bei y = 0.
import * as THREE from 'three';

export const BOARD = { w: 24.4, h: 30.5, t: 0.16 };
const PX0 = 22, PX1 = 778, PY0 = 18, PY1 = 920;
export const SX = BOARD.w / (PX1 - PX0);
export const SZ = BOARD.h / (PY1 - PY0);

/** Layout-Pixel -> Welt-X/Z (cm) */
export function L(px, py) {
  return { x: (px - PX0) * SX - BOARD.w / 2, z: (py - PY0) * SZ - BOARD.h / 2 };
}
/** Pixel-Rechteck -> Mittelpunkt + Größe in cm */
export function R(x0, y0, x1, y1) {
  const a = L(x0, y0), b = L(x1, y1);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: Math.abs(b.x - a.x), d: Math.abs(b.z - a.z) };
}
/** Layout-Pixel -> Canvas-Pixel der PCB-Textur */
export const TEX = { w: 2048, h: 2560 };
export function C(px, py) {
  return [(px - PX0) / (PX1 - PX0) * TEX.w, (py - PY0) / (PY1 - PY0) * TEX.h];
}
export const CS = TEX.w / (PX1 - PX0); // Canvas-Pixel pro Layout-Pixel

// ---------- Materialien ----------
export const M = {
  heatsink: new THREE.MeshStandardMaterial({ color: 0x1b1d21, metalness: 0.75, roughness: 0.42 }),
  heatsinkGrey: new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: 0.8, roughness: 0.38 }),
  alu: new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 1, roughness: 0.28 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xb4b8be, metalness: 1, roughness: 0.22 }),
  steelDark: new THREE.MeshStandardMaterial({ color: 0x7d8288, metalness: 1, roughness: 0.35 }),
  plastic: new THREE.MeshStandardMaterial({ color: 0x141518, metalness: 0, roughness: 0.62 }),
  plasticGrey: new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0, roughness: 0.6 }),
  plasticLight: new THREE.MeshStandardMaterial({ color: 0x8e9298, metalness: 0, roughness: 0.55 }),
  plasticWhite: new THREE.MeshStandardMaterial({ color: 0xe8e8e4, metalness: 0, roughness: 0.5 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd8a64a, metalness: 1, roughness: 0.28 }),
  chip: new THREE.MeshStandardMaterial({ color: 0x18191b, metalness: 0.1, roughness: 0.48 }),
  choke: new THREE.MeshStandardMaterial({ color: 0x55585d, metalness: 0.35, roughness: 0.55 }),
  capTop: new THREE.MeshStandardMaterial({ color: 0xbfc3c8, metalness: 1, roughness: 0.3 }),
  capBody: new THREE.MeshStandardMaterial({ color: 0x3b3550, metalness: 0.4, roughness: 0.4 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.32 }),
  smd: new THREE.MeshStandardMaterial({ color: 0x1e1d1c, metalness: 0.2, roughness: 0.6 }),
  smdCap: new THREE.MeshStandardMaterial({ color: 0x5a4a38, metalness: 0.1, roughness: 0.7 }),
  greenPcb: new THREE.MeshStandardMaterial({ color: 0x1d5a3a, metalness: 0.1, roughness: 0.5 }),
  blackPcb: new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.1, roughness: 0.5 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.9 }),
};

export function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(r, h, mat, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
/** Box auf der Platine (Unterkante bei y=base) */
export function onBoard(mesh, x, z, h, base = 0) {
  mesh.position.set(x, base + h / 2, z);
  return mesh;
}
/** Box mit Textur nur auf der Oberseite */
export function texTopBox(w, h, d, sideMat, topTex, extra = {}) {
  const top = new THREE.MeshStandardMaterial({ map: topTex, roughness: extra.roughness ?? 0.5, metalness: extra.metalness ?? 0.1 });
  const mats = [sideMat, sideMat, top, sideMat, sideMat, sideMat];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
/** Box mit Textur auf einer bestimmten Seite (0:+x 1:-x 2:+y 3:-y 4:+z 5:-z) */
export function texFaceBox(w, h, d, sideMat, tex, face, extra = {}) {
  const f = new THREE.MeshStandardMaterial({ map: tex, roughness: extra.roughness ?? 0.45, metalness: extra.metalness ?? 0.3 });
  const mats = [sideMat, sideMat, sideMat, sideMat, sideMat, sideMat];
  mats[face] = f;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Deterministischer Zufall (gleiches Board bei jedem Laden)
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Montagelöcher des Mainboards (Layout-Pixel) – gemeinsam für Board und Gehäuse
export const HOLE_PX = [[110, 43], [291, 413], [757, 500], [60, 484], [64, 806], [612, 520]];
