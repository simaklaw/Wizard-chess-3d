import test from 'node:test';
import assert from 'node:assert/strict';
import { fenToState } from '../src/chess/rules.js';
import { findRelativePins } from '../src/chess/tactics.js';

test('relative-pin detector finds an enemy knight shielding its queen from a rook', () => {
  const state = fenToState('q6k/8/8/8/n7/8/8/R6K w - - 0 1');
  const pins = findRelativePins(state, 'w');

  assert.ok(pins.some(({ piece, pinner, target }) =>
    piece.r === 4 && piece.c === 0 && piece.type === 'n' &&
    pinner.r === 7 && pinner.c === 0 && pinner.type === 'r' &&
    target.r === 0 && target.c === 0 && target.type === 'q'
  ), 'Na4 must be recognized as shielding Qa8 from Ra1');
});

test('relative-pin detector rejects a line whose target is not more valuable than the blocker', () => {
  const state = fenToState('b6k/8/8/8/n7/8/8/R6K w - - 0 1');
  const pins = findRelativePins(state, 'w');

  assert.equal(pins.some(({ piece }) =>
    piece.r === 4 && piece.c === 0 && piece.type === 'n'
  ), false, 'A knight is not relatively pinned to an equal-value bishop');
});

test('relative-pin detector rejects a defended rook when the pinner is exchanged for it', () => {
  const state = fenToState('r6k/1b6/8/8/n7/8/8/R6K w - - 0 1');
  const pins = findRelativePins(state, 'w');

  assert.equal(pins.some(({ piece, target }) =>
    piece.r === 4 && piece.c === 0 && piece.type === 'n' &&
    target.r === 0 && target.c === 0 && target.type === 'r'
  ), false, 'Rxa8 is met by Bxa8, so the exchange does not win material');
});

test('relative-pin detector keeps a profitable queen win after the pinner is recaptured', () => {
  const state = fenToState('q7/1b5k/8/8/n7/8/7K/R7 w - - 0 1');
  const pins = findRelativePins(state, 'w');
  const pin = pins.find(({ piece, pinner, target }) =>
    piece.r === 4 && piece.c === 0 && piece.type === 'n' &&
    pinner.r === 7 && pinner.c === 0 && pinner.type === 'r' &&
    target.r === 0 && target.c === 0 && target.type === 'q'
  );

  assert.ok(pin, 'Na4 should be recognized as shielding Qa8 from Ra1');
  assert.equal(pin.minMaterialGain, 4, 'Rxa8 Bxa8 wins a queen for a rook');
});
