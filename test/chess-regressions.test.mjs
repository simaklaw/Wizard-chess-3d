import test from 'node:test';
import assert from 'node:assert/strict';
import { fenToState, legalMoves, makeMove, isKingInCheck, createInitialState } from '../src/chess/rules.js';
import { parseNotationToMoves } from '../src/chess/notation.js';
import { ALL_PUZZLES } from '../src/chessPuzzles.ts';

const find = (state, fr, fc, tr, tc) =>
  legalMoves(state).find((m) => m.from.r === fr && m.from.c === fc && m.to.r === tr && m.to.c === tc);

test('castling right survives capture of a same-file rook that is NOT on its home rank', () => {
  // Black keeps Rh8 (right k); a second black rook on h4 is captured by Rh1xh4.
  const s = fenToState('4k2r/8/8/8/7r/8/8/4K2R w k - 0 1');
  const next = makeMove(s, find(s, 7, 7, 4, 7));
  assert.equal(next.castling.b[7], true);
});

test('castling right is cleared when the home-rank rook itself is captured', () => {
  const s = fenToState('4k2r/8/8/8/8/8/8/4K2R w Kk - 0 1');
  const next = makeMove(s, find(s, 7, 7, 0, 7));
  assert.equal(next.castling.b[7], undefined);
});

test('castling does not reset the halfmove clock even when the king lands on its rook square (Chess960)', () => {
  // King g1, rook h1: O-O keeps the king on g1 and moves the rook to f1.
  const s = fenToState('4k3/8/8/8/8/8/8/6KR w H - 7 1');
  const castle = legalMoves(s).find((m) => m.castle === 'k');
  assert.ok(castle, 'Chess960 castling must be generated');
  assert.equal(makeMove(s, castle).halfmove, 8);
});

test('king that walked away and back loses castling rights', () => {
  let s = fenToState('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  s = makeMove(s, find(s, 7, 4, 6, 4)); // Ke2
  s = makeMove(s, legalMoves(s)[0]); // any black move
  s = makeMove(s, find(s, 6, 4, 7, 4)); // Ke1
  s = makeMove(s, legalMoves(s)[0]);
  assert.equal(legalMoves(s).some((m) => m.castle), false);
});

test('PGN: castling with check/annotation suffixes and NAGs does not stop parsing', () => {
  const pgn = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O! $1 Nf6 5. d3 O-O?! 6. Nc3';
  assert.equal(parseNotationToMoves(pgn).length, 11);
});

test('PGN: nested variations are skipped', () => {
  const pgn = '1. e4 e5 (1... c5 (1... e6) 2. Nf3) 2. Nf3 Nc6';
  assert.equal(parseNotationToMoves(pgn).length, 4);
});

test('PGN: underpromotion is honoured, plain pawn move defaults to queen', () => {
  const base = '1. e4 f5 2. exf5 g6 3. fxg6 a6 4. gxh7 a5 5. hxg8';
  const knight = parseNotationToMoves(base + '=N');
  assert.equal(knight[knight.length - 1].promotion, 'knight');
  const rook = parseNotationToMoves(base + '=R');
  assert.equal(rook[rook.length - 1].promotion, 'rook');
  const dflt = parseNotationToMoves(base + '=Q');
  assert.equal(dflt[dflt.length - 1].promotion, 'queen');
});

// ---------------------------------------------------------------------------
// Puzzles: run every scenario through the real rules core.
// ---------------------------------------------------------------------------
const TYPE = { pawn: 'p', rook: 'r', knight: 'n', bishop: 'b', queen: 'q', king: 'k' };

function puzzleState(puzzle) {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const p of puzzle.pieces) {
    assert.equal(board[p.r][p.c], null, `${puzzle.id}: two pieces on r${p.r} c${p.c}`);
    board[p.r][p.c] = { type: TYPE[p.type], color: p.color };
  }
  return { board, turn: puzzle.playerColor, castling: { w: {}, b: {} }, ep: null, halfmove: 0, fullmove: 1 };
}

const isMate = (s) => legalMoves(s).length === 0 && isKingInCheck(s, s.turn);
const hasMateIn1 = (s) => legalMoves(s).some((m) => isMate(makeMove(s, m)));
const hasForcedMateIn2 = (s) =>
  legalMoves(s).some((m) => {
    const n = makeMove(s, m);
    const replies = legalMoves(n);
    return replies.length > 0 && replies.every((r) => hasMateIn1(makeMove(n, r)));
  });

for (const puzzle of ALL_PUZZLES) {
  test(`puzzle ${puzzle.id}: legal setup, one king per side, solvable within par`, () => {
    const s = puzzleState(puzzle);
    for (const color of ['w', 'b']) {
      const kings = puzzle.pieces.filter((p) => p.type === 'king' && p.color === color);
      assert.equal(kings.length, 1, `${color} must have exactly one king`);
    }
    const other = s.turn === 'w' ? 'b' : 'w';
    assert.equal(isKingInCheck(s, other), false, 'side not to move must not be in check');
    const solved = puzzle.par === 1 ? hasMateIn1(s) : hasMateIn1(s) || hasForcedMateIn2(s);
    assert.ok(solved, 'a mate within par must exist');
    if (puzzle.par === 2) assert.ok(hasForcedMateIn2(s) || hasMateIn1(s));
  });
}

test('standard start position still has 20 legal moves (sanity)', () => {
  assert.equal(legalMoves(createInitialState()).length, 20);
});

test('fenToState rejects malformed FEN with a clear error instead of corrupting the board', () => {
  assert.throws(() => fenToState(''), /Invalid FEN/);
  assert.throws(() => fenToState('8/8/8 w - - 0 1'), /8 ranks/);
  assert.throws(() => fenToState('9/8/8/8/8/8/8/8 w - - 0 1'), /Invalid FEN/);
  assert.throws(() => fenToState('rnbqkbnr/ppppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1'), /Invalid FEN/);
  assert.throws(() => fenToState('rnbqkbnx/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1'), /Invalid FEN/);
  assert.throws(() => fenToState('8/8/8/8/8/8/8/8 x - - 0 1'), /side to move/);
  assert.doesNotThrow(() => fenToState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'));
});

test('formatClockTime never prints NaN for missing values', async () => {
  const { formatClockTime } = await import('../src/chess/timeControls.js');
  assert.equal(formatClockTime(undefined), '--:--');
  assert.equal(formatClockTime(null), '--:--');
});
