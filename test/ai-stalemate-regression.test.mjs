import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fenToState, legalMoves, isKingInCheck } from '../src/chess/rules.js';
import { searchQuiescence } from '../src/chess/aiSearch.js';

test('quiescence scores stalemate as a draw, not as a material win', () => {
  // Black king h8 has no legal move, but is not in check.
  // White Kf7 + Qg6 cover every escape square.
  const stalemate = fenToState('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1');
  assert.equal(isKingInCheck(stalemate, 'b'), false);
  assert.equal(legalMoves(stalemate).length, 0);
  const result = searchQuiescence(stalemate);
  assert.equal(result.score, 0, 'stalemate must be scored as a draw');
});
