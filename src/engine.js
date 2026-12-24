import { Chess } from 'chess.js';

export function createGame(fen) {
  return fen ? new Chess(fen) : new Chess();
}

export function legalMovesFor(game, square) {
  return game.moves({ square, verbose: true });
}

export function makeMove(game, move) {
  return game.move({ from: move.from, to: move.to, promotion: move.promotion || 'q' });
}

export function gameStatus(game) {
  const turn = game.turn();
  if (game.isCheckmate()) {
    return { over: true, reason: 'checkmate', winner: turn === 'w' ? 'b' : 'w', inCheck: true, turn };
  }
  if (game.isStalemate()) return { over: true, reason: 'stalemate', winner: null, inCheck: false, turn };
  if (game.isThreefoldRepetition()) return { over: true, reason: 'threefold', winner: null, inCheck: game.inCheck(), turn };
  if (game.isInsufficientMaterial()) return { over: true, reason: 'insufficient', winner: null, inCheck: game.inCheck(), turn };
  if (game.isDraw()) return { over: true, reason: 'fifty-move', winner: null, inCheck: game.inCheck(), turn };
  return { over: false, reason: null, winner: null, inCheck: game.inCheck(), turn };
}

// --- AI ---
const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PST = {
  p: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  n: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  b: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  r: [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0,
  ],
  q: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  k: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20,
  ],
  kEnd: [
    -50,-40,-30,-20,-20,-30,-40,-50,
    -30,-20,-10,  0,  0,-10,-20,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-30,  0,  0,  0,  0,-30,-30,
    -50,-30,-30,-30,-30,-30,-30,-50,
  ],
};

function evaluate(game) {
  const board = game.board();
  let score = 0;
  let material = 0;
  for (const row of board) for (const sq of row) if (sq && sq.type !== 'k') material += VALUE[sq.type];
  const endgame = material < 1600;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      const idx = r * 8 + c;
      const table = sq.type === 'k' ? (endgame ? PST.kEnd : PST.k) : PST[sq.type];
      const pst = sq.color === 'w' ? table[idx] : table[63 - idx];
      const v = VALUE[sq.type] + pst;
      score += sq.color === 'w' ? v : -v;
    }
  }
  return score;
}

function orderMoves(moves) {
  return moves.sort((a, b) => {
    const sa = (a.captured ? VALUE[a.captured] : 0) + (a.promotion ? VALUE[a.promotion] : 0);
    const sb = (b.captured ? VALUE[b.captured] : 0) + (b.promotion ? VALUE[b.promotion] : 0);
    return sb - sa;
  });
}

function negamax(game, depth, alpha, beta) {
  if (game.isCheckmate()) return -100000 - depth;
  if (game.isDraw() || game.isStalemate()) return 0;
  if (depth === 0) return game.turn() === 'w' ? evaluate(game) : -evaluate(game);
  const moves = orderMoves(game.moves({ verbose: true }));
  let best = -Infinity;
  for (const m of moves) {
    game.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
    const score = -negamax(game, depth - 1, -beta, -alpha);
    game.undo();
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

const DEPTH = { easy: 1, medium: 2, hard: 3 };

export function chooseAiMove(fen, level = 'medium') {
  const game = new Chess(fen);
  const moves = orderMoves(game.moves({ verbose: true }));
  if (!moves.length) return null;
  const depth = DEPTH[level] ?? 2;
  const scored = [];
  for (const m of moves) {
    game.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
    const score = -negamax(game, depth - 1, -Infinity, Infinity);
    game.undo();
    scored.push({ move: m, score });
  }
  scored.sort((a, b) => b.score - a.score);
  let pick = scored[0];
  if (level === 'easy') {
    // Easy: pick randomly among moves within ~120cp of the best so it blunders like a beginner.
    const pool = scored.filter((s) => s.score >= pick.score - 120);
    pick = pool[Math.floor(Math.random() * pool.length)];
  } else if (level === 'medium') {
    const pool = scored.filter((s) => s.score >= pick.score - 15);
    pick = pool[Math.floor(Math.random() * pool.length)];
  }
  return { from: pick.move.from, to: pick.move.to, promotion: pick.move.promotion || 'q' };
}
