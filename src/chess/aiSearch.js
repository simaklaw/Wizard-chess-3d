/**
 * Pure AI search for Wizard Chess 3D.
 *
 * No DOM, no Three.js — runs identically on the main thread and inside a
 * Web Worker, and is fully testable with `node --test` (Debug It! rule:
 * every fix ships with a regression test).
 *
 * Features:
 * - negamax alpha-beta over the pure rules core (src/chess/rules.js);
 * - quiescence search on captures/promotions (no horizon-effect blunders);
 * - MVV-LVA move ordering (most valuable victim, least valuable attacker);
 * - material + piece-square-table evaluation with check bonus;
 * - optional root jitter for weaker difficulty tiers;
 * - iterative deepening: every completed depth yields a usable best move, so a
 *   node/time budget only costs the last, unfinished iteration (never garbage);
 * - repetition and fifty-move awareness (a repeated position scores as a draw);
 * - node and wall-clock budgets so a search can never run away.
 */

import { legalMoves, makeMove, isKingInCheck, positionKey } from './rules.js';

export const MATE_SCORE = 100000;
export const MAX_QUIESCENCE_DEPTH = 6;
export const DEFAULT_NODE_LIMIT = 400000;

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Piece-square tables, white's perspective, row 0 = rank 8 (black home row).
const PAWN_TABLE = [
  [ 0,  0,  0,  0,  0,  0,  0,  0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [ 5,  5, 10, 25, 25, 10,  5,  5],
  [ 0,  0,  0, 20, 20,  0,  0,  0],
  [ 5, -5,-10,  0,  0,-10, -5,  5],
  [ 5, 10, 10,-20,-20, 10, 10,  5],
  [ 0,  0,  0,  0,  0,  0,  0,  0]
];

const KNIGHT_TABLE = [
  [-50,-40,-30,-30,-30,-30,-40,-50],
  [-40,-20,  0,  0,  0,  0,-20,-40],
  [-30,  0, 10, 15, 15, 10,  0,-30],
  [-30,  5, 15, 20, 20, 15,  5,-30],
  [-30,  0, 15, 20, 20, 15,  0,-30],
  [-30,  5, 10, 15, 15, 10,  5,-30],
  [-40,-20,  0,  5,  5,  0,-20,-40],
  [-50,-40,-30,-30,-30,-30,-40,-50]
];

const BISHOP_TABLE = [
  [-20,-10,-10,-10,-10,-10,-10,-20],
  [-10,  0,  0,  0,  0,  0,  0,-10],
  [-10,  0,  5, 10, 10,  5,  0,-10],
  [-10,  5,  5, 10, 10,  5,  5,-10],
  [-10,  0, 10, 10, 10, 10,  0,-10],
  [-10, 10, 10, 10, 10, 10, 10,-10],
  [-10,  5,  0,  0,  0,  0,  5,-10],
  [-20,-10,-10,-10,-10,-10,-10,-20]
];

const ROOK_TABLE = [
  [ 0,  0,  0,  0,  0,  0,  0,  0],
  [ 5, 10, 10, 10, 10, 10, 10,  5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [ 0,  0,  0,  5,  5,  0,  0,  0]
];

const QUEEN_TABLE = [
  [-20,-10,-10, -5, -5,-10,-10,-20],
  [-10,  0,  0,  0,  0,  0,  0,-10],
  [-10,  0,  5,  5,  5,  5,  0,-10],
  [ -5,  0,  5,  5,  5,  5,  0, -5],
  [  0,  0,  5,  5,  5,  5,  0, -5],
  [-10,  5,  5,  5,  5,  5,  0,-10],
  [-10,  0,  5,  0,  0,  0,  0,-10],
  [-20,-10,-10, -5, -5,-10,-10,-20]
];

const KING_TABLE = [
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-20,-30,-30,-40,-40,-30,-30,-20],
  [-10,-20,-20,-20,-20,-20,-20,-10],
  [ 20, 20,  0,  0,  0,  0, 20, 20],
  [ 20, 30, 10,  0,  0, 10, 30, 20]
];

const PIECE_TABLES = {
  p: PAWN_TABLE,
  n: KNIGHT_TABLE,
  b: BISHOP_TABLE,
  r: ROOK_TABLE,
  q: QUEEN_TABLE,
  k: KING_TABLE,
};

/**
 * Static evaluation in centipawns, always from the perspective of the side
 * to move (negamax convention).
 */
export function evaluate(state) {
  let whiteScore = 0;
  let blackScore = 0;
  const board = state.board;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const table = PIECE_TABLES[p.type];
      const tableRow = p.color === 'w' ? r : (7 - r);
      const val = PIECE_VALUES[p.type] + (table ? table[tableRow][c] : 0);
      if (p.color === 'w') whiteScore += val;
      else blackScore += val;
    }
  }
  // Check threat bonuses
  if (isKingInCheck(state, 'b')) whiteScore += 45;
  if (isKingInCheck(state, 'w')) blackScore += 45;
  return state.turn === 'w' ? (whiteScore - blackScore) : (blackScore - whiteScore);
}

/**
 * MVV-LVA ordering score: captures first (most valuable victim, least
 * valuable attacker), then promotions. Higher sorts earlier.
 */
export function moveOrderScore(state, move) {
  let score = 0;
  const victim = move.isEnPassant ? { type: 'p' } : state.board[move.to.r][move.to.c];
  const attacker = state.board[move.from.r][move.from.c];
  if (victim && attacker) {
    score = 100000 + PIECE_VALUES[victim.type] * 10 - PIECE_VALUES[attacker.type];
  }
  if (move.promotion) {
    score += 90000 + PIECE_VALUES[move.promotion];
  }
  return score;
}

/** Sorts moves best-first (captures/promotions ahead of quiet moves). */
const moveKey = (state, move) => `${state.turn}:${move.from.r},${move.from.c}-${move.to.r},${move.to.c}:${move.promotion || ''}`;

let killerMoves = new Map();
let historyScores = new Map();

function searchMoveOrderScore(state, move, ply) {
  const tactical = moveOrderScore(state, move);
  if (tactical > 0) return tactical;

  const key = moveKey(state, move);
  const killers = killerMoves.get(ply) || [];
  const killerIndex = killers.indexOf(key);
  if (killerIndex === 0) return 50000;
  if (killerIndex === 1) return 40000;
  return historyScores.get(key) || 0;
}

/** Sorts captures/promotions first, then killer and historically useful quiet moves. */
export function orderMoves(state, moves, ply = 0) {
  return moves
    .map((m) => ({ m, s: searchMoveOrderScore(state, m, ply) }))
    .sort((a, b) => b.s - a.s)
    .map((entry) => entry.m);
}

function recordQuietCutoff(state, move, depth, ply) {
  if (moveOrderScore(state, move) > 0) return;
  const key = moveKey(state, move);
  const previous = killerMoves.get(ply) || [];
  if (previous[0] !== key) {
    killerMoves.set(ply, [key, ...previous.filter((candidate) => candidate !== key)].slice(0, 2));
  }
  // Saturated depth-squared history bonus avoids unbounded growth while
  // rewarding quiet moves that repeatedly cause useful beta cutoffs.
  historyScores.set(key, Math.min(30000, (historyScores.get(key) || 0) + depth * depth * 16));
}

const MAX_CHECK_EXTENSION_PLY = 10;

let nodeCount = 0;
let nodeLimit = DEFAULT_NODE_LIMIT;
let deadline = Infinity;
let aborted = false;
let abortable = false; // depth 1 must always finish so there is always a move
let repetitionCounts = new Map();
let pathCounts = new Map();
let pvsEnabled = true;

const REPETITION_CHECK_PLY = 6; // keys are costly: only the first plies can repeat meaningfully

function checkAbort() {
  if (!abortable || aborted) return aborted;
  if (nodeCount > nodeLimit || ((nodeCount & 1023) === 0 && Date.now() > deadline)) aborted = true;
  return aborted;
}

const MAX_QUIESCENCE_CHECK_EXTENSIONS = 4;

function quiescence(state, alpha, beta, qdepth, checkExtensions = 0) {
  nodeCount++;
  if (checkAbort()) return 0;
  const inCheck = isKingInCheck(state, state.turn);
  // Terminal positions must be recognized before stand-pat, beta cutoffs or
  // quiescence depth limits. Otherwise a stalemate at the horizon is assigned
  // a material score instead of a draw (and a bounded checking line can hide
  // checkmate).
  const legal = legalMoves(state);
  if (legal.length === 0) return inCheck ? -MATE_SCORE + qdepth : 0;

  // A claimable fifty-move draw applies to any non-mated side, including one
  // currently in check. Terminal detection above preserves checkmate priority.
  // This must precede the bounded checking-sequence cutoff below.
  if (state.halfmove >= 100) return 0;
  const standPat = evaluate(state);

  // A checked side cannot "stand pat": it must make a legal evasion. Captures
  // that give check can reach this function directly from quiescence, so the
  // normal negamax horizon extension is not enough on its own.
  if (!inCheck) {
    if (qdepth >= MAX_QUIESCENCE_DEPTH) return standPat;
    if (standPat >= beta) return standPat;
    if (standPat > alpha) alpha = standPat;
  } else if (checkExtensions >= MAX_QUIESCENCE_CHECK_EXTENSIONS) {
    // Bound checking sequences (including perpetual checks) while still
    // preserving the terminal-position check above.
    return standPat;
  }

  const candidates = inCheck
    ? legal
    : legal.filter((m) => m.capture || m.isEnPassant || m.promotion);

  for (const m of orderMoves(state, candidates)) {
    const next = makeMove(state, m);
    const nextInCheck = isKingInCheck(next, next.turn);
    const score = -quiescence(
      next,
      -beta,
      -alpha,
      qdepth + 1,
      nextInCheck ? (inCheck ? checkExtensions + 1 : 1) : 0
    );
    if (score >= beta) return score;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

/**
 * Runs a bounded tactical search from a supplied position. Exported so the
 * quiescence behavior can be regression-tested independently of root search.
 */
export function searchQuiescence(state, { checkExtensions = 0 } = {}) {
  nodeCount = 0;
  aborted = false;
  abortable = false;
  const score = quiescence(state, -Infinity, Infinity, 0, checkExtensions);
  return { score, nodes: nodeCount };
}

function negamax(state, depth, alpha, beta, ply) {
  nodeCount++;
  if (checkAbort()) return 0;
  // A claimable fifty-move draw is available when the side to move is not
  // checkmated. Checkmate takes precedence if the threshold was reached by
  // the mating move, so inspect legal evasions before returning a draw in check.
  if (state.halfmove >= 100) {
    if (!isKingInCheck(state, state.turn)) return 0;
    const evasions = legalMoves(state);
    return evasions.length === 0 ? -MATE_SCORE + ply : 0;
  }
  let pushedKey = null;
  if (ply <= REPETITION_CHECK_PLY) {
    const key = positionKey(state);
    const historicalCount = repetitionCounts.get(key) || 0;
    const searchPathCount = pathCounts.get(key) || 0;
    // Include the current node: history + earlier search-path visits + this visit.
    if (historicalCount + searchPathCount >= 2) return 0;
    pathCounts.set(key, searchPathCount + 1);
    pushedKey = key;
  }
  try {
    // Check extension at the horizon: a side in check must see its evasions (or
    // its own mate) instead of standing pat, otherwise mates are invisible at
    // depths 1-3. Bounded by ply so perpetual-check chains cannot run away.
    if (depth <= 0 && ply < MAX_CHECK_EXTENSION_PLY && isKingInCheck(state, state.turn)) {
      depth = 1;
    }
    if (depth <= 0) {
      return quiescence(state, alpha, beta, 0);
    }
    const moves = orderMoves(state, legalMoves(state), ply);
    if (moves.length === 0) {
      return isKingInCheck(state, state.turn) ? -MATE_SCORE + ply : 0;
    }
    let best = -Infinity;
    let moveIndex = 0;
    for (const m of moves) {
      const child = makeMove(state, m);
      let score;
      if (pvsEnabled && moveIndex > 0) {
        // Principal Variation Search: after the first (most promising) move,
        // test alternatives with a null window. Re-search only when a move
        // improves alpha without already cutting off at beta.
        score = -negamax(child, depth - 1, -alpha - 1, -alpha, ply + 1);
        if (!aborted && score > alpha && score < beta) {
          score = -negamax(child, depth - 1, -beta, -alpha, ply + 1);
        }
      } else {
        score = -negamax(child, depth - 1, -beta, -alpha, ply + 1);
      }
      if (aborted) return 0;
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (alpha >= beta) {
        recordQuietCutoff(state, m, depth, ply);
        break;
      }
      moveIndex++;
    }
    return best;
  } finally {
    if (pushedKey !== null) {
      const count = pathCounts.get(pushedKey) || 0;
      if (count <= 1) pathCounts.delete(pushedKey);
      else pathCounts.set(pushedKey, count - 1);
    }
  }
}

/**
 * Searches the best move for the side to move.
 *
 * @param {object} state - core rules state (see src/chess/rules.js).
 * @param {{depth?: number, jitter?: number, nodeLimit?: number, timeLimitMs?: number,
 *          pvs?: boolean, repetitionCounts?: Record<string, number>, repetitionKeys?: string[]}} options
 *   `repetitionCounts` contains historical occurrence counts by position key.
 *   A position scores as a draw only when history plus this search line reaches
 *   the official threefold threshold. Legacy `repetitionKeys` are treated as
 *   one historical occurrence each.
 * @returns {{move: object|null, score: number, nodes: number, depth: number}}
 *   `move` is a core rules move (from/to/capture/castle/promotion...) or
 *   null when the game is over (checkmate/stalemate). `depth` is the deepest
 *   fully completed iteration.
 */
export function searchBestMove(state, options = {}) {
  const maxDepth = Math.max(1, Math.min(6, Number(options.depth) || 3));
  const jitter = Number(options.jitter) || 0;
  pvsEnabled = options.pvs !== false;
  nodeLimit = Number(options.nodeLimit) || DEFAULT_NODE_LIMIT;
  deadline = options.timeLimitMs > 0 ? Date.now() + Number(options.timeLimitMs) : Infinity;
  repetitionCounts = new Map();
  killerMoves = new Map();
  historyScores = new Map();
  if (options.repetitionCounts && typeof options.repetitionCounts === 'object' && !Array.isArray(options.repetitionCounts)) {
    for (const [key, count] of Object.entries(options.repetitionCounts)) {
      if (typeof key === 'string' && Number.isInteger(count) && count > 0) repetitionCounts.set(key, count);
    }
  } else if (Array.isArray(options.repetitionKeys)) {
    // Backward compatibility for callers using the former key-only API.
    for (const key of options.repetitionKeys) {
      if (typeof key === 'string') repetitionCounts.set(key, 1);
    }
  }
  pathCounts = new Map();
  nodeCount = 0;
  aborted = false;
  abortable = false;

  let moves = orderMoves(state, legalMoves(state));
  if (moves.length === 0) {
    return {
      move: null,
      score: isKingInCheck(state, state.turn) ? -MATE_SCORE : 0,
      nodes: nodeCount,
      depth: 0,
    };
  }

  const useRootPruning = jitter === 0;
  let result = { move: moves[0], score: -Infinity, depth: 0 };

  for (let depth = 1; depth <= maxDepth; depth++) {
    abortable = depth > 1;
    let bestMove = moves[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;
    const scored = [];

    for (const m of moves) {
      const raw = -negamax(makeMove(state, m), depth - 1, -Infinity, useRootPruning ? -alpha : Infinity, 1);
      if (aborted) break;
      scored.push({ m, raw });
      const score = jitter > 0 ? raw + (Math.random() - 0.5) * jitter : raw;
      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }
      if (useRootPruning && bestScore > alpha) alpha = bestScore;
    }
    if (aborted) break; // discard the unfinished iteration, keep the previous depth's answer

    result = { move: bestMove, score: bestScore, depth };
    if (Math.abs(bestScore) >= MATE_SCORE - 100 && useRootPruning) break; // forced mate found: deeper adds nothing
    // Search the previous best first next time: best ordering for alpha-beta.
    moves = [bestMove, ...moves.filter((m) => m !== bestMove)];
  }

  return { move: result.move, score: result.score, nodes: nodeCount, depth: result.depth };
}
