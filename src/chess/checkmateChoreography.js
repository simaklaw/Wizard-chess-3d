/**
 * Plan a checkmate strike that stops outside the defeated king's stone base.
 * The attacker may approach the king, but its model origin never crosses the
 * configured board-plane clearance. A one-square adjacent attacker remains
 * exactly where it is rather than being pushed through the king.
 */
export function createCheckmateAttackPlan(king, attacker, safeDistance = 0.36) {
  const validPoint = (point) =>
    point && Number.isFinite(point.x) && Number.isFinite(point.z);
  if (!validPoint(king) || !validPoint(attacker)) return null;

  const dx = king.x - attacker.x;
  const dz = king.z - attacker.z;
  const initialDistance = Math.hypot(dx, dz);
  if (!Number.isFinite(initialDistance) || initialDistance < 0.001) return null;

  const directionX = dx / initialDistance;
  const directionZ = dz / initialDistance;
  const clearance = Number.isFinite(safeDistance) && safeDistance > 0
    ? safeDistance
    : 0.36;
  const standoffDistance = Math.min(initialDistance, clearance);
  const round = (value) => Number(value.toFixed(6));

  return {
    direction: { x: round(directionX), z: round(directionZ) },
    standoff: {
      x: round(king.x - directionX * standoffDistance),
      z: round(king.z - directionZ * standoffDistance)
    },
    initialDistance: round(initialDistance),
    standoffDistance: round(standoffDistance)
  };
}
