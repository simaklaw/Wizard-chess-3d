import { findKing, legalMoves, makeMove } from './rules.js';

const PIECE_VALUES = Object.freeze({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 });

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

/**
 * Finds forcing forks that guarantee a positive immediate material exchange.
 *
 * For every legal opponent reply, at least one original target must remain
 * capturable for a positive net gain. The estimate subtracts the moved
 * attacker's value if the opponent has a legal immediate recapture on the
 * capture square. The returned minMaterialGain is the worst-case gain across
 * the opponent's replies. This is a conservative one-recapture check, not a
 * full search of later tactical continuations.
 */
export function findMaterialWinningForkMoves(state, color = state.turn) {
  if (!state || color !== state.turn || (color !== 'w' && color !== 'b')) return [];

  const enemy = color === 'w' ? 'b' : 'w';
  const materialWinningForks = [];

  for (const fork of findForcingForkMoves(state, color)) {
    const afterFork = makeMove(state, fork.move);
    const replies = legalMoves(afterFork);
    if (replies.length === 0) continue;

    let minimumGain = Infinity;
    let winsAgainstEveryReply = true;

    for (const reply of replies) {
      const afterReply = makeMove(afterFork, reply);
      const attacker = afterReply.board[fork.move.to.r][fork.move.to.c];
      if (!attacker || attacker.color !== color) {
        winsAgainstEveryReply = false;
        break;
      }

      let bestGain = 0;
      for (const target of fork.targets) {
        const targetPiece = afterReply.board[target.r][target.c];
        if (!targetPiece || targetPiece.color !== enemy || targetPiece.type === 'k') continue;

        const capture = legalMoves(afterReply).find((candidate) =>
          candidate.from.r === fork.move.to.r &&
          candidate.from.c === fork.move.to.c &&
          candidate.to.r === target.r &&
          candidate.to.c === target.c
        );
        if (!capture) continue;

        const afterCapture = makeMove(afterReply, capture);
        const recaptured = legalMoves(afterCapture).some((candidate) =>
          candidate.to.r === fork.move.to.r &&
          candidate.to.c === fork.move.to.c
        );
        const gain = (PIECE_VALUES[targetPiece.type] || 0) -
          (recaptured ? (PIECE_VALUES[attacker.type] || 0) : 0);
        if (gain > bestGain) bestGain = gain;
      }

      if (bestGain <= 0) {
        winsAgainstEveryReply = false;
        break;
      }
      minimumGain = Math.min(minimumGain, bestGain);
    }

    if (winsAgainstEveryReply && minimumGain > 0) {
      materialWinningForks.push({ ...fork, minMaterialGain: minimumGain });
    }
  }

  return materialWinningForks;
}


/**
 * Finds absolute pins against the king of the requested color.
 *
 * A piece is pinned when it is the first friendly blocker on a rank, file,
 * or diagonal from its king and the next occupied square is an enemy rook,
 * bishop, or queen that attacks along that same line. This reports the
 * tactical relation only; legal move generation remains owned by rules.js.
 */
export function findAbsolutePins(state, color = state.turn) {
  if (!state || !Array.isArray(state.board) || (color !== 'w' && color !== 'b')) return [];

  const king = findKing(state, color);
  if (!king) return [];

  const enemy = color === 'w' ? 'b' : 'w';
  const directions = [
    { dr: -1, dc: 0, sliders: ['r', 'q'] },
    { dr: 1, dc: 0, sliders: ['r', 'q'] },
    { dr: 0, dc: -1, sliders: ['r', 'q'] },
    { dr: 0, dc: 1, sliders: ['r', 'q'] },
    { dr: -1, dc: -1, sliders: ['b', 'q'] },
    { dr: -1, dc: 1, sliders: ['b', 'q'] },
    { dr: 1, dc: -1, sliders: ['b', 'q'] },
    { dr: 1, dc: 1, sliders: ['b', 'q'] },
  ];
  const pins = [];

  for (const { dr, dc, sliders } of directions) {
    let r = king.r + dr;
    let c = king.c + dc;
    let candidate = null;

    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const piece = state.board[r][c];
      if (piece) {
        if (!candidate) {
          if (piece.color !== color || piece.type === 'k') break;
          candidate = { r, c, type: piece.type, color: piece.color };
        } else {
          if (piece.color === enemy && sliders.includes(piece.type)) {
            pins.push({
              piece: candidate,
              pinner: { r, c, type: piece.type, color: piece.color },
              king: { r: king.r, c: king.c },
            });
          }
          break;
        }
      }
      r += dr;
      c += dc;
    }
  }

  return pins;
}


/**
 * Finds relative pins against more valuable enemy pieces.
 *
 * A candidate must shield a higher-value enemy piece from a friendly rook,
 * bishop, or queen. The detector then tries every legal move of that blocker
 * and requires the pinner to have a legal capture of the exposed target.
 * The reported gain accounts for one immediate legal recapture of the pinner;
 * this is a conservative tactical indicator, not a full exchange search.
 */
export function findRelativePins(state, color = state.turn) {
  if (!state || color !== state.turn || (color !== 'w' && color !== 'b') ||
      !Array.isArray(state.board)) return [];

  const enemy = color === 'w' ? 'b' : 'w';
  const enemyState = { ...state, turn: enemy };
  const enemyMoves = legalMoves(enemyState);
  const directions = [
    { dr: -1, dc: 0, sliders: ['r', 'q'] },
    { dr: 1, dc: 0, sliders: ['r', 'q'] },
    { dr: 0, dc: -1, sliders: ['r', 'q'] },
    { dr: 0, dc: 1, sliders: ['r', 'q'] },
    { dr: -1, dc: -1, sliders: ['b', 'q'] },
    { dr: -1, dc: 1, sliders: ['b', 'q'] },
    { dr: 1, dc: -1, sliders: ['b', 'q'] },
    { dr: 1, dc: 1, sliders: ['b', 'q'] },
  ];
  const pins = [];
  const seen = new Set();

  for (let pr = 0; pr < 8; pr++) {
    for (let pc = 0; pc < 8; pc++) {
      const pinner = state.board[pr][pc];
      if (!pinner || pinner.color !== color || !['r', 'b', 'q'].includes(pinner.type)) continue;

      for (const { dr, dc, sliders } of directions) {
        if (!sliders.includes(pinner.type)) continue;
        let r = pr + dr;
        let c = pc + dc;
        let blocker = null;
        let candidateR = -1;
        let candidateC = -1;

        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
          const piece = state.board[r][c];
          if (piece) {
            if (!blocker) {
              if (piece.color !== enemy || piece.type === 'k') break;
              blocker = piece;
              candidateR = r;
              candidateC = c;
            } else {
              if (piece.color !== enemy || piece.type === 'k' ||
                  (PIECE_VALUES[piece.type] || 0) <= (PIECE_VALUES[blocker.type] || 0)) break;
              const targetR = r;
              const targetC = c;
              const key = [pr, pc, candidateR, candidateC, targetR, targetC].join(':');
              if (!seen.has(key)) {
                for (const exposingMove of enemyMoves) {
                  if (exposingMove.from.r !== candidateR || exposingMove.from.c !== candidateC) continue;
                  const afterMove = makeMove(enemyState, exposingMove);
                  const stillTarget = afterMove.board[targetR][targetC];
                  if (!stillTarget || stillTarget.color !== enemy || stillTarget.type !== piece.type) continue;

                  const capture = legalMoves(afterMove).find((move) =>
                    move.from.r === pr && move.from.c === pc &&
                    move.to.r === targetR && move.to.c === targetC
                  );
                  if (!capture) continue;

                  const afterCapture = makeMove(afterMove, capture);
                  const recaptured = legalMoves(afterCapture).some((move) =>
                    move.to.r === targetR && move.to.c === targetC
                  );
                  const gain = (PIECE_VALUES[piece.type] || 0) -
                    (recaptured ? (PIECE_VALUES[pinner.type] || 0) : 0);
                  if (gain <= 0) continue;

                  pins.push({
                    piece: { r: candidateR, c: candidateC, type: blocker.type, color: blocker.color },
                    pinner: { r: pr, c: pc, type: pinner.type, color: pinner.color },
                    target: { r: targetR, c: targetC, type: piece.type, color: piece.color },
                    exposingMove,
                    minMaterialGain: gain,
                  });
                  seen.add(key);
                  break;
                }
              }
              break;
            }
          }
          r += dr;
          c += dc;
        }
      }
    }
  }

  return pins;
}
