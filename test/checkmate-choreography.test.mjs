import test from 'node:test';
import assert from 'node:assert/strict';
import { createCheckmateAttackPlan } from '../src/chess/checkmateChoreography.js';

test('checkmate attacker approaches without crossing the defeated king', () => {
  const plan = createCheckmateAttackPlan(
    { x: 0, z: 0 },
    { x: -0.68, z: 0 },
    0.36
  );

  assert.ok(plan);
  assert.deepEqual(plan.direction, { x: 1, z: 0 });
  assert.deepEqual(plan.standoff, { x: -0.36, z: 0 });
  assert.equal(plan.initialDistance, 0.68);
  assert.equal(plan.standoffDistance, 0.36);
  assert.ok(plan.standoffDistance >= 0.318, 'stone pedestals must retain the validated minimum board-plane clearance');
});

test('adjacent checkmating pieces never lunge their model centres into the king', () => {
  const plan = createCheckmateAttackPlan(
    { x: 0, z: 0 },
    { x: -0.34, z: 0 },
    0.36
  );

  assert.ok(plan);
  assert.deepEqual(plan.standoff, { x: -0.34, z: 0 });
  assert.equal(plan.standoffDistance, 0.34);
  assert.ok(plan.standoffDistance >= 0.318);
});

test('checkmate approach path keeps a non-increasing but safe gap to the king', () => {
  const king = { x: 0.4, z: -0.2 };
  const attacker = { x: -0.8, z: 0.7 };
  const plan = createCheckmateAttackPlan(king, attacker, 0.36);
  assert.ok(plan);
  const samples = Array.from({ length: 21 }, (_, i) => {
    const u = i / 20;
    const x = attacker.x + (plan.standoff.x - attacker.x) * u;
    const z = attacker.z + (plan.standoff.z - attacker.z) * u;
    return Math.hypot(king.x - x, king.z - z);
  });
  assert.ok(samples.every((distance) => distance >= 0.359999));
  assert.ok(samples.every((distance, i) => i === 0 || distance <= samples[i - 1] + 1e-9));
});

test('invalid or coincident checkmate positions return no attack plan', () => {
  assert.equal(createCheckmateAttackPlan(null, { x: 1, z: 1 }), null);
  assert.equal(createCheckmateAttackPlan({ x: 0, z: 0 }, { x: 0, z: 0 }), null);
  assert.equal(createCheckmateAttackPlan({ x: NaN, z: 0 }, { x: 1, z: 1 }), null);
});
