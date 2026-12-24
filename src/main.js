import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createScene } from './scene.js';
import { Board, squareToWorld, FILES, RANKS } from './board.js';
import { createPiece } from './pieces.js';
import { makeBackgroundTexture } from './textures.js';
import { createGame, legalMovesFor, gameStatus, chooseAiMove } from './engine.js';
import { Animator, moveMesh, captureExit, popIn, pulseCheck, ease } from './animate.js';

const canvas = document.getElementById('scene');
const { renderer, scene, camera } = createScene(canvas);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.5, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 6;
controls.maxDistance = 24;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI / 2 - 0.05;
controls.rotateSpeed = 0.65;
controls.zoomSpeed = 0.8;

// Studio reflections.
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.background = makeBackgroundTexture();

const board = new Board();
scene.add(board.group);

const piecesGroup = new THREE.Group();
scene.add(piecesGroup);

// ---------- State ----------
const state = {
  game: createGame(),
  mode: 'solo',
  humanColor: 'w',
  difficulty: 'medium',
  selected: null,
  targets: [],
  pieces: new Map(), // square -> { mesh, type, color }
  busy: false,
  aiThinking: false,
  over: false,
  autoFlip: true,
  lastMove: null,
  menuOpen: true,
};

const animator = new Animator();

// ---------- DOM ----------
const statusEl = document.getElementById('status');
const movesEl = document.getElementById('moves');
const undoBtn = document.getElementById('undo');
const banner = document.getElementById('banner');
const bannerTitle = document.getElementById('banner-title');
const bannerSub = document.getElementById('banner-sub');
const promoOverlay = document.getElementById('promo-overlay');

const startMenu = document.getElementById('start-menu');
const menuModes = document.getElementById('menu-modes');
const menuDifficulty = document.getElementById('menu-difficulty');
const menuDifficultyWrap = document.getElementById('menu-difficulty-wrap');
const menuAutoflip = document.getElementById('menu-autoflip');
const menuStart = document.getElementById('menu-start');

const REASON_TEXT = {
  checkmate: 'Checkmate',
  stalemate: 'Stalemate',
  threefold: 'Draw by repetition',
  insufficient: 'Draw by insufficient material',
  'fifty-move': 'Draw by fifty-move rule',
};

// ---------- Pieces ----------
function clearPieces() {
  for (const { mesh } of state.pieces.values()) piecesGroup.remove(mesh);
  state.pieces.clear();
}

function placePiece(square, type, color, { animate = false, delay = 0 } = {}) {
  const mesh = createPiece(type, color);
  mesh.position.copy(squareToWorld(square));
  piecesGroup.add(mesh);
  state.pieces.set(square, { mesh, type, color });
  if (animate) popIn(animator, mesh, 0.34, delay);
  return mesh;
}

function syncFromFen() {
  clearPieces();
  const rows = state.game.fen().split(' ')[0].split('/');
  let i = 0;
  rows.forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { file += parseInt(ch, 10); continue; }
      const color = ch === ch.toUpperCase() ? 'w' : 'b';
      placePiece(FILES[file] + RANKS[7 - r], ch.toLowerCase(), color, { animate: true, delay: i++ * 0.012 });
      file++;
    }
  });
  refreshHighlights();
  renderMoves();
  renderStatus();
}

// ---------- UI rendering ----------
function isHumanTurn() {
  return state.menuOpen ? false : (state.mode === 'local' || state.game.turn() === state.humanColor);
}

function refreshHighlights() {
  const st = gameStatus(state.game);
  board.setLastMove(state.lastMove?.from ?? null, state.lastMove?.to ?? null);
  board.setSelection(null);
  board.setTargets([]);
  let kingSq = null;
  if (st.inCheck) {
    const king = state.game.board().flat().find((p) => p && p.type === 'k' && p.color === state.game.turn());
    if (king) kingSq = king.square;
  }
  board.setCheck(kingSq);
  if (kingSq && st.over) {
    const m = board.checkMesh;
    if (m) pulseCheck(animator, m, 0.9);
  }
}

function renderStatus() {
  const st = gameStatus(state.game);
  statusEl.classList.toggle('check', !!st.inCheck && !st.over);
  if (st.over) {
    statusEl.textContent = REASON_TEXT[st.reason] ?? 'Game over';
    return;
  }
  const side = st.turn === 'w' ? 'White' : 'Black';
  if (state.mode === 'solo' && st.turn !== state.humanColor) {
    statusEl.textContent = `Computer thinking${st.inCheck ? ' · Check!' : '…'}`;
  } else {
    statusEl.textContent = `${side} to move${st.inCheck ? ' · Check!' : ''}`;
  }
}

function renderMoves() {
  const hist = state.game.history({ verbose: true });
  movesEl.innerHTML = '';
  if (!hist.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No moves yet';
    movesEl.appendChild(li);
    return;
  }
  for (let i = 0; i < hist.length; i += 2) {
    const li = document.createElement('li');
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = `${i / 2 + 1}.`;
    const w = document.createElement('span');
    w.className = 'san';
    w.textContent = hist[i].san;
    li.append(num, w);
    if (hist[i + 1]) {
      const b = document.createElement('span');
      b.className = 'san b';
      b.textContent = hist[i + 1].san;
      li.append(b);
    }
    movesEl.appendChild(li);
  }
  movesEl.scrollTop = movesEl.scrollHeight;
}

function showBanner() {
  const st = gameStatus(state.game);
  if (!st.over) {
    banner.classList.add('hidden');
    return;
  }
  bannerTitle.textContent = REASON_TEXT[st.reason] ?? 'Game over';
  if (st.winner) {
    const w = st.winner === 'w' ? 'White' : 'Black';
    bannerSub.textContent = state.mode === 'solo'
      ? (st.winner === state.humanColor ? `You win as ${w}` : `Computer wins as ${w}`)
      : `${w} wins`;
  } else {
    bannerSub.textContent = 'The game is drawn';
  }
  banner.classList.remove('hidden');
}

// ---------- Move animation ----------
function doMove(move) {
  if (state.busy || state.over || state.aiThinking) return;
  let result;
  try {
    result = state.game.move({ from: move.from, to: move.to, promotion: move.promotion || 'q' });
  } catch {
    result = null;
  }
  if (!result) return;
  state.busy = true;
  state.selected = null;
  state.targets = [];
  board.setSelection(null);
  board.setTargets([]);
  board.setCheck(null);
  renderStatus();

  const moverEntry = state.pieces.get(result.from);
  const capturedSquare = result.captured
    ? (result.isEnPassant() ? result.to[0] + result.from[1] : result.to)
    : null;
  const capturedEntry = capturedSquare ? state.pieces.get(capturedSquare) : null;
  const rookMove = result.isKingsideCastle()
    ? { from: 'h' + result.from[1], to: 'f' + result.from[1] }
    : result.isQueensideCastle()
      ? { from: 'a' + result.from[1], to: 'd' + result.from[1] }
      : null;
  const rookEntry = rookMove ? state.pieces.get(rookMove.from) : null;

  if (moverEntry) state.pieces.delete(result.from);
  if (capturedEntry) state.pieces.delete(capturedSquare);
  if (rookEntry) state.pieces.delete(rookMove.from);

  let pending = 3;
  const done = () => { if (--pending === 0) finalize(); };

  const isKnight = result.piece === 'n';
  if (moverEntry) {
    if (isKnight) {
      moveMesh(animator, moverEntry.mesh, result.from, result.to, { duration: 0.58, arc: 0.55, squash: true });
      animator.after(0.58, done);
    } else {
      moveMesh(animator, moverEntry.mesh, result.from, result.to, { duration: 0.48, arc: result.piece === 'r' || result.piece === 'q' ? 0.05 : 0 });
      animator.after(0.48, done);
    }
  } else done();

  if (capturedEntry) {
    captureExit(animator, capturedEntry.mesh, capturedSquare, result.to, isKnight ? 0.2 : 0.06);
    animator.after(0.72, () => {
      piecesGroup.remove(capturedEntry.mesh);
      done();
    });
  } else done();

  if (rookEntry) {
    moveMesh(animator, rookEntry.mesh, rookMove.from, rookMove.to, { delay: 0.04, duration: 0.54, arc: 0.12 });
    animator.after(0.58, done);
  } else done();

  function finalize() {
    if (moverEntry) {
      moverEntry.mesh.position.copy(squareToWorld(result.to));
      moverEntry.mesh.rotation.set(0, 0, 0);
      moverEntry.mesh.scale.setScalar(1);
      if (result.promotion) {
        piecesGroup.remove(moverEntry.mesh);
        placePiece(result.to, result.promotion, moverEntry.color, { animate: true });
      } else {
        moverEntry.type = result.piece;
        state.pieces.set(result.to, moverEntry);
      }
    }
    if (rookEntry) {
      rookEntry.mesh.position.copy(squareToWorld(rookMove.to));
      state.pieces.set(rookMove.to, rookEntry);
    }
    state.lastMove = { from: result.from, to: result.to };
    state.busy = false;
    refreshHighlights();
    renderMoves();
    renderStatus();
    const st = gameStatus(state.game);
    if (st.over) {
      state.over = true;
      refreshHighlights();
      renderStatus();
      showBanner();
      return;
    }
    if (state.mode === 'local' && state.autoFlip) switchCameraForTurn();
    maybeAiTurn();
  }
}

// ---------- AI ----------
let aiTimer = null;
function maybeAiTurn() {
  if (state.mode !== 'solo' || state.over || state.busy || state.menuOpen) return;
  if (state.game.turn() === state.humanColor) return;
  if (state.aiThinking) return;
  state.aiThinking = true;
  renderStatus();
  const fen = state.game.fen();
  const level = state.difficulty;
  aiTimer = setTimeout(() => {
    aiTimer = null;
    const mv = chooseAiMove(fen, level);
    state.aiThinking = false;
    if (!mv || state.over || state.busy || state.game.fen() !== fen) return;
    doMove(mv);
  }, 200);
}

// ---------- Camera ----------
let camTween = null;
function orientCamera(whiteSide, duration = 0.8) {
  if (camTween) { camTween.done = true; camTween = null; }
  const target = new THREE.Vector3(0, 10.2, whiteSide ? 11.8 : -11.8);
  if (duration <= 0.01) {
    camera.position.copy(target);
    controls.update();
    return;
  }
  const fromS = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const toS = new THREE.Spherical().setFromVector3(target.clone().sub(controls.target));
  let dTheta = toS.theta - fromS.theta;
  while (dTheta > Math.PI) dTheta -= Math.PI * 2;
  while (dTheta < -Math.PI) dTheta += Math.PI * 2;
  const sph = new THREE.Spherical();
  const offset = new THREE.Vector3();
  camTween = animator.add(
    duration,
    (e) => {
      sph.radius = fromS.radius + (toS.radius - fromS.radius) * e;
      sph.phi = fromS.phi + (toS.phi - fromS.phi) * e;
      sph.theta = fromS.theta + dTheta * e;
      offset.setFromSpherical(sph);
      camera.position.copy(controls.target).add(offset);
    },
    {
      easing: ease.inOut,
      onDone: () => {
        camera.position.copy(target);
        camTween = null;
      },
    }
  );
}

function switchCameraForTurn() {
  orientCamera(state.game.turn() === 'w');
}

// ---------- Picking ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function pickAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const entries = [...state.pieces.entries()];
  const meshes = [];
  for (const [, entry] of entries) entry.mesh.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const hitPiece = raycaster.intersectObjects(meshes, false)[0];
  if (hitPiece) {
    for (const [sq, entry] of entries) {
      let inside = false;
      entry.mesh.traverse((o) => { if (o === hitPiece.object) inside = true; });
      if (inside) return { square: sq };
    }
  }
  const hitBoard = raycaster.intersectObjects(board.interactive, false)[0];
  if (hitBoard) return { square: hitBoard.object.userData.square };
  return { square: null };
}

let downPos = null;
canvas.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  downPos = null;
  if (moved > 6) return;
  if (state.busy || state.over || state.aiThinking) return;
  if (!isHumanTurn()) return;
  handleClick(e.clientX, e.clientY);
});

function showSelection(square) {
  const moves = legalMovesFor(state.game, square);
  state.selected = square;
  state.targets = moves.map((m) => ({
    square: m.to,
    capture: !!m.captured || m.isEnPassant(),
    move: m,
  }));
  board.setSelection(square);
  board.setTargets(state.targets);
}

function handleClick(clientX, clientY) {
  // Menu overlay blocks interaction; closing it into a new game resumes play.
  if (state.menuOpen) return;
  const hit = pickAt(clientX, clientY);
  if (!hit.square) {
    clearSelection();
    return;
  }
  const target = state.targets.find((t) => t.square === hit.square);
  if (target && state.selected) {
    if (target.move.isPromotion()) {
      pendingPromotion = { from: state.selected, to: hit.square };
      promoOverlay.classList.remove('hidden');
      return;
    }
    doMove({ from: state.selected, to: hit.square });
    return;
  }
  const entry = state.pieces.get(hit.square);
  if (entry && entry.color === state.game.turn()) {
    if (state.selected === hit.square) clearSelection();
    else showSelection(hit.square);
    return;
  }
  clearSelection();
}

function clearSelection() {
  state.selected = null;
  state.targets = [];
  board.setSelection(null);
  board.setTargets([]);
}

let pendingPromotion = null;
promoOverlay.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-promo]');
  if (btn && pendingPromotion) {
    const { from, to } = pendingPromotion;
    const promo = btn.dataset.promo;
    pendingPromotion = null;
    promoOverlay.classList.add('hidden');
    doMove({ from, to, promotion: promo });
    return;
  }
  if (e.target === promoOverlay) {
    pendingPromotion = null;
    promoOverlay.classList.add('hidden');
  }
});

// ---------- Game controls ----------
function resetTransient() {
  animator.clear();
  if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
  camTween = null;
  state.over = false;
  state.busy = false;
  state.aiThinking = false;
  state.selected = null;
  state.targets = [];
  state.lastMove = null;
  pendingPromotion = null;
  banner.classList.add('hidden');
  promoOverlay.classList.add('hidden');
  board.setSelection(null);
  board.setTargets([]);
}

function newGame() {
  resetTransient();
  state.game = createGame();
  syncFromFen();
  orientCamera(state.mode !== 'solo' || state.humanColor === 'w', 0.001);
  if (state.mode === 'solo' && state.humanColor === 'b') {
    animator.after(0.9, () => maybeAiTurn());
  }
}

function undo() {
  if (state.busy || state.aiThinking) return;
  if (!state.game.history().length) return;
  resetTransient();
  state.game.undo();
  if (state.mode === 'solo' && state.game.turn() !== state.humanColor && state.game.history().length) {
    state.game.undo();
  }
  const hist = state.game.history({ verbose: true });
  if (hist.length) state.lastMove = { from: hist[hist.length - 1].from, to: hist[hist.length - 1].to };
  syncFromFen();
  if (state.mode === 'solo' && state.game.turn() !== state.humanColor) {
    maybeAiTurn();
  } else if (state.mode === 'local' && state.autoFlip) {
    switchCameraForTurn();
  }
}

// ---------- Start menu ----------
function menuSelect(group, attr, value) {
  for (const btn of group.querySelectorAll('button')) {
    const on = btn.dataset[attr] === value;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
  }
}

function renderMenuAutoflip() {
  menuAutoflip.setAttribute('aria-pressed', state.autoFlip ? 'true' : 'false');
  menuAutoflip.classList.toggle('on', state.autoFlip);
  menuAutoflip.querySelector('.toggle-text').innerHTML = `Auto-turn camera: <strong>${state.autoFlip ? 'ON' : 'OFF'}</strong>`;
}

function openMenu() {
  state.menuOpen = true;
  startMenu.classList.remove('hidden');
  menuSelect(menuModes, 'mode', state.mode);
  menuSelect(menuDifficulty, 'difficulty', state.difficulty);
  menuDifficultyWrap.hidden = state.mode !== 'solo';
  renderMenuAutoflip();
}

function closeMenu() {
  state.menuOpen = false;
  startMenu.classList.add('hidden');
}

function startFromMenu() {
  state.mode = menuModes.querySelector('.seg.active')?.dataset.mode ?? 'solo';
  state.difficulty = menuDifficulty.querySelector('.seg.active')?.dataset.difficulty ?? 'medium';
  closeMenu();
  newGame();
}

menuModes.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-mode]');
  if (!btn) return;
  menuSelect(menuModes, 'mode', btn.dataset.mode);
  menuDifficultyWrap.hidden = btn.dataset.mode !== 'solo';
});
menuDifficulty.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-difficulty]');
  if (!btn) return;
  menuSelect(menuDifficulty, 'difficulty', btn.dataset.difficulty);
});
menuAutoflip.addEventListener('click', () => {
  state.autoFlip = !state.autoFlip;
  renderMenuAutoflip();
});
menuStart.addEventListener('click', startFromMenu);
document.getElementById('banner-new').addEventListener('click', newGame);
undoBtn.addEventListener('click', undo);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    clearSelection();
    pendingPromotion = null;
    promoOverlay.classList.add('hidden');
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  }
});

// ---------- Resize ----------
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
});

// ---------- Boot ----------
syncFromFen();
orientCamera(true, 0.001);
let lastTime = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.1);
  lastTime = now;
  animator.tick(dt);
  controls.update();
  renderer.render(scene, camera);
  undoBtn.disabled = state.game.history().length === 0 || state.busy || state.aiThinking || state.menuOpen;
});

openMenu();

// Expose for smoke tests and debugging.
Object.assign(window, {
  renderer, scene, camera, controls, state, board, THREE,
  doMove, chooseAiMove, newGame, undo, pickAt, showSelection, switchCameraForTurn,
  openMenu, closeMenu, startFromMenu,
});
