/**
 * Fischer Random Chess (Chess960) start positions.
 * Pure module: no DOM, no Three.js - testable with `node --test`.
 */

/**
 * Deterministic mapping index (0..959) -> back-rank layout; every index gives a distinct
 * legal layout (note: the numbering is this game's own, not Scharnagl's). Pass a value
 * outside 0..959 for a random layout.
 * @returns {{layoutIndex: number, row: string[]}} row[file] in 'king'|'queen'|'rook'|'bishop'|'knight'
 */
export function generateChess960BackRow(layoutIndex = -1) {
  if (layoutIndex < 0 || layoutIndex > 959) {
    layoutIndex = Math.floor(Math.random() * 960);
  }
  let id = layoutIndex;
  const row = new Array(8).fill(null);

  // 1. Dark-square bishop (files 0, 2, 4, 6)
  const bDarkSquares = [0, 2, 4, 6];
  row[bDarkSquares[id % 4]] = 'bishop';
  id = Math.floor(id / 4);

  // 2. Light-square bishop (files 1, 3, 5, 7)
  const bLightSquares = [1, 3, 5, 7];
  row[bLightSquares[id % 4]] = 'bishop';
  id = Math.floor(id / 4);

  // 3. Queen on one of the remaining 6 empty squares
  const qPos = id % 6;
  id = Math.floor(id / 6);
  let emptyCount = 0;
  for (let i = 0; i < 8; i++) {
    if (!row[i]) {
      if (emptyCount === qPos) {
        row[i] = 'queen';
        break;
      }
      emptyCount++;
    }
  }

  // 4. Knights on two of the remaining 5 empty squares (10 pairs)
  const knightPairs = [
    [0, 1], [0, 2], [0, 3], [0, 4],
    [1, 2], [1, 3], [1, 4],
    [2, 3], [2, 4],
    [3, 4]
  ];
  const kPair = knightPairs[id];
  let emptyIndices = [];
  for (let i = 0; i < 8; i++) if (!row[i]) emptyIndices.push(i);
  row[emptyIndices[kPair[0]]] = 'knight';
  row[emptyIndices[kPair[1]]] = 'knight';

  // 5. The last 3 squares: rook, king, rook (king strictly between the rooks)
  emptyIndices = [];
  for (let i = 0; i < 8; i++) if (!row[i]) emptyIndices.push(i);
  row[emptyIndices[0]] = 'rook';
  row[emptyIndices[1]] = 'king';
  row[emptyIndices[2]] = 'rook';

  return { layoutIndex, row };
}

/**
 * Shredder-FEN of the start position for a layout (castling field = real rook files).
 * @returns {string|null} null when the layout is malformed
 */
export function chess960StartFen(layout) {
  if (!layout || !Array.isArray(layout.row)) return null;
  const CHAR = { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n' };
  const backLower = layout.row.map((t) => CHAR[t] || '?').join('');
  if (backLower.indexOf('?') !== -1) return null;
  const rookFiles = [];
  layout.row.forEach((t, i) => { if (t === 'rook') rookFiles.push('abcdefgh'[i]); });
  const castlingField = rookFiles.map((c) => c.toUpperCase()).join('') + rookFiles.join('');
  return backLower + '/pppppppp/8/8/8/8/PPPPPPPP/' + backLower.toUpperCase() + ' w ' + castlingField + ' - 0 1';
}
