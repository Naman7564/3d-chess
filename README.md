# 3D Chess

![3D Chess gameplay](docs/screenshot-board.png)

Browser 3D chess with realistic wooden board, procedurally sculpted Staunton pieces, and smooth animations. Two offline modes: **vs Computer** (Easy / Medium / Hard) and **Two Players (Offline)**.

<p align="center">
  <img src="docs/screenshot-menu.png" alt="Start menu" width="480" />
</p>

## Run

```bash
npm install
npm run dev
```

Then open the printed URL (default `http://127.0.0.1:5173/`).

Production build:

```bash
npm run build
npm run preview
```

## Controls

- **Click a piece** to select it (teal ring) and show legal moves (dots, or coral rings for captures).
- **Click a highlighted square** to move. Promotion opens a piece chooser.
- **Drag** to orbit the camera, **scroll** to zoom.
- Named buttons: **Undo** (Ctrl+Z), **New Game**.
- In Two Players mode, enable **Auto-turn camera** to swing the camera to face the side to move.
- Esc clears selection.

## Tests

```bash
npm test            # rules + AI unit tests (node:test)
node test/smoke.mjs http://127.0.0.1:5173/   # Playwright smoke test (dev server must be running)
```

## Features

- Full legal chess rules via chess.js: castling, en passant, promotion, check, checkmate, stalemate, draws.
- Animated moves: eased slides, knight arc jumps with squash, capture exits with fade, castling rook slides, promotion pop-in, check pulse.
- AI: negamax + alpha-beta with piece-square tables. Easy depth 1 (randomized), Medium depth 2, Hard depth 3.
- Realistic visuals: procedural wood-grain textures, clearcoat ivory/ebony PBR materials, studio IBL reflections, soft shadows, ACES tone mapping.

## Structure

- `src/engine.js` — chess.js wrapper + AI search.
- `src/textures.js` — procedural wood, felt, and coordinate textures.
- `src/board.js` — board geometry, square mapping, highlights.
- `src/pieces.js` — procedural piece geometry and materials.
- `src/scene.js` — renderer, camera, lights.
- `src/animate.js` — tween engine and animation helpers.
- `src/main.js` — game loop, picking, UI wiring, camera orientation.
