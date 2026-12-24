import test from 'node:test';
import assert from 'node:assert/strict';
import { fenToState } from '../src/chess/rules.js';
import { findAbsolutePins } from '../src/chess/tactics.js';

test('absolute-pin detector finds a friendly knight pinned to its king by a rook', () => {
  const state = fenToState('k3r3/8/8/8/8/8/4N3/4K3 w - - 0 1');
  const pins = findAbsolutePins(state, 'w');

  assert.ok(pins.some(({ piece, pinner, king }) =>
    piece.r === 6 && piece.c === 4 && piece.type === 'n' &&
    pinner.r === 0 && pinner.c === 4 && pinner.type === 'r' &&
    king.r === 7 && king.c === 4
  ), 'Ne2 must be recognized as pinned between Re8 and Ke1');
});

test('absolute-pin detector rejects a piece when another friendly piece blocks the king ray', () => {
  const state = fenToState('k3r3/8/8/8/8/4B3/4N3/4K3 w - - 0 1');
  const pins = findAbsolutePins(state, 'w');

  assert.equal(pins.some(({ piece }) => piece.r === 6 && piece.c === 4), false,
    'Ne2 is not pinned because Be3 is the first blocker from the king');
});

test('absolute-pin detector finds diagonal pins by bishops', () => {
  const state = fenToState('7k/8/7b/8/8/8/3B4/2K5 w - - 0 1');
  const pins = findAbsolutePins(state, 'w');

  assert.ok(pins.some(({ piece, pinner }) =>
    piece.r === 6 && piece.c === 3 && piece.type === 'b' &&
    pinner.r === 2 && pinner.c === 7 && pinner.type === 'b'
  ), 'Bd2 must be recognized as pinned on the c1-h6 diagonal');
});
