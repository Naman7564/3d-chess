import * as THREE from 'three';
import { makeWoodTexture, makeFeltTexture, makeCoordTexture } from './textures.js';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

export function squareToWorld(square) {
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1], 10) - 1;
  return new THREE.Vector3(file - 3.5, 0.08, 3.5 - rank);
}

export function worldToSquare(point) {
  const file = Math.floor(point.x + 4);
  const rank = Math.floor(4 - point.z);
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return FILES[file] + RANKS[rank];
}

const lightWood = makeWoodTexture({
  base: '#e6cb9c', light: '#f6e2bd', dark: '#a97d4e', seed: 5, lines: 46,
});
const darkWood = makeWoodTexture({
  base: '#6d4226', light: '#8f5b35', dark: '#3a2112', seed: 9, lines: 52,
});
const frameTex = makeWoodTexture({
  base: '#4a2c18', light: '#6e4526', dark: '#28160b', seed: 31, lines: 60, size: 512,
});
frameTex.repeat.set(3, 3);

const frameMat = new THREE.MeshStandardMaterial({
  map: frameTex, roughness: 0.45, metalness: 0.02, color: 0xd8b088,
});

const SQUARE_SIZE = 1;
const TOP_Y = 0.08;
const BOARD_HALF = 4;

export class Board {
  constructor() {
    this.group = new THREE.Group();
    this.interactive = [];
    this.highlights = new THREE.Group();
    this.group.add(this.highlights);
    this.dots = [];
    this._build();
  }

  _build() {
    const lightMat = new THREE.MeshStandardMaterial({ map: lightWood, roughness: 0.38, metalness: 0.0 });
    const darkMat = new THREE.MeshStandardMaterial({ map: darkWood, roughness: 0.36, metalness: 0.0 });

    const plateGeo = new THREE.BoxGeometry(SQUARE_SIZE, 0.14, SQUARE_SIZE);
    const topGeo = new THREE.PlaneGeometry(SQUARE_SIZE, SQUARE_SIZE);
    topGeo.rotateX(-Math.PI / 2);

    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const isLight = (f + r) % 2 === 1;
        const mat = isLight ? lightMat : darkMat;
        const x = f - 3.5;
        const z = 3.5 - r;
        const sq = FILES[f] + RANKS[r];

        const plate = new THREE.Mesh(plateGeo, darkMat);
        plate.position.set(x, 0.01, z);
        plate.castShadow = false;
        plate.receiveShadow = true;
        this.group.add(plate);

        const top = new THREE.Mesh(topGeo, mat);
        top.position.set(x, TOP_Y + 0.001, z);
        top.receiveShadow = true;
        top.userData.square = sq;
        this.group.add(top);
        this.interactive.push(top);
      }
    }

    // Outer wooden frame
    const frameWidth = 0.62;
    const frameOuter = BOARD_HALF + frameWidth;
    const frameGeo = new THREE.BoxGeometry(frameOuter * 2, 0.2, frameOuter * 2);
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = -0.055;
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.group.add(frame);

    // Recessed centre so squares sit flush inside the frame rim
    const rimGeoTop = new THREE.BoxGeometry(frameOuter * 2, 0.075, frameOuter * 2);
    const rim = new THREE.Mesh(rimGeoTop, frameMat);
    rim.position.y = 0.01;
    rim.receiveShadow = true;
    this.group.add(rim);

    // Inlaid gold pinstripe around the playing area (four thin bars, not a slab).
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xcba35f, roughness: 0.35, metalness: 0.7 });
    const stripeT = 0.06;
    const stripeLen = BOARD_HALF * 2 + stripeT;
    const stripeY = TOP_Y - 0.002;
    const stripeN = new THREE.Mesh(new THREE.BoxGeometry(stripeLen, 0.012, stripeT), stripeMat);
    stripeN.position.set(0, stripeY, BOARD_HALF + stripeT / 2);
    const stripeS = stripeN.clone();
    stripeS.position.z = -(BOARD_HALF + stripeT / 2);
    const stripeE = new THREE.Mesh(new THREE.BoxGeometry(stripeT, 0.012, stripeLen), stripeMat);
    stripeE.position.set(BOARD_HALF + stripeT / 2, stripeY, 0);
    const stripeW = stripeE.clone();
    stripeW.position.x = -(BOARD_HALF + stripeT / 2);
    this.group.add(stripeN, stripeS, stripeE, stripeW);

    // Coordinate strips: files along the near & far edges, ranks along left & right.
    const mkStrip = (chars, w, h, x, y, z, rotX, rotZ) => {
      const tex = makeCoordTexture(chars);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      strip.position.set(x, y, z);
      strip.rotation.set(rotX, 0, rotZ);
      this.group.add(strip);
    };
    const stripY = 0.0485;
    const stripW = 8;
    const stripH = 0.42;
    const edge = BOARD_HALF + frameWidth * 0.5;
    mkStrip('abcdefgh', stripW, stripH, 0, stripY, edge, -Math.PI / 2, 0);
    mkStrip('hgfedcba', stripW, stripH, 0, stripY, -edge, -Math.PI / 2, 0);
    mkStrip('12345678', stripW, stripH, -edge, stripY, 0, -Math.PI / 2, Math.PI / 2);
    mkStrip('87654321', stripW, stripH, edge, stripY, 0, -Math.PI / 2, -Math.PI / 2);

    // Dark shadow gap between frame and squares
    const gapMat = new THREE.MeshBasicMaterial({ color: 0x0e0906 });
    const gap = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_HALF * 2 + 0.12, BOARD_HALF * 2 + 0.12), gapMat);
    gap.rotation.x = -Math.PI / 2;
    gap.position.y = 0.0477;
    this.group.add(gap);

    // Felt table beneath everything
    const feltMat = new THREE.MeshStandardMaterial({ map: makeFeltTexture(), roughness: 0.95, metalness: 0 });
    const table = new THREE.Mesh(new THREE.CircleGeometry(26, 64), feltMat);
    table.rotation.x = -Math.PI / 2;
    table.position.y = -0.155;
    table.receiveShadow = true;
    this.group.add(table);
  }

  _tilePlane(square, color, opacity, y = TOP_Y + 0.0035) {
    const v = squareToWorld(square);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(v.x, y, v.z);
    mesh.renderOrder = 2;
    return mesh;
  }

  _clear(group) {
    for (const child of [...group.children]) {
      group.remove(child);
      child.geometry?.dispose();
      child.material?.dispose();
    }
  }

  setLastMove(from, to) {
    this._clear(this.highlights);
    if (from) this.highlights.add(this._tilePlane(from, 0xf4d27a, 0.3));
    if (to) this.highlights.add(this._tilePlane(to, 0xf4d27a, 0.42));
  }

  setSelection(square) {
    if (this.selectionMesh) {
      this.highlights.remove(this.selectionMesh);
      this.selectionMesh.geometry.dispose();
      this.selectionMesh.material.dispose();
      this.selectionMesh = null;
    }
    if (!square) return;
    const v = squareToWorld(square);
    const mat = new THREE.MeshBasicMaterial({ color: 0x6fe3c1, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const ring = new THREE.RingGeometry(0.38, 0.45, 48);
    const mesh = new THREE.Mesh(ring, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(v.x, TOP_Y + 0.005, v.z);
    mesh.renderOrder = 3;
    this.selectionMesh = mesh;
    this.highlights.add(mesh);
  }

  setTargets(targets) {
    this._clear(this.dotsGroup ?? (this.dotsGroup = this._addDotsGroup()));
    for (const t of targets) {
      const v = squareToWorld(t.square);
      if (t.capture) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.37, 0.45, 40),
          new THREE.MeshBasicMaterial({ color: 0xff6b5e, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(v.x, TOP_Y + 0.004, v.z);
        ring.renderOrder = 3;
        this.dotsGroup.add(ring);
      } else {
        const dot = new THREE.Mesh(
          new THREE.CircleGeometry(0.13, 24),
          new THREE.MeshBasicMaterial({ color: 0x1c130c, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false })
        );
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(v.x, TOP_Y + 0.004, v.z);
        dot.renderOrder = 3;
        this.dotsGroup.add(dot);
      }
    }
  }

  _addDotsGroup() {
    const g = new THREE.Group();
    this.group.add(g);
    return g;
  }

  setCheck(square) {
    if (this.checkMesh) {
      this.highlights.remove(this.checkMesh);
      this.checkMesh.geometry.dispose();
      this.checkMesh.material.dispose();
      this.checkMesh = null;
    }
    if (!square) return;
    const v = squareToWorld(square);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4a3d, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.46, 40), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(v.x, TOP_Y + 0.002, v.z);
    mesh.renderOrder = 1;
    this.checkMesh = mesh;
    this.highlights.add(mesh);
  }
}
