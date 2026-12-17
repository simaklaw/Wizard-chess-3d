import test from 'node:test';
import assert from 'node:assert/strict';
import { compactSnapshot, normalizeSnapshot, normalizeHistorySnapshotAfter } from '../src/chess/snapshot.js';

function startCells() {
  const back = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
  const cells = Array.from({ length: 8 }, () => Array(8).fill(null));
  back.forEach((t, c) => {
    cells[0][c] = { type: t, color: 'b', hasMoved: false };
    cells[7][c] = { type: t, color: 'w', hasMoved: false };
  });
  for (let c = 0; c < 8; c++) {
    cells[1][c] = { type: 'pawn', color: 'b', hasMoved: false };
    cells[6][c] = { type: 'pawn', color: 'w', hasMoved: c === 4 };
  }
  return cells;
}
const snap = (over = {}) => ({
  currentTurn: 'w', gameOver: false, capturedByWhite: 0, capturedByBlack: 0,
  enPassantTarget: null, cells: startCells(), clockWhiteSeconds: 300, clockBlackSeconds: 299.5, ...over
});

test('compact round-trip preserves pieces, hasMoved and clocks', () => {
  const original = snap();
  const compact = compactSnapshot(original);
  assert.equal(typeof compact.cells, 'string');
  assert.equal(compact.cells.length, 128);
  const back = normalizeSnapshot(JSON.parse(JSON.stringify(compact)));
  assert.deepEqual(back.cells, original.cells);
  assert.equal(back.clockBlackSeconds, 299.5);
});

test('compact format is much smaller than the legacy object format', () => {
  const legacy = JSON.stringify(snap()).length;
  const compact = JSON.stringify(compactSnapshot(snap())).length;
  assert.ok(compact * 5 < legacy, `compact ${compact} vs legacy ${legacy}`);
});

test('legacy (array of objects) snapshots are still accepted', () => {
  const back = normalizeSnapshot(JSON.parse(JSON.stringify(snap())));
  assert.ok(back);
  assert.equal(back.cells[7][4].type, 'king');
});

test('corrupt snapshots are rejected, never half-applied', () => {
  const bad = [
    null, 'x', {}, snap({ currentTurn: 'x' }),
    snap({ cells: [[]] }),
    snap({ cells: 'nope' }),
    compactSnapshot(snap({ cells: startCells().map((r) => r.map(() => null)) })), // no kings
    { ...snap(), cells: startCells().map((r, i) => (i === 3 ? r.map(() => ({ type: 'dragon', color: 'w' })) : r)) },
    snap({ enPassantTarget: { r: 99, c: 0, pawnR: 0, pawnC: 0, color: 'w' } }),
  ];
  for (const b of bad) assert.equal(normalizeSnapshot(b), null, JSON.stringify(b).slice(0, 80));
});

test('hostile values are coerced to safe defaults', () => {
  const back = normalizeSnapshot(snap({ capturedByWhite: -5, clockWhiteSeconds: Infinity, gameOver: 'yes' }));
  assert.equal(back.capturedByWhite, 0);
  assert.equal(back.clockWhiteSeconds, undefined);
  assert.equal(back.gameOver, true);
});


function enPassantSnapshot(color) {
  const cells = startCells();
  const white = color === 'w';
  const pawnR = white ? 4 : 3;
  const targetR = white ? 5 : 2;
  const sourceR = white ? 6 : 1;
  cells[sourceR][4] = null;
  cells[pawnR][4] = { type: 'pawn', color, hasMoved: true };
  return snap({
    currentTurn: white ? 'b' : 'w',
    cells,
    enPassantTarget: { r: targetR, c: 4, pawnR, pawnC: 4, color }
  });
}

test('valid en-passant snapshots survive compact and legacy round-trips for both colours', () => {
  for (const color of ['w', 'b']) {
    const original = enPassantSnapshot(color);
    const legacy = normalizeSnapshot(JSON.parse(JSON.stringify(original)));
    const compact = normalizeSnapshot(JSON.parse(JSON.stringify(compactSnapshot(original))));
    assert.ok(legacy, `legacy ${color} en-passant snapshot should be accepted`);
    assert.ok(compact, `compact ${color} en-passant snapshot should be accepted`);
    assert.deepEqual(legacy.enPassantTarget, original.enPassantTarget);
    assert.deepEqual(compact.enPassantTarget, original.enPassantTarget);
  }
});

test('snapshots reject en-passant targets that disagree with board state or side to move', () => {
  const valid = enPassantSnapshot('w');
  const clone = () => JSON.parse(JSON.stringify(valid));
  const missingPawn = clone();
  missingPawn.cells[4][4] = null;
  const wrongPawnColor = clone();
  wrongPawnColor.cells[4][4].color = 'b';
  const occupiedTarget = clone();
  occupiedTarget.cells[5][4] = { type: 'knight', color: 'b', hasMoved: true };
  const wrongTargetRank = clone();
  wrongTargetRank.enPassantTarget.r = 4;
  const wrongPawnFile = clone();
  wrongPawnFile.enPassantTarget.pawnC = 3;
  const wrongSideToMove = clone();
  wrongSideToMove.currentTurn = 'w';
  const occupiedStartSquare = clone();
  occupiedStartSquare.cells[6][4] = { type: 'pawn', color: 'w', hasMoved: false };

  for (const candidate of [
    missingPawn, wrongPawnColor, occupiedTarget, wrongTargetRank,
    wrongPawnFile, wrongSideToMove, occupiedStartSquare
  ]) {
    assert.equal(normalizeSnapshot(candidate), null, 'inconsistent en-passant state must be rejected');
  }
});


test('legacy history snapshots migrate the mover side-to-move to the opponent', () => {
  for (const color of ['w', 'b']) {
    const before = snap({ currentTurn: color });
    const correctAfter = enPassantSnapshot(color);
    const staleAfter = { ...correctAfter, currentTurn: color };
    const migrated = normalizeHistorySnapshotAfter(staleAfter, before);
    assert.ok(migrated, `legacy ${color} after-snapshot should be migrated`);
    assert.equal(migrated.currentTurn, color === 'w' ? 'b' : 'w');
  }
});

test('already-correct history snapshots keep their side-to-move', () => {
  const before = enPassantSnapshot('w');
  const after = {
    ...before,
    currentTurn: 'w',
    enPassantTarget: null
  };
  const migrated = normalizeHistorySnapshotAfter(after, before);
  assert.ok(migrated);
  assert.equal(migrated.currentTurn, 'w');
});

test('legacy pawn-double-step snapshots migrate before en-passant validation', () => {
  const before = snap({ currentTurn: 'w' });
  const staleAfter = { ...enPassantSnapshot('w'), currentTurn: 'w' };
  const migrated = normalizeHistorySnapshotAfter(staleAfter, before);
  assert.ok(migrated);
  assert.equal(migrated.currentTurn, 'b');
  assert.deepEqual(migrated.enPassantTarget, enPassantSnapshot('w').enPassantTarget);
});
