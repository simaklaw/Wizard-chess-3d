import test from 'node:test';
import assert from 'node:assert/strict';
import { createUndoAdGate } from '../src/ads/undoAdGate.js';

test('every undo attempt requires its own rewarded ad', () => {
  const gate = createUndoAdGate();
  assert.equal(gate.requiresAd(), true);
  gate.onRewarded();
  assert.equal(gate.requiresAd(), true);
  gate.onRewarded();
  assert.equal(gate.requiresAd(), true);
});

test('dismissing or failing a rewarded ad never authorizes an undo', () => {
  const gate = createUndoAdGate();
  gate.onAdDismissed();
  assert.equal(gate.requiresAd(), true);
  gate.onAdFailed();
  assert.equal(gate.requiresAd(), true);
});

test('starting a new game still requires a rewarded ad for its first undo', () => {
  const gate = createUndoAdGate();
  gate.onRewarded();
  gate.resetForNewGame();
  assert.equal(gate.requiresAd(), true);
});
