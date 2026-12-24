import { legalMoves, makeMove } from './rules.js';

/**
 * Finds legal forks (double attacks) for the side to move.
 *
 * A move qualifies only when the moved piece has legal captures against at
 * least two enemy non-king pieces. This checks real legal captures rather
 * than geometric attacks, so pinned attackers and illegal king-exposing
 * captures are excluded. Whether a fork wins material against every possible
 * reply is a separate puzzle-validation question.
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

    // Query captures for the moved piece in the resulting position.
    const captureState = { ...afterMove, turn: color };
    const captures = legalMoves(captureState).filter((candidate) =>
      candidate.from.r === move.to.r &&
      candidate.from.c === move.to.c &&
      afterMove.board[candidate.to.r][candidate.to.c]?.color === enemy &&
      afterMove.board[candidate.to.r][candidate.to.c]?.type !== 'k'
    );

    if (captures.length < 2) continue;

    const targets = captures.map((candidate) => {
      const piece = afterMove.board[candidate.to.r][candidate.to.c];
      return {
        r: candidate.to.r,
        c: candidate.to.c,
        type: piece.type,
        color: piece.color,
      };
    });

    forks.push({ move, targets });
  }

  return forks;
}

/**
 * Finds forks for which the opponent cannot save both targets with one reply.
 * After every legal reply, at least one original target must still be a legal
 * capture by the moved piece. This is a forcing-capture check, not a complete
 * material evaluation: it does not yet account for recaptures after the
 * target is taken.
 */
export function findForcingForkMoves(state, color = state.turn) {
  if (!state || color !== state.turn || (color !== 'w' && color !== 'b')) return [];

  const enemy = color === 'w' ? 'b' : 'w';
  const forcingForks = [];

  for (const fork of findForkMoves(state, color)) {
    const afterFork = makeMove(state, fork.move);
    const replies = legalMoves(afterFork);
    if (replies.length === 0) continue;

    const survivesEveryReply = replies.every((reply) => {
      const afterReply = makeMove(afterFork, reply);
      const attacker = afterReply.board[fork.move.to.r][fork.move.to.c];
      if (!attacker || attacker.color !== color) return false;

      const legalCaptures = legalMoves(afterReply);
      return fork.targets.some((target) => {
        const targetPiece = afterReply.board[target.r][target.c];
        return targetPiece?.color === enemy &&
          legalCaptures.some((candidate) =>
            candidate.from.r === fork.move.to.r &&
            candidate.from.c === fork.move.to.c &&
            candidate.to.r === target.r &&
            candidate.to.c === target.c
          );
      });
    });

    if (survivesEveryReply) forcingForks.push(fork);
  }

  return forcingForks;
}
