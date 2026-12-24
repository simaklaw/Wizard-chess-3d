import test from 'node:test';
import assert from 'node:assert/strict';
import { fenToState } from '../src/chess/rules.js';
import { findMaterialWinningForkMoves } from '../src/chess/tactics.js';

test('material-winning fork validator accepts a fork with an undefended profitable capture', () => {
  const state = fenToState('7k/2r5/5q2/8/2P5/2N3PP/6PP/5RRK w - - 0 1');
  const forks = findMaterialWinningForkMoves(state);

  assert.ok(forks.some(({ move }) =>
    move.from.r === 5 && move.from.c === 2 &&
    move.to.r === 3 && move.to.c === 3
  ), 'Nc3-d5 must retain a profitable capture after every legal reply');
});

test('material-winning fork validator rejects a target capture that loses the attacker to a pawn', () => {
  const state = fenToState('7k/2r1p3/5q2/8/2P5/2N3PP/6PP/5RRK w - - 0 1');
  const forks = findMaterialWinningForkMoves(state);

  assert.equal(forks.some(({ move }) =>
    move.from.r === 5 && move.from.c === 2 &&
    move.to.r === 3 && move.to.c === 3
  ), false, 'Nxf6 is answered by exf6, so the queen is not won for free');
});
