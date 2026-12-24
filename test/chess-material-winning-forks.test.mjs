import test from 'node:test';
import assert from 'node:assert/strict';
import { fenToState } from '../src/chess/rules.js';
import { findMaterialWinningForkMoves } from '../src/chess/tactics.js';

test('material-winning fork validator accepts a fork with a positive exchange after every reply', () => {
  const state = fenToState('7k/2r5/5q2/8/2P5/2N3PP/6PP/5RRK w - - 0 1');
  const forks = findMaterialWinningForkMoves(state);
  const fork = forks.find(({ move }) =>
    move.from.r === 5 && move.from.c === 2 &&
    move.to.r === 3 && move.to.c === 3
  );

  assert.ok(fork, 'Nc3-d5 must retain a profitable capture after every legal reply');
  assert.ok(fork.minMaterialGain > 0, 'the conservative material gain must be positive');
});

test('material-winning fork validator rejects a rook fork where both pawn captures lose the rook', () => {
  const state = fenToState('3b3k/2p5/4p3/5p2/8/2R5/8/7K w - - 0 1');
  const forks = findMaterialWinningForkMoves(state);

  assert.equal(forks.some(({ move }) =>
    move.from.r === 5 && move.from.c === 2 &&
    move.to.r === 3 && move.to.c === 2
  ), false, 'Rxc7 is answered by Bxc7 and Rxf5 is answered by exf5');
});
