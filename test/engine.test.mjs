import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, legalMovesFor, makeMove, gameStatus, chooseAiMove } from '../src/engine.js';

test('initial position has 20 legal moves', () => {
  const g = createGame();
  assert.equal(g.moves().length, 20);
  assert.equal(legalMovesFor(g, 'e2').length, 2);
});

test('en passant capture removes the pawn', () => {
  const g = createGame('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  makeMove(g, { from: 'e2', to: 'e4' });
  makeMove(g, { from: 'a7', to: 'a6' });
  makeMove(g, { from: 'e4', to: 'e5' });
  makeMove(g, { from: 'd7', to: 'd5' });
  const m = makeMove(g, { from: 'e5', to: 'd6' });
  assert.equal(m.isEnPassant(), true);
  assert.equal(g.get('d5'), undefined);
});

test('castling moves the rook', () => {
  const g = createGame('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1');
  const moves = legalMovesFor(g, 'e1').map((m) => m.to);
  assert.ok(moves.includes('g1') && moves.includes('c1'));
  const m = makeMove(g, { from: 'e1', to: 'g1' });
  assert.equal(m.isKingsideCastle(), true);
  assert.equal(g.get('f1').type, 'r');
});

test('promotion defaults to queen', () => {
  const g = createGame('8/P7/8/8/8/8/8/k6K w - - 0 1');
  makeMove(g, { from: 'a7', to: 'a8' });
  assert.equal(g.get('a8').type, 'q');
});

test('detects fool-s mate', () => {
  const g = createGame();
  makeMove(g, { from: 'f2', to: 'f3' });
  makeMove(g, { from: 'e7', to: 'e5' });
  makeMove(g, { from: 'g2', to: 'g4' });
  makeMove(g, { from: 'd8', to: 'h4' });
  const s = gameStatus(g);
  assert.equal(s.over, true);
  assert.equal(s.reason, 'checkmate');
  assert.equal(s.winner, 'b');
});

test('detects stalemate', () => {
  const g = createGame('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  const s = gameStatus(g);
  assert.equal(s.over, true);
  assert.equal(s.reason, 'stalemate');
});

test('AI finds mate in 2 (Qh6+ style mate in one)', () => {
  // White to move: Qa8#? Use a simple back-rank mate-in-1: Qd8#? Let's use Kf6 etc.
  // Position: black Kh8, pawn g7; white Kg6, Qh6? White to move: Qd8+? Use known mate-in-1: white Qe5, black Kh8 -> Qh2#? Simpler: white Qb7, Kf6, black Kh8 alone -> Qb2#? Use: black Kh8, white Kg6, Qf7 -> Qg7#.
  const fen = '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1';
  const m = chooseAiMove(fen, 'hard');
  const g = createGame(fen);
  makeMove(g, m);
  assert.equal(g.isCheckmate(), true, `expected mate, got ${JSON.stringify(m)} fen ${g.fen()}`);
});

test('AI returns a legal move from initial position at every level', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const fen = createGame().fen();
    const m = chooseAiMove(fen, level);
    assert.ok(m && m.from && m.to, `no move at ${level}`);
    const g = createGame(fen);
    assert.ok(makeMove(g, m), `illegal move at ${level}`);
  }
});
