import { legalMoves, makeMove } from './rules.js';

/**
 * Finds forcing forks for the side to move.
 *
 * A move qualifies only when the moved piece has legal captures against at
 * least two enemy non-king pieces, and every legal opponent reply leaves at
 * least one of those original targets legally capturable by that same piece.
 * This deliberately favors verified, persistent double attacks over merely
 * geometric attacks that a pinned piece could not execute.
 */
export function findForkMoves(state, color = state.turn) {
  if (!state || color !== state.turn || (color !== 'w' && color !== 'b')) return [];

  const enemy = color === 'w' ? 'b' : 'w';
  const forks = [];

  for (const move of legalMoves(state)) {
    const movedPiece = state.board[move.from.r][move.from.c];
    if (!movedPiece || movedPiece.color !== color) continue;

    const afterMove = makeMove(state, move);
    const attacker = afterMove.board[move.to.r][move.to.c];
    if (!attacker || attacker.color !== color) continue;

    // Switch to the attacking side only for a hypothetical capture query.
    const captureState = { ...afterMove, turn: color };
    const captures = legalMoves(captureState).filter((candidate) =>
      candidate.from.r === move.to.r &&
      candidate.from.c === move.to.c &&
      afterMove.board[candidate.to.r][candidate.to.c]?.color === enemy &&
      afterMove.board[candidate.to.r][candidate.to.c]?.type !== 'k'
    );

    const targets = captures.map((candidate) => {
      const piece = afterMove.board[candidate.to.r][candidate.to.c];
      return {
        r: candidate.to.r,
        c: candidate.to.c,
        type: piece.type,
        color: piece.color,
      };
    });
    if (targets.length < 2) continue;

    const replies = legalMoves(afterMove);
    if (replies.length === 0) continue;

    const survivesEveryReply = replies.every((reply) => {
      const afterReply = makeMove(afterMove, reply);
      const currentAttacker = afterReply.board[move.to.r][move.to.c];
      if (!currentAttacker || currentAttacker.color !== color) return false;

      const availableCaptures = legalMoves(afterReply);
      return targets.some((target) => {
        const targetPiece = afterReply.board[target.r][target.c];
        return targetPiece?.color === enemy &&
          targetPiece.type !== 'k' &&
          availableCaptures.some((candidate) =>
            candidate.from.r === move.to.r &&
            candidate.from.c === move.to.c &&
            candidate.to.r === target.r &&
            candidate.to.c === target.c
          );
      });
    });

    if (survivesEveryReply) {
      forks.push({ move, targets });
    }
  }

  return forks;
}
