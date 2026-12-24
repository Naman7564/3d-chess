import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(url);
await page.waitForFunction(() => window.renderer?.info.render.calls > 0, null, { timeout: 20000 });
await page.waitForTimeout(900);
await page.screenshot({ path: 'test/shot-initial.png' });

const initial = await page.evaluate(() => ({
  drawCalls: renderer.info.render.calls,
  triangles: renderer.info.render.triangles,
  pieces: state.pieces.size,
  status: document.getElementById('status').textContent,
}));

// Project a square to screen coords and click it.
async function clickSquare(sq) {
  const pt = await page.evaluate((s) => {
    const f = s.charCodeAt(0) - 97;
    const r = parseInt(s[1], 10) - 1;
    const v = new THREE.Vector3(f - 3.5, 0.45, 3.5 - r).project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height };
  }, sq);
  await page.mouse.click(pt.x, pt.y);
}

await clickSquare('e2');
await page.waitForTimeout(250);
const sel = await page.evaluate(() => ({ selected: state.selected, targets: state.targets.map((t) => t.square) }));
await page.screenshot({ path: 'test/shot-selected.png' });

await clickSquare('e4');
await page.waitForTimeout(700);
await page.screenshot({ path: 'test/shot-animating.png' });
await page.waitForFunction(() => !state.busy && !state.aiThinking && state.game.history().length >= 2, null, { timeout: 15000 });
await page.waitForTimeout(700);
const afterSolo = await page.evaluate(() => ({
  history: state.game.history(),
  pieces: state.pieces.size,
  status: document.getElementById('status').textContent,
  moves: [...document.querySelectorAll('#moves li')].map((li) => li.textContent),
}));
await page.screenshot({ path: 'test/shot-after-ai.png' });

// Local two-player mode, camera flip check.
await page.selectOption('#mode', 'local');
await page.waitForTimeout(500);
await clickSquare('d2');
await clickSquare('d4');
await page.waitForTimeout(400);
const midFlip = await page.evaluate(() => ({ cam: camera.position.toArray(), turn: state.game.turn() }));
await page.waitForFunction(() => !state.busy, null, { timeout: 5000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: 'test/shot-local-black-turn.png' });
const localState = await page.evaluate(() => ({
  cam: camera.position.toArray(),
  turn: state.game.turn(),
  history: state.game.history(),
  mode: state.mode,
  autoflipVisible: !document.getElementById('autoflip-field').hidden,
  difficultyVisible: !document.getElementById('difficulty-field').hidden,
}));

// Undo in local mode.
await page.click('#undo');
await page.waitForTimeout(500);
const afterUndo = await page.evaluate(() => ({ history: state.game.history(), turn: state.game.turn(), pieces: state.pieces.size }));

// Knight move animation visual.
await clickSquare('g1');
await page.waitForTimeout(200);
await page.screenshot({ path: 'test/shot-knight-selected.png' });

console.log(JSON.stringify({ initial, sel, afterSolo, midFlip, localState, afterUndo, errors }, null, 2));
await browser.close();
process.exit(errors.length ? 1 : 0);
