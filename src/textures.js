import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finish(canvas, repeatWrap = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeatWrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

// Wood grain running along the canvas' vertical axis.
export function makeWoodTexture({ base, light, dark, seed = 1, size = 256, lines = 70 }) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = mulberry32(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 8; i++) {
    const x = rand() * size;
    const w = size * (0.06 + rand() * 0.16);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, rgba(light, 0));
    g.addColorStop(0.5, rgba(light, 0.07 + rand() * 0.09));
    g.addColorStop(1, rgba(light, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, size);
  }

  for (let i = 0; i < lines; i++) {
    let x = rand() * size;
    const wobble = 0.6 + rand() * 2.2;
    ctx.strokeStyle = rgba(rand() < 0.62 ? dark : light, 0.05 + rand() * 0.16);
    ctx.lineWidth = 0.5 + rand() * 1.7;
    ctx.beginPath();
    ctx.moveTo(x, -4);
    for (let y = 0; y <= size + 8; y += 7) {
      x += (rand() - 0.5) * wobble;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rgba(dark, rand() * 0.06);
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 1.5, 1 + rand() * 2.5);
  }
  return finish(c);
}

export function makeBackgroundTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 210, 30, 256, 280, 520);
  g.addColorStop(0, '#3a2c20');
  g.addColorStop(0.55, '#1e1711');
  g.addColorStop(1, '#080706');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeFeltTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rand = mulberry32(77);
  const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  g.addColorStop(0, '#4a382a');
  g.addColorStop(0.45, '#2c2019');
  g.addColorStop(1, '#0c0907');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = rand();
    ctx.fillStyle = v < 0.5 ? 'rgba(255,230,200,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand() * 512, rand() * 512, 1.5, 1.5);
  }
  return finish(c, false);
}

// Coordinate labels for a frame strip. `chars` runs left to right across the strip.
export function makeCoordTexture(chars) {
  const c = makeCanvas(512, 64);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 64);
  ctx.font = '600 34px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e6cf9f';
  const step = 512 / chars.length;
  chars.split('').forEach((ch, i) => {
    ctx.fillText(ch, step * (i + 0.5), 34);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
