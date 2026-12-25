/**
 * One rewarded ad unlocks undo for the remainder of the current game.
 * Only the SDK's onRewarded callback grants the entitlement; dismissal or
 * load/show failures must never count as a completed reward.
 */
export function createUndoAdGate() {
  let rewardedThisGame = false;

  return {
    requiresAd() {
      return !rewardedThisGame;
    },
    onRewarded() {
      rewardedThisGame = true;
    },
    onAdDismissed() {
      // Dismissal alone is not a reward.
    },
    onAdFailed() {
      // A failed ad must not grant an undo.
    },
    resetForNewGame() {
      rewardedThisGame = false;
    }
  };
}
