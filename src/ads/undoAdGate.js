/**
 * Every undo action on Android requires its own completed rewarded ad.
 * Only the SDK's onRewarded callback permits the current undo; it never
 * unlocks subsequent undo actions. Dismissal or failures grant nothing.
 */
export function createUndoAdGate() {
  return {
    requiresAd() {
      return true;
    },
    onRewarded() {
      // A reward authorizes only the undo currently awaiting this callback.
    },
    onAdDismissed() {
      // Dismissal alone is not a reward.
    },
    onAdFailed() {
      // A failed ad must not grant an undo.
    },
    resetForNewGame() {
      // The per-undo requirement is unchanged when a new game starts.
    }
  };
}
