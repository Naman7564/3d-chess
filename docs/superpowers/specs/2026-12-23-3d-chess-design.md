# 3D Chess — Design

Date: 2026-12-23

## Intent
A browser 3D chess game with realistic board/pieces and smooth animations. Two offline modes: solo vs computer, and local two-player hot-seat. No online play.

## Goals
- Full legal chess (castling, en passant, promotion, check, checkmate, stalemate, draws via chess.js).
- Realistic look: wooden board with frame and engraved coordinates, ivory vs dark-wood Staunton-style pieces, soft shadows, studio environment reflections.
- Smooth animation: eased slide for moves, arc jump for knights, capture slides off then fades, castling rook slides, promotion swap, check pulse.
- Solo mode: AI with 3 difficulty levels (Easy depth 1 + random, Medium depth 2, Hard depth 3 with alpha-beta + piece-square tables).
- Hot-seat mode: both sides controlled by user; camera optionally auto-flips to face the side to move.
- Orbit/zoom camera, click-to-select with legal move dots, last-move highlight, undo, new game, move history, result banner.

## Non-goals
- Online multiplayer, clocks, saved games, variants, GLB assets.

## Constraints
- Runs with `npm install && npm run dev`; static build via `npm run build`. No runtime network requests (procedural textures).
- Engine logic in a pure module testable in Node.

## Approaches
- **A. Three.js + chess.js + Vite (chosen).** Proven rules library, self-contained procedural geometry, fast to deliver.
- B. Three.js + hand-rolled rules engine. Full control, but subtle rule bugs; no payoff here.
- C. GLB piece models. Needs external assets/licensing; procedural lathe pieces are self-contained and realistic enough.

## Decisions
- Pieces built procedurally: lathe profiles for pawn/rook/bishop/queen/king, sculpted knight from shapes + extrusion.
- Board squares: walnut / maple tones with procedural grain canvas textures; frame + coordinates as a canvas texture.
- Camera: perspective + OrbitControls, target board center, gentle auto-orientation per side in hot-seat.
- Sound: none.

## Left to builder
- Exact geometry profiles, AI weights, animation timings.
