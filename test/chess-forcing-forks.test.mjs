import test from 'node:test';
import assert from 'node:assert/strict';
import { fenToState } from '../src/chess/rules.js';
import { findForcingForkMoves } from '../src/chess/tactics.js';

test('forcing-fork validator confirms a fork when every reply leaves a target capturable', () => {
  const state = fenToState('5k2/4r3/5q2/8/8/2N5/7P/5RK1 w - - 0 1');
  const forks = findForcingForkMoves(state);
  assert.ok(forks.some(({ move }) =>
    move.from.r === 5 && move.from.c === 2 &&
    move.to.r === 3 && move.to.c === 3
  ));
});

test('forcing-fork validator rejects a fork when a pawn can simply capture the attacker', () => {
  const state = fenToState('5k2/4r3/4pq2/8/8/2N5/7P/5RK1 w - - 0 1');
  const forks = findForcingForkMoves(state);
  assert.equal(forks.some(({ move }) =>
    move.from.r === 5 && move.from.c === 2 &&
    move.to.r === 3 && move.to.c === 3
  ), false);
});
