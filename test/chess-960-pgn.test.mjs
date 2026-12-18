import test from 'node:test';
import assert from 'node:assert/strict';
import { generateChess960BackRow, chess960StartFen } from '../src/chess/chess960.js';
import { buildPgn, pgnEscape } from '../src/chess/pgn.js';
import { fenToState, legalMoves } from '../src/chess/rules.js';
import { parseNotationToMoves } from '../src/chess/notation.js';

test('Chess960: all 960 layouts are distinct and legal (bishops on opposite colours, king between rooks)', () => {
  const seen = new Set();
  for (let i = 0; i < 960; i++) {
    const { row, layoutIndex } = generateChess960BackRow(i);
    assert.equal(layoutIndex, i);
    assert.equal(row.length, 8);
    const count = (t) => row.filter((x) => x === t).length;
    assert.deepEqual([count('king'), count('queen'), count('rook'), count('bishop'), count('knight')], [1, 1, 2, 2, 2]);
    const bishops = row.map((t, f) => (t === 'bishop' ? f : -1)).filter((f) => f >= 0);
    assert.notEqual(bishops[0] % 2, bishops[1] % 2, `layout ${i}: bishops on same colour`);
    const k = row.indexOf('king');
    const rooks = row.map((t, f) => (t === 'rook' ? f : -1)).filter((f) => f >= 0);
    assert.ok(rooks[0] < k && k < rooks[1], `layout ${i}: king not between rooks`);
    seen.add(row.join(','));
  }
  assert.equal(seen.size, 960);
});

test('Chess960: the classic setup is one of the 960 and every start FEN loads with legal moves', () => {
  const classic = 'rook,knight,bishop,queen,king,bishop,knight,rook';
  const idx = Array.from({ length: 960 }, (_, i) => i).find((i) => generateChess960BackRow(i).row.join(',') === classic);
  assert.ok(idx !== undefined, 'the standard layout must be reachable');
  assert.equal(chess960StartFen(generateChess960BackRow(idx)), 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w AHah - 0 1');
  for (let i = 0; i < 960; i += 37) {
    const fen = chess960StartFen(generateChess960BackRow(i));
    assert.ok(legalMoves(fenToState(fen)).length >= 18, `layout ${i} must have a playable first move set`);
  }
  assert.equal(chess960StartFen({ row: ['x'] }), null);
  assert.equal(chess960StartFen(null), null);
});

test('PGN: tags are escaped and the export re-imports to the same moves', () => {
  assert.equal(pgnEscape('a"b\\c\nd'), 'a\\"b\\\\c d');
  const rows = [
    { moveNumber: 1, white: 'e4', black: 'e5' },
    { moveNumber: 2, white: 'Nf3', black: 'Nc6' },
    { moveNumber: 3, white: 'Bb5' }
  ];
  const pgn = buildPgn({ result: '*', date: new Date(2026, 11, 5), playerColor: 'w', difficulty: 'a"dv', variant: 'standard', startFen: null, rows });
  assert.ok(pgn.includes('[Date "2026.12.05"]'));
  assert.ok(pgn.includes('[Black "AI (a\\"dv)"]'));
  assert.ok(pgn.includes('1. e4 e5 2. Nf3 Nc6 3. Bb5 *'));
  assert.equal(parseNotationToMoves(pgn).length, 5);
});

test('PGN: black-to-move starting positions include the full move number and ellipsis', () => {
  const fenFields = chess960StartFen(generateChess960BackRow(100)).split(' ');
  fenFields[1] = 'b';
  fenFields[5] = '17';
  const startFen = fenFields.join(' ');
  const pgn = buildPgn({
    result: '*', date: new Date(2026, 11, 18), playerColor: 'w', difficulty: 'master',
    variant: 'chess960', startFen,
    rows: [{ moveNumber: 17, black: 'e5' }],
  });
  assert.ok(pgn.includes('17... e5 *'));
  assert.equal(parseNotationToMoves(pgn).length, 1);
});

test('PGN: Chess960 export embeds SetUp/FEN and long games wrap at 80 columns', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({ moveNumber: i + 1, white: 'Nf3', black: 'Ng8' }));
  const fen = chess960StartFen(generateChess960BackRow(100));
  const pgn = buildPgn({ result: '1/2-1/2', date: new Date(), playerColor: 'b', difficulty: 'master', variant: 'chess960', startFen: fen, rows });
  assert.ok(pgn.includes('[Variant "Chess960"]') && pgn.includes('[SetUp "1"]') && pgn.includes(`[FEN "${fen}"]`));
  assert.ok(pgn.includes('[White "AI (master)"]') && pgn.includes('[Black "Player"]'));
  for (const line of pgn.split('\n').filter((l) => !l.startsWith('['))) assert.ok(line.length <= 80);
  assert.ok(pgn.trimEnd().endsWith('1/2-1/2'));
});

import { createClock, resetClock, addIncrement, stepClock } from '../src/chess/clock.js';

test('clock: only the side to move loses time, ticks fire once per second in the last 10 s', () => {
  const c = createClock(12);
  stepClock(c, 'w', 1);
  assert.equal(c.white, 11);
  assert.equal(c.black, 12);
  const ticks = [];
  for (let i = 0; i < 40; i++) {
    const ev = stepClock(c, 'w', 0.25);
    if (ev.tick) ticks.push(ev.tick);
  }
  assert.deepEqual(ticks.map((t) => t.whole), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 'one beep per whole second');
  assert.ok(ticks.filter((t) => t.urgent).every((t) => t.whole <= 5));
});

test('clock: flag falls exactly once, increment and reset behave', () => {
  const c = createClock(1);
  assert.equal(stepClock(c, 'b', 0.5).flagWinner, null);
  assert.equal(stepClock(c, 'b', 0.6).flagWinner, 'w');
  assert.equal(c.black, 0);
  assert.equal(stepClock(c, 'b', 1).flagWinner, null, 'flag is reported only once');
  addIncrement(c, 'w', 3);
  assert.equal(c.white, 4);
  resetClock(c, 300);
  assert.deepEqual([c.white, c.black, c.running, c.flagFallen], [300, 300, false, false]);
});


test('PGN: standard games from a custom starting position export SetUp and FEN', () => {
  const startFen = 'k7/8/8/8/8/8/8/R5K1 w - - 0 1';
  const pgn = buildPgn({
    result: '*',
    date: new Date(2026, 11, 18),
    playerColor: 'w',
    difficulty: 'master',
    variant: 'standard',
    startFen,
    rows: [{ moveNumber: 1, white: 'Ra7+' }]
  });
  assert.ok(pgn.includes('[SetUp "1"]'));
  assert.ok(pgn.includes('[FEN "' + startFen + '"]'));
  assert.equal(parseNotationToMoves(pgn).length, 1);
});
