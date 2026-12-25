import test from 'node:test';
import assert from 'node:assert/strict';
import { createUndoAdGate } from '../src/ads/undoAdGate.js';

test('the first undo in a game requires a rewarded ad', () => {
  const gate = createUndoAdGate();
  assert.equal(gate.requiresAd(), true);
});

test('dismissing or failing a rewarded ad does not unlock undo', () => {
  const gate = createUndoAdGate();
  gate.onAdDismissed();
  gate.onAdFailed();
  assert.equal(gate.requiresAd(), true);
});

test('one completed reward unlocks all later undos in the same game', () => {
  const gate = createUndoAdGate();
  gate.onRewarded();
  assert.equal(gate.requiresAd(), false);
  assert.equal(gate.requiresAd(), false);
});

test('starting a new game requires a new rewarded ad', () => {
  const gate = createUndoAdGate();
  gate.onRewarded();
  gate.resetForNewGame();
  assert.equal(gate.requiresAd(), true);
});
