/**
 * PGN export. Pure module: no DOM, no Three.js - testable with `node --test`.
 */

/** PGN tag values are quoted strings: backslash and double quote must be escaped. */
export function pgnEscape(v) {
  return String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ');
}

/**
 * @param {{
 *   result: string,                       // '1-0' | '0-1' | '1/2-1/2' | '*'
 *   date: Date,
 *   playerColor: 'w'|'b',
 *   difficulty: string,
 *   variant: string,                      // 'standard' | 'chess960'
 *   startFen: string|null,                // custom start position (Chess960)
 *   rows: Array<{moveNumber: number, white?: string, black?: string}>
 * }} g
 * @returns {string} PGN text (headers, 80-column movetext, result, trailing newline)
 */
export function buildPgn(g) {
  const lines = [];
  const pad2 = (n) => String(n).padStart(2, '0');
  const d = g.date;
  lines.push('[Event "Wizard Chess 3D"]');
  lines.push('[Site "simaklaw.github.io/Wizard-chess-3d"]');
  lines.push('[Date "' + d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + '"]');
  const aiName = 'AI (' + g.difficulty + ')';
  lines.push('[White "' + pgnEscape(g.playerColor === 'w' ? 'Player' : aiName) + '"]');
  lines.push('[Black "' + pgnEscape(g.playerColor === 'b' ? 'Player' : aiName) + '"]');
  if (g.variant === 'chess960') {
    lines.push('[Variant "Chess960"]');
  }
  // Any non-standard starting position must travel with the PGN, not just
  // Chess960. Otherwise a standard-variant game imported from a custom FEN
  // cannot be replayed from its original position after export.
  if (g.startFen) {
    lines.push('[SetUp "1"]');
    lines.push('[FEN "' + pgnEscape(g.startFen) + '"]');
  }
  lines.push('[Result "' + g.result + '"]');

  const words = [];
  for (const row of g.rows) {
    if (row.white) words.push(row.moveNumber + '. ' + row.white);
    if (row.black) {
      // When a game starts with Black to move (or a row has no White move),
      // PGN requires the move number followed by three dots.
      words.push(row.white ? String(row.black) : row.moveNumber + '... ' + row.black);
    }
  }
  words.push(g.result);

  const bodyLines = [];
  let line = '';
  for (const w of words) {
    if (line && (line + ' ' + w).length > 80) {
      bodyLines.push(line);
      line = w;
    } else {
      line = line ? line + ' ' + w : w;
    }
  }
  if (line) bodyLines.push(line);

  return lines.join('\n') + '\n\n' + (bodyLines.join('\n') || g.result) + '\n';
}
