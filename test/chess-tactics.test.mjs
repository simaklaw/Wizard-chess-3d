import test from 'node:test';
import assert from 'node:assert/strict';
import { fenToState } from '../src/chess/rules.js';
import { findForkMoves } from '../src/chess/tactics.js';

test('tactical oracle finds a legal knight fork that attacks two valuable pieces', () => {
  const state = fenToState('7k/2r5/5q2/8/8/2N5/8/1K6 w - - 0 1');
  const forks = findForkMoves(state, 'w');
  const fork = forks.find(({ move }) =>
    move.from.r === 5 && move.from.c === 2 &&
    move.to.r === 3 && move.to.c === 3
  );

  assert.ok(fork, 'Nc3-d5 must be recognized as a fork');
  assert.deepEqual(
    fork.targets.map(({ type, color }) => ({ type, color })).sort((a, b) => a.type.localeCompare(b.type)),
    [{ type: 'q', color: 'b' }, { type: 'r', color: 'b' }]
  );
});

test('tactical oracle does not call a move a fork when it attacks only one enemy piece', () => {
  const state = fenToState('7k/8/5q2/8/8/2N5/8/1K6 w - - 0 1');
  const forks = findForkMoves(state, 'w');
  assert.equal(forks.length, 0);
});
