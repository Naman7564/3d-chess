import * as THREE from 'three';
import { squareToWorld } from './board.js';

export const clock = { t: 0 };

export function tick(dt) {
  clock.t += dt;
}

export const ease = {
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  outBack: (t) => {
    const c = 1.6;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  },
};

class Tween {
  constructor(duration, onUpdate, { delay = 0, easing = ease.inOut, onDone } = {}) {
    this.duration = duration;
    this.delay = delay;
    this.onUpdate = onUpdate;
    this.onDone = onDone;
    this.easing = easing;
    this.elapsed = 0;
    this.done = false;
  }
  step(dt) {
    this.elapsed += dt;
    if (this.elapsed < this.delay) return;
    const t = Math.min(1, (this.elapsed - this.delay) / this.duration);
    this.onUpdate(this.easing(t), t);
    if (t >= 1) {
      this.done = true;
      this.onDone?.();
    }
  }
}

export class Animator {
  constructor() {
    this.tweens = [];
  }
  add(duration, onUpdate, opts) {
    const tw = new Tween(duration, onUpdate, opts);
    this.tweens.push(tw);
    return tw;
  }
  after(seconds, cb) {
    return this.add(0.0001, () => {}, { delay: seconds, onDone: cb, easing: (t) => t });
  }
  tick(dt) {
    for (const tw of this.tweens) if (!tw.done) tw.step(dt);
    this.tweens = this.tweens.filter((tw) => !tw.done);
  }
  clear() {
    this.tweens.length = 0;
  }
}

// Animate a mesh travelling between board squares.
export function moveMesh(animator, mesh, from, to, { delay = 0, duration = 0.46, arc = 0, squash = false } = {}) {
  const a = squareToWorld(from);
  const b = squareToWorld(to);
  return animator.add(
    duration,
    (e) => {
      mesh.position.x = a.x + (b.x - a.x) * e;
      mesh.position.z = a.z + (b.z - a.z) * e;
      mesh.position.y = b.y + (arc ? Math.sin(Math.PI * e) * arc : 0);
      if (squash && arc > 0) {
        const s = 1 + Math.sin(Math.PI * e) * 0.07;
        mesh.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      }
    },
    { delay }
  );
}

export function captureExit(animator, root, from, to, delay) {
  const a = squareToWorld(from);
  const b = squareToWorld(to);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;
  const startPos = root.position.clone();
  const startRot = root.rotation.y;
  root.traverse((o) => {
    if (o.isMesh) {
      o.material.transparent = true;
      o.material.needsUpdate = true;
    }
  });
  return animator.add(
    0.5,
    (e) => {
      root.position.x = startPos.x + nx * e * 0.45;
      root.position.z = startPos.z + nz * e * 0.45;
      root.position.y = startPos.y + Math.sin(Math.PI * Math.min(1, e * 1.15)) * 0.35 - e * 0.12;
      root.rotation.y = startRot + e * 2.6;
      root.rotation.z = e * 0.6;
      root.scale.setScalar(Math.max(0.001, 1 - e));
      root.traverse((o) => {
        if (o.isMesh) o.material.opacity = 1 - e * e;
      });
    },
    { delay, easing: (t) => t }
  );
}

export function popIn(animator, mesh, duration = 0.32, delay = 0) {
  const target = mesh.userData.baseScale ?? 1;
  mesh.scale.setScalar(0.001);
  return animator.add(
    duration,
    (e) => mesh.scale.setScalar(Math.max(0.001, target * e)),
    { delay, easing: ease.outBack }
  );
}

export function pulseCheck(animator, mesh, duration = 0.8) {
  return animator.add(
    duration,
    (e) => mesh.scale.setScalar(1 + Math.sin(e * Math.PI * 2) * 0.22),
    { easing: (t) => t }
  );
}
