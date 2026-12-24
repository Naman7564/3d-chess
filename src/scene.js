import * as THREE from 'three';

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 10.2, 11.8);

  // Lights: warm key from above-left, cool rim fill, soft ambient.
  const hemi = new THREE.HemisphereLight(0xfff1dd, 0x2a1b12, 0.9);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffe6c4, 2.9);
  key.position.set(-7, 14, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 40;
  key.shadow.camera.left = -10;
  key.shadow.camera.right = 10;
  key.shadow.camera.top = 10;
  key.shadow.camera.bottom = -10;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x9cc4ff, 1.15);
  rim.position.set(9, 8, -9);
  scene.add(rim);

  const warmFront = new THREE.PointLight(0xffb46b, 22, 30, 2);
  warmFront.position.set(4, 5, 8);
  scene.add(warmFront);

  return { renderer, scene, camera };
}
