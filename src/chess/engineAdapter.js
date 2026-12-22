/**
 * Adapter between the 3D engine's piece objects and the pure rules core.
 * Pure module: no DOM, no Three.js - testable with `node --test`.
 *
 * Engine boards hold { type: 'pawn'|'knight'|..., color, hasMoved } objects; the core
 * uses { type: 'p'|'n'|..., color } and explicit castling rights keyed by rook file.
 */
import { insufficientMaterial, positionKey, legalMoves, makeMove } from './rules.js';

const ENGINE_TYPE_TO_CORE = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const CORE_TYPE_TO_ENGINE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** Convert a validated rules-core FEN state into the engine's renderable board shape. */
export function fenStateToEnginePosition(state) {
  const board = state.board.map((row, r) => row.map((piece, c) => {
    if (!piece) return null;
    const home = piece.color === 'w' ? 7 : 0;
    let hasMoved = false;
    if (piece.type === 'k') {
      hasMoved = r !== home || !Object.values(state.castling[piece.color] || {}).some(Boolean);
    } else if (piece.type === 'r') {
      hasMoved = r !== home || !Boolean(state.castling[piece.color]?.[c]);
    }
    return { type: CORE_TYPE_TO_ENGINE[piece.type], color: piece.color, hasMoved };
  }));
  const enPassantTarget = state.ep ? {
    r: state.ep.r,
    c: state.ep.c,
    color: state.turn === 'w' ? 'b' : 'w',
    pawnR: state.ep.r + (state.turn === 'w' ? 1 : -1),
    pawnC: state.ep.c
  } : null;
  return { board, turn: state.turn, enPassantTarget, halfmove: state.halfmove, fullmove: state.fullmove };
}

export function toCoreBoard(boardState) {
  return boardState.map((row) => row.map((p) => (p ? { type: ENGINE_TYPE_TO_CORE[p.type], color: p.color } : null)));
}

/** Plies since the last pawn move or capture (fifty-move rule counter). */
export function halfmoveClock(moveHistory, baseHalfmove = 0) {
  let n = 0;
  for (let i = moveHistory.length - 1; i >= 0; i--) {
    const m = moveHistory[i] && moveHistory[i].move;
    if (!m) break;
    if (m.pieceType === 'pawn' || m.capture) break;
    n++;
  }
  return n + (n === moveHistory.length ? baseHalfmove : 0);
}

/** Castling rights: an unmoved king on its home rank plus each unmoved same-colour rook on it. */
export function castlingRights(boardState) {
  const castling = { w: {}, b: {} };
  for (const color of ['w', 'b']) {
    const home = color === 'w' ? 7 : 0;
    const king = boardState[home].find((p) => p && p.type === 'king' && p.color === color);
    if (!king || king.hasMoved) continue; // a king that moved forfeits both rights
    for (let c = 0; c < 8; c++) {
      const p = boardState[home][c];
      if (p && p.type === 'rook' && p.color === color && !p.hasMoved) castling[color][c] = true;
    }
  }
  return castling;
}

export function buildCoreState({ boardState, turn, enPassantTarget, moveHistory, baseHalfmove = 0, baseFullmove = 1, baseTurn = 'w' }) {
  return {
    board: toCoreBoard(boardState),
    turn,
    castling: castlingRights(boardState),
    ep: enPassantTarget ? { r: enPassantTarget.r, c: enPassantTarget.c } : null,
    halfmove: halfmoveClock(moveHistory, baseHalfmove),
    fullmove: baseFullmove + Math.floor((moveHistory.length + (baseTurn === 'b' ? 1 : 0)) / 2)
  };
}

/**
 * FIDE draw status. Threefold repetition and 50 moves are claimable;
 * fivefold repetition and 75 moves are automatic. The halfmove clock counts
 * individual plies, so 150 plies represent 75 moves by each player.
 */
export function drawStatus(coreState, repetitionCounts) {
  if (insufficientMaterial({ board: coreState.board })) {
    return { automaticReason: 'insufficientMaterial', claimableReason: null };
  }

  const repetitions = repetitionCounts[positionKey(coreState)] || 0;
  if (repetitions >= 5) {
    return { automaticReason: 'fivefoldRepetition', claimableReason: null };
  }
  if (coreState.halfmove >= 150) {
    return { automaticReason: 'seventyFiveMoveRule', claimableReason: null };
  }

  if (repetitions >= 3) {
    return { automaticReason: null, claimableReason: 'threefoldRepetition' };
  }
  if (coreState.halfmove >= 100) {
    return { automaticReason: null, claimableReason: 'fiftyMoveRule' };
  }
  return { automaticReason: null, claimableReason: null };
}

/**
 * Legal intended moves that would make a claimable FIDE draw available.
 * The intended move is not applied to the live board: a successful claim ends
 * the game before that move is played (Articles 9.2.1 and 9.3.1).
 */
export function drawClaimableIntendedMoves(coreState, repetitionCounts = {}) {
  const currentStatus = drawStatus(coreState, repetitionCounts);
  if (currentStatus.automaticReason || currentStatus.claimableReason) return [];

  const claims = [];
  for (const move of legalMoves(coreState)) {
    const nextState = makeMove(coreState, move);
    const key = positionKey(nextState);
    const nextRepetitions = (repetitionCounts[key] || 0) + 1;
    // A move that would create a fifth occurrence is also a valid pre-move
    // threefold claim. Automatic fivefold only applies after that move is made.
    if (nextRepetitions >= 3) {
      claims.push({ move, reason: 'threefoldRepetition' });
      continue;
    }

    const nextStatus = drawStatus(nextState, { ...repetitionCounts, [key]: nextRepetitions });
    if (nextStatus.claimableReason) {
      claims.push({ move, reason: nextStatus.claimableReason });
    }
  }
  return claims;
}

/**
 * Compatibility helper: returns either draw reason, prioritizing automatic
 * outcomes. New game-flow code should use drawStatus to preserve claimability.
 */
export function drawReason(coreState, repetitionCounts) {
  const status = drawStatus(coreState, repetitionCounts);
  return status.automaticReason || status.claimableReason;
}


/**
 * Map core legal moves to the engine's compact move shape.
 * Keep Chess960 castling distinct when a king step shares its destination;
 * promotions still collapse to one destination because the UI chooses later.
 */
export function coreMovesToEngineMoves(coreMoves) {
  const result = [];
  const seen = new Set();
  for (const move of coreMoves) {
    const castle = Boolean(move.castle);
    const key = [
      move.from.r,
      move.from.c,
      move.to.r,
      move.to.c,
      castle ? 'castle' : 'step'
    ].join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      fromR: move.from.r,
      fromC: move.from.c,
      toR: move.to.r,
      toC: move.to.c,
      capture: Boolean(move.capture || move.isEnPassant),
      castle,
      ...(castle ? {
        rookFromC: move.castleRookFrom,
        rookToC: move.castleRookTo
      } : {})
    });
  }
  return result;
}
