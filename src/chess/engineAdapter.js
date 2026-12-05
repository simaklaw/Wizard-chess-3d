/**
 * Adapter between the 3D engine's piece objects and the pure rules core.
 * Pure module: no DOM, no Three.js - testable with `node --test`.
 *
 * Engine boards hold { type: 'pawn'|'knight'|..., color, hasMoved } objects; the core
 * uses { type: 'p'|'n'|..., color } and explicit castling rights keyed by rook file.
 */
import { insufficientMaterial, positionKey } from './rules.js';

const ENGINE_TYPE_TO_CORE = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };

export function toCoreBoard(boardState) {
  return boardState.map((row) => row.map((p) => (p ? { type: ENGINE_TYPE_TO_CORE[p.type], color: p.color } : null)));
}

/** Plies since the last pawn move or capture (fifty-move rule counter). */
export function halfmoveClock(moveHistory) {
  let n = 0;
  for (let i = moveHistory.length - 1; i >= 0; i--) {
    const m = moveHistory[i] && moveHistory[i].move;
    if (!m) break;
    if (m.pieceType === 'pawn' || m.capture) break;
    n++;
  }
  return n;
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

export function buildCoreState({ boardState, turn, enPassantTarget, moveHistory }) {
  return {
    board: toCoreBoard(boardState),
    turn,
    castling: castlingRights(boardState),
    ep: enPassantTarget ? { r: enPassantTarget.r, c: enPassantTarget.c } : null,
    halfmove: halfmoveClock(moveHistory),
    fullmove: Math.floor(moveHistory.length / 2) + 1
  };
}

/**
 * @returns {'insufficientMaterial'|'fiftyMoveRule'|'threefoldRepetition'|null}
 */
export function drawReason(coreState, repetitionCounts) {
  if (insufficientMaterial({ board: coreState.board })) return 'insufficientMaterial';
  if (coreState.halfmove >= 100) return 'fiftyMoveRule';
  if ((repetitionCounts[positionKey(coreState)] || 0) >= 3) return 'threefoldRepetition';
  return null;
}
