/**
 * Regression tests for the pure AI search (src/chess/aiSearch.js).
 * Run: npm test
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fenToState } from '../src/chess/rules.js';
import {
  searchBestMove,
  searchQuiescence,
  orderMoves,
  moveOrderScore,
  MATE_SCORE,
} from '../src/chess/aiSearch.js';

test('finds mate in one (back-rank mate)', () => {
  // White Re1 -> Re8 is checkmate against the boxed-in black king.
  const state = fenToState('6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1');
  const { move, score } = searchBestMove(state, { depth: 2 });
  assert.ok(move, 'search must return a move');
  assert.equal(move.from.r, 7);
  assert.equal(move.from.c, 4);
  assert.equal(move.to.r, 0);
  assert.equal(move.to.c, 4);
  assert.ok(score > MATE_SCORE - 100, `mate score expected, got ${score}`);
});

test('quiescence avoids the poisoned pawn (no horizon blunder)', () => {
  // Qxd5?? loses the queen to exd5. A depth-1 search without quiescence
  // would happily grab the pawn; with quiescence it must not.
  const state = fenToState('k7/8/4p3/3p4/8/8/8/3QK3 w - - 0 1');
  const { move, score } = searchBestMove(state, { depth: 1 });
  assert.ok(move, 'search must return a move');
  const isQueenTakesPawn = move.from.r === 7 && move.from.c === 3 && move.to.r === 3 && move.to.c === 3;
  assert.ok(!isQueenTakesPawn, 'AI must not grab the poisoned pawn');
  assert.ok(score > -50, `evaluation must not collapse, got ${score}`);
});

test('MVV-LVA orders captures before quiet moves, big victims first', () => {
  // White queen d1 can take the knight on d7; white rook a1 can take the
  // pawn on a7. Queen-takes-knight must sort before rook-takes-pawn.
  const state = fenToState('3n3k/p7/8/8/8/8/8/R2QK3 w - - 0 1');
  const moves = orderMoves(state, [
    { from: { r: 7, c: 0 }, to: { r: 6, c: 0 }, capture: true, isEnPassant: false, castle: null, promotion: null },
    { from: { r: 7, c: 3 }, to: { r: 0, c: 3 }, capture: true, isEnPassant: false, castle: null, promotion: null },
    { from: { r: 7, c: 3 }, to: { r: 4, c: 3 }, capture: false, isEnPassant: false, castle: null, promotion: null },
  ]);
  assert.equal(moves[0].from.c, 3, 'queen capture sorts first');
  assert.equal(moves[0].to.r, 0, 'queen takes knight (not a quiet move)');
  assert.ok(
    moveOrderScore(state, { from: { r: 7, c: 3 }, to: { r: 0, c: 3 } }) >
    moveOrderScore(state, { from: { r: 7, c: 0 }, to: { r: 6, c: 0 } }),
    'knight victim outranks pawn victim'
  );
});

test('search from the initial position returns a legal move and respects the node budget', () => {
  const state = fenToState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const started = Date.now();
  const { move, nodes } = searchBestMove(state, { depth: 3 });
  const elapsed = Date.now() - started;
  assert.ok(move, 'search must return a move');
  assert.ok(
    move.from.r === 6 || move.from.r === 7,
    'white moves a piece from ranks 1-2'
  );
  assert.ok(nodes > 0, 'node counter must be reported');
  assert.ok(elapsed < 10000, `depth-3 search must stay fast, took ${elapsed}ms`);
});

test('node limit keeps the search bounded and still returns a move', () => {
  const state = fenToState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const { move, nodes } = searchBestMove(state, { depth: 4, nodeLimit: 2000 });
  assert.ok(move, 'search must degrade gracefully under a node cap');
  assert.ok(nodes <= 2500, `node budget must be respected, got ${nodes}`);
});

// Regression: negamax used to cut off at depth 0 BEFORE detecting mate, so at
// depths 1-3 the AI could not see a quiet-move mate-in-1 against itself.
import { legalMoves as rulesLegalMoves, makeMove as rulesMakeMove, isKingInCheck as rulesIsKingInCheck } from '../src/chess/rules.js';
const searchBest = searchBestMove;

const mateIn1Exists = (s) =>
  rulesLegalMoves(s).some((m) => {
    const n = rulesMakeMove(s, m);
    return rulesLegalMoves(n).length === 0 && rulesIsKingInCheck(n, n.turn);
  });

for (const depth of [2, 3]) {
  test(`AI depth ${depth} avoids walking into a back-rank mate-in-1`, () => {
    // Black king g8 with f7,g7,h7 pawns; white Ra1 threatens Ra8#.
    const s = fenToState('6k1/5ppp/8/8/8/8/8/R3K3 b - - 0 1');
    const { move } = searchBest(s, { depth, jitter: 0 });
    assert.ok(move, 'a move must be returned');
    assert.equal(mateIn1Exists(rulesMakeMove(s, move)), false, 'chosen move must not allow mate in 1');
  });
}

test('negamax gives checkmate precedence over the fifty-move draw', () => {
  // Ra8# is the 100th halfmove; the search must report mate, not a draw.
  const s = fenToState('6k1/5ppp/8/8/8/8/8/R3K3 w - - 99 1');
  const { move, score } = searchBestMove(s, { depth: 1, jitter: 0 });
  assert.ok(move, 'a move must be returned');
  const next = rulesMakeMove(s, move);
  assert.equal(rulesIsKingInCheck(next, next.turn), true);
  assert.equal(rulesLegalMoves(next).length, 0);
  assert.ok(score > 90000, `checkmate must beat a fifty-move draw, got ${score}`);
});

test('AI depth 1 finds its own mate-in-1 (check extension at the horizon)', () => {
  // White to move: Ra8# is mate.
  const s = fenToState('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1');
  const { move, score } = searchBest(s, { depth: 1, jitter: 0 });
  const next = rulesMakeMove(s, move);
  assert.ok(rulesLegalMoves(next).length === 0 && rulesIsKingInCheck(next, next.turn));
  // Before the fix the horizon returned a static eval (~190) instead of a mate score.
  assert.ok(score > 90000, 'mate must be scored as a mate, got ' + score);
});

// ---------------------------------------------------------------------------
// Iterative deepening, budgets and repetition awareness
// ---------------------------------------------------------------------------
import { positionKey as _posKey, makeMove as _mk, legalMoves } from '../src/chess/rules.js';

test('iterative deepening reports the deepest completed depth and a legal move', () => {
  const s = fenToState('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3');
  const r = searchBestMove(s, { depth: 3, jitter: 0 });
  assert.equal(r.depth, 3);
  assert.ok(legalMoves(s).some((m) => m === r.move || (m.from.r === r.move.from.r && m.from.c === r.move.from.c && m.to.r === r.move.to.r && m.to.c === r.move.to.c)));
});

test('a tiny node budget never yields garbage: depth 1 always completes', () => {
  const s = fenToState('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3');
  const r = searchBestMove(s, { depth: 5, jitter: 0, nodeLimit: 50 });
  assert.ok(r.move, 'a move must be returned');
  assert.ok(r.depth >= 1 && r.depth < 5);
});

test('time limit stops a deep search quickly', () => {
  const s = fenToState('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3');
  const t0 = Date.now();
  const r = searchBestMove(s, { depth: 6, jitter: 0, nodeLimit: 1e9, timeLimitMs: 150 });
  assert.ok(Date.now() - t0 < 1500, 'search must respect the wall-clock budget');
  assert.ok(r.move);
});

test('AI treats a position as drawn only on its third occurrence', () => {
  const s = fenToState('k7/8/8/8/8/8/8/KQ6 w - - 0 1');
  const first = searchBestMove(s, { depth: 2, jitter: 0 });
  const repeatedKey = _posKey(_mk(s, first.move));

  const seenOnce = searchBestMove(s, {
    depth: 2, jitter: 0, repetitionCounts: { [repeatedKey]: 1 }
  });
  assert.deepEqual(
    { f: seenOnce.move.from, t: seenOnce.move.to },
    { f: first.move.from, t: first.move.to },
    'one earlier occurrence must not be mis-scored as a draw'
  );

  const seenTwice = searchBestMove(s, {
    depth: 2, jitter: 0, repetitionCounts: { [repeatedKey]: 2 }
  });
  assert.notDeepEqual(
    { f: seenTwice.move.from, t: seenTwice.move.to },
    { f: first.move.from, t: first.move.to },
    'the AI must avoid a move that would create the third occurrence when it has a winning alternative'
  );
  assert.ok(
    seenTwice.score > 0,
    'the AI should keep the winning evaluation instead of treating the whole position as an automatic draw'
  );
});


test('quiescence searches quiet evasions when a tactical capture gives check', () => {
  // Black's bishop has just captured on c3 and checks the white king on e1.
  // White has quiet king/rook evasions; quiescence must not stand pat or
  // restrict the response list to captures.
  const checked = fenToState('k7/8/8/8/8/2b5/8/R3K3 w - - 0 1');
  assert.equal(rulesIsKingInCheck(checked, 'w'), true);
  const result = searchQuiescence(checked);
  assert.ok(result.nodes > 1, 'quiescence must search at least one evasion');
  assert.ok(Number.isFinite(result.score), 'quiescence must return a finite evaluation');
});

test('quiescence honors the fifty-move draw after a quiet check evasion', () => {
  // A quiet legal evasion from halfmove 99 reaches the draw threshold.
  // The checked position has quiet evasions, so this path is handled inside
  // quiescence rather than returning through negamax.
  const checked = fenToState('k7/8/8/8/8/2b5/8/R3K3 w - - 99 1');
  assert.equal(rulesIsKingInCheck(checked, 'w'), true);
  const result = searchQuiescence(checked);
  assert.ok(result.score === 0, 'the fifty-move threshold must score as a draw');
});

test('quiescence gives checkmate precedence over the fifty-move draw', () => {
  const mate = fenToState('k7/1Q6/2K5/8/8/8/8/8 b - - 100 1');
  assert.equal(rulesIsKingInCheck(mate, 'b'), true);
  assert.equal(legalMoves(mate).length, 0);
  const result = searchQuiescence(mate);
  assert.equal(result.score, -MATE_SCORE);
});

test('quiescence recognizes checkmate instead of evaluating a checked king', () => {
  // Black king a8 is boxed in by its own corner and checked by Qb7, protected
  // by Kc6. There are no legal evasions.
  const mate = fenToState('k7/1Q6/2K5/8/8/8/8/8 b - - 0 1');
  assert.equal(rulesIsKingInCheck(mate, 'b'), true);
  assert.equal(legalMoves(mate).length, 0);
  const result = searchQuiescence(mate);
  assert.equal(result.score, -MATE_SCORE);
  assert.equal(result.nodes, 1);
});


test('PVS preserves the full-window result while reducing search nodes', () => {
  const state = fenToState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const reference = searchBestMove(state, { depth: 4, jitter: 0, pvs: false });
  const optimized = searchBestMove(state, { depth: 4, jitter: 0, pvs: true });

  const toUci = (move) => 'abcdefgh'[move.from.c] + String(8 - move.from.r) +
    'abcdefgh'[move.to.c] + String(8 - move.to.r) + (move.promotion || '');

  assert.equal(optimized.depth, reference.depth, 'both searches must complete the same depth');
  assert.equal(toUci(optimized.move), toUci(reference.move), 'PVS must preserve the selected best move');
  assert.equal(optimized.score, reference.score, 'PVS must preserve the evaluated score');
  assert.ok(
    optimized.nodes < reference.nodes,
    `PVS should visit fewer nodes (${optimized.nodes} optimized vs ${reference.nodes} reference)`
  );
});


test('quiescence scores the fifty-move draw before the repeated-check safety cap', () => {
  // Start in check at the 100-halfmove threshold and simulate a bounded
  // checking sequence. The terminal-position check must still take precedence,
  // but a non-mated checked side is entitled to claim the draw.
  const checked = fenToState('k7/8/8/8/8/2b5/8/R3K3 w - - 100 1');
  assert.equal(rulesIsKingInCheck(checked, 'w'), true);
  assert.ok(legalMoves(checked).length > 0);
  const result = searchQuiescence(checked, { checkExtensions: 4 });
  assert.equal(result.score, 0, 'fifty-move draw must not be bypassed by the check-extension cap');
});


// ---------------------------------------------------------------------------
// Queen/rook endgame conversion safety: do not throw away a won ending by
// choosing an immediate stalemate. These tests deliberately avoid asserting a
// single best move; many moves preserve the win.
// ---------------------------------------------------------------------------
for (const ending of [
  {
    name: 'KQK',
    fen: 'k7/8/2K5/8/3Q4/8/8/8 w - - 0 1',
    depth: 4,
  },
  {
    name: 'KRK',
    fen: 'k7/8/2K5/8/3R4/8/8/8 w - - 0 1',
    depth: 4,
  },
]) {
  test(`${ending.name} search keeps a legal winning move and avoids immediate stalemate`, () => {
    const state = fenToState(ending.fen);
    const result = searchBest(state, { depth: ending.depth, jitter: 0 });
    assert.ok(result.move, 'a legal move must be returned');
    assert.ok(result.score > 0, 'the materially won ending must remain evaluated as winning');

    const legal = rulesLegalMoves(state);
    assert.ok(
      legal.some((move) =>
        move.from.r === result.move.from.r &&
        move.from.c === result.move.from.c &&
        move.to.r === result.move.to.r &&
        move.to.c === result.move.to.c &&
        (move.promotion || null) === (result.move.promotion || null)
      ),
      'the selected move must belong to the rules engine legal-move list'
    );

    const next = rulesMakeMove(state, result.move);
    const replies = rulesLegalMoves(next);
    assert.ok(
      replies.length > 0 || rulesIsKingInCheck(next, next.turn),
      'the selected move must not immediately stalemate the lone king'
    );
  });
}
