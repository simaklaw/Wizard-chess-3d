// Pure helpers for the saved-game format (no DOM, no three.js) so they can be
// unit-tested. See test/chess-snapshot.test.mjs.
const PIECE_TYPES = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king'];

// Persistence format
// Snapshots are stored compactly (64 two-char cells) instead of 64 objects:
// ~20x smaller, so long games stay under the localStorage quota. The reader
// accepts both the compact and the legacy (array of objects) format and
// validates everything BEFORE the live game is touched.
const SNAPSHOT_PIECE_LETTER = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const SNAPSHOT_LETTER_PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const KNOWN_DIFFICULTIES = ['novice', 'beginner', 'intermediate', 'advanced', 'master', 'legend'];

export function encodeSnapshotCells(cells) {
  let out = '';
  for (const row of cells) {
    for (const cell of row) {
      if (!cell) { out += '--'; continue; }
      const letter = SNAPSHOT_PIECE_LETTER[cell.type] || 'p';
      out += cell.color + (cell.hasMoved ? letter.toUpperCase() : letter);
    }
  }
  return out;
}

export function compactSnapshot(snap) {
  return snap ? { ...snap, cells: encodeSnapshotCells(snap.cells) } : snap;
}

export const isFiniteNonNegative = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
export const isSquareIndex = (n) => Number.isInteger(n) && n >= 0 && n < 8;

/** Returns a clean snapshot (cells as 8x8 objects) or null when anything is off. */
export function normalizeSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.currentTurn !== 'w' && raw.currentTurn !== 'b') return null;
  const cells = [];
  if (typeof raw.cells === 'string') {
    if (!/^(?:--|[wb][pnbrqkPNBRQK]){64}$/.test(raw.cells)) return null;
    for (let r = 0; r < 8; r++) {
      const row = [];
      for (let c = 0; c < 8; c++) {
        const i = (r * 8 + c) * 2;
        const color = raw.cells[i];
        const ch = raw.cells[i + 1];
        row.push(color === '-' ? null : {
          type: SNAPSHOT_LETTER_PIECE[ch.toLowerCase()],
          color,
          hasMoved: ch !== ch.toLowerCase()
        });
      }
      cells.push(row);
    }
  } else if (Array.isArray(raw.cells) && raw.cells.length === 8) {
    for (const rawRow of raw.cells) {
      if (!Array.isArray(rawRow) || rawRow.length !== 8) return null;
      const row = [];
      for (const cell of rawRow) {
        if (cell === null) { row.push(null); continue; }
        if (!cell || typeof cell !== 'object' || !PIECE_TYPES.includes(cell.type) ||
            (cell.color !== 'w' && cell.color !== 'b')) return null;
        row.push({ type: cell.type, color: cell.color, hasMoved: Boolean(cell.hasMoved) });
      }
      cells.push(row);
    }
  } else {
    return null;
  }
  for (const color of ['w', 'b']) {
    let kings = 0;
    for (const row of cells) for (const cell of row) if (cell && cell.type === 'king' && cell.color === color) kings++;
    if (kings !== 1) return null; // the rules core cannot reason about a board without exactly one king
  }
  let ep = null;
  if (raw.enPassantTarget) {
    const e = raw.enPassantTarget;
    if (!e || !isSquareIndex(e.r) || !isSquareIndex(e.c) || !isSquareIndex(e.pawnR) ||
        !isSquareIndex(e.pawnC) || (e.color !== 'w' && e.color !== 'b')) return null;
    ep = { r: e.r, c: e.c, pawnR: e.pawnR, pawnC: e.pawnC, color: e.color };
  }
  const snap = {
    currentTurn: raw.currentTurn,
    gameOver: Boolean(raw.gameOver),
    capturedByWhite: isFiniteNonNegative(raw.capturedByWhite) ? raw.capturedByWhite : 0,
    capturedByBlack: isFiniteNonNegative(raw.capturedByBlack) ? raw.capturedByBlack : 0,
    enPassantTarget: ep,
    cells
  };
  if (typeof raw.scriptCursor === 'number' && Number.isFinite(raw.scriptCursor)) snap.scriptCursor = raw.scriptCursor;
  if (typeof raw.scriptedGameActive === 'boolean') snap.scriptedGameActive = raw.scriptedGameActive;
  if (typeof raw.scriptDeviated === 'boolean') snap.scriptDeviated = raw.scriptDeviated;
  if (isFiniteNonNegative(raw.clockWhiteSeconds)) snap.clockWhiteSeconds = raw.clockWhiteSeconds;
  if (isFiniteNonNegative(raw.clockBlackSeconds)) snap.clockBlackSeconds = raw.clockBlackSeconds;
  if (typeof raw.isClockRunning === 'boolean') snap.isClockRunning = raw.isClockRunning;
  if (typeof raw.clockFlagFallen === 'boolean') snap.clockFlagFallen = raw.clockFlagFallen;
  return snap;
}

