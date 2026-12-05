import test from 'node:test';
import assert from 'node:assert/strict';
import { compactSnapshot, normalizeSnapshot } from '../src/chess/snapshot.js';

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
