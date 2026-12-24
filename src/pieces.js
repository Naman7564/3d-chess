import * as THREE from 'three';
import { makeWoodTexture } from './textures.js';

const ivoryTex = makeWoodTexture({
  base: '#f0e2c8', light: '#fff7e8', dark: '#b89465', seed: 11, lines: 26,
});
const ebonyTex = makeWoodTexture({
  base: '#3a2316', light: '#6a4227', dark: '#140b06', seed: 23, lines: 40,
});

ivoryTex.repeat.set(2, 2);
ebonyTex.repeat.set(2, 2);

const materials = {
  w: new THREE.MeshPhysicalMaterial({
    map: ivoryTex,
    color: 0xfff6e6,
    roughness: 0.32,
    metalness: 0,
    clearcoat: 0.45,
    clearcoatRoughness: 0.32,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffe9c4),
  }),
  b: new THREE.MeshPhysicalMaterial({
    map: ebonyTex,
    color: 0xb98a5e,
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
  }),
};

function lathe(points, segments = 44) {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  const smooth = curve.getPoints(72);
  const geo = new THREE.LatheGeometry(smooth, segments);
  geo.computeVertexNormals();
  return geo;
}

// Profiles are [radius, height] pairs from base centre up to top centre.
const pawnPts = [
  [0, 0], [0.27, 0], [0.30, 0.025], [0.30, 0.065], [0.275, 0.1], [0.22, 0.125],
  [0.14, 0.16], [0.105, 0.26], [0.1, 0.34], [0.135, 0.385], [0.165, 0.4], [0.125, 0.425],
  [0.105, 0.45], [0.135, 0.49], [0.16, 0.545], [0.15, 0.61], [0.1, 0.665], [0, 0.69],
];

const rookPts = [
  [0, 0], [0.285, 0], [0.315, 0.025], [0.315, 0.07], [0.28, 0.105], [0.235, 0.13],
  [0.205, 0.17], [0.2, 0.26], [0.19, 0.4], [0.185, 0.52], [0.195, 0.57],
  [0.24, 0.6], [0.255, 0.635], [0.25, 0.69], [0.24, 0.72], [0.17, 0.74], [0.12, 0.745], [0, 0.745],
];

const bishopPts = [
  [0, 0], [0.285, 0], [0.315, 0.025], [0.315, 0.07], [0.28, 0.105], [0.225, 0.135],
  [0.15, 0.17], [0.1, 0.28], [0.09, 0.42], [0.115, 0.5], [0.155, 0.525], [0.165, 0.545],
  [0.125, 0.57], [0.115, 0.6], [0.155, 0.66], [0.195, 0.74], [0.19, 0.81],
  [0.145, 0.87], [0.075, 0.905], [0.055, 0.925], [0.085, 0.945], [0.075, 0.975], [0, 0.99],
];

const queenPts = [
  [0, 0], [0.295, 0], [0.325, 0.025], [0.325, 0.075], [0.29, 0.11], [0.23, 0.14],
  [0.16, 0.18], [0.105, 0.3], [0.095, 0.44], [0.12, 0.53], [0.165, 0.555], [0.17, 0.58],
  [0.125, 0.6], [0.115, 0.64], [0.155, 0.7], [0.215, 0.77], [0.245, 0.82],
  [0.235, 0.87], [0.18, 0.9], [0.105, 0.92], [0.085, 0.95], [0.105, 0.975], [0.085, 1.0], [0, 1.01],
];

const kingPts = [
  [0, 0], [0.3, 0], [0.33, 0.025], [0.33, 0.075], [0.295, 0.11], [0.235, 0.14],
  [0.165, 0.18], [0.11, 0.3], [0.1, 0.46], [0.125, 0.55], [0.17, 0.575], [0.175, 0.6],
  [0.13, 0.62], [0.12, 0.66], [0.16, 0.73], [0.225, 0.81], [0.25, 0.87],
  [0.235, 0.93], [0.17, 0.97], [0.09, 0.985], [0.06, 1.0], [0, 1.005],
];

function metalBand(radius, y, thickness = 0.035) {
  const geo = new THREE.TorusGeometry(radius, thickness, 12, 44);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, y, 0);
  return geo;
}

function addMesh(group, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

const KNIGHT_SHAPE = [
  [-0.24, 0.1], [0.22, 0.1], [0.235, 0.18], [0.2, 0.26], [0.19, 0.36], [0.235, 0.5],
  [0.255, 0.62], [0.3, 0.68], [0.36, 0.71], [0.385, 0.79], [0.33, 0.86], [0.24, 0.9],
  [0.17, 0.985], [0.125, 0.905], [0.075, 0.99], [0.0, 0.86], [-0.09, 0.81],
  [-0.135, 0.66], [-0.155, 0.48], [-0.2, 0.28], [-0.27, 0.18],
];

function knightGeometry() {
  const shape = new THREE.Shape();
  const v = KNIGHT_SHAPE.map(([x, y]) => new THREE.Vector2(x, y));
  shape.moveTo(v[0].x, v[0].y);
  shape.splineThru([...v.slice(1), v[0]]);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.translate(0, 0, -0.08);
  geo.computeVertexNormals();
  return geo;
}

const knightGeo = knightGeometry();
const knightBasePts = [
  [0, 0], [0.295, 0], [0.325, 0.025], [0.325, 0.07], [0.295, 0.1], [0.26, 0.115], [0, 0.115],
];
const knightBaseGeo = lathe(knightBasePts, 40);

const profileCache = new Map();
function profileGeometry(type) {
  if (profileCache.has(type)) return profileCache.get(type);
  let geo;
  switch (type) {
    case 'p': geo = lathe(pawnPts); break;
    case 'r': geo = lathe(rookPts); break;
    case 'b': geo = lathe(bishopPts); break;
    case 'q': geo = lathe(queenPts); break;
    case 'k': geo = lathe(kingPts); break;
  }
  profileCache.set(type, geo);
  return geo;
}

function buildPieceGeometry(type, mat) {
  const group = new THREE.Group();
  if (type === 'n') {
    addMesh(group, knightBaseGeo, mat);
    const head = addMesh(group, knightGeo, mat, -0.02, 0.03, 0);
    head.scale.setScalar(0.98);
    return group;
  }
  addMesh(group, profileGeometry(type), mat);

  if (type === 'r') {
    // Battlements around the rook's parapet.
    const merlon = new THREE.BoxGeometry(0.1, 0.075, 0.07);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const m = addMesh(group, merlon, mat, Math.cos(a) * 0.19, 0.765, Math.sin(a) * 0.19);
      m.rotation.y = -a + Math.PI / 2;
    }
  }
  if (type === 'b') {
    // Mitre slit: a small dark wedge across the bishop's head.
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b120c, roughness: 0.6 });
    const slit = addMesh(group, new THREE.BoxGeometry(0.026, 0.13, 0.14), mat === materials.w ? dark : dark, 0.065, 0.8, 0);
    slit.rotation.z = -0.62;
    slit.castShadow = false;
  }
  if (type === 'q') {
    // Coronet pearls.
    const pearl = new THREE.SphereGeometry(0.038, 14, 12);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addMesh(group, pearl, mat, Math.cos(a) * 0.215, 0.9, Math.sin(a) * 0.215);
    }
    const crown = new THREE.TorusGeometry(0.2, 0.028, 12, 40);
    crown.rotateX(Math.PI / 2);
    crown.translate(0, 0.85, 0);
    addMesh(group, crown, mat);
  }
  if (type === 'k') {
    // Cross finial and crown band.
    const v = new THREE.BoxGeometry(0.065, 0.24, 0.065);
    addMesh(group, v, mat, 0, 1.12, 0);
    const h = new THREE.BoxGeometry(0.17, 0.065, 0.065);
    addMesh(group, h, mat, 0, 1.15, 0);
    const band = new THREE.TorusGeometry(0.215, 0.028, 12, 40);
    band.rotateX(Math.PI / 2);
    band.translate(0, 0.915, 0);
    addMesh(group, band, mat);
  }
  return group;
}

const geoCache = new Map();
export function createPiece(type, color) {
  let prototype = geoCache.get(type + color);
  if (!prototype) {
    prototype = buildPieceGeometry(type, materials[color]);
    geoCache.set(type + color, prototype);
  }
  const piece = prototype.clone(true);
  // Per-piece material copies so capture fades and pulses never leak to other pieces.
  piece.traverse((o) => {
    if (o.isMesh) o.material = o.material.clone();
  });
  piece.userData.isPiece = true;
  return piece;
}

export const PIECE_HEIGHTS = { p: 0.7, n: 1.02, b: 1.0, r: 0.78, q: 1.03, k: 1.2 };
