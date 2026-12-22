/**
 * Regression tests for the notation parser (src/chess/notation.js).
 * Run: node --test test/
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseNotationToMoves, variantForPgnImport } from '../src/chess/notation.js';
import { fenToState, legalMoves } from '../src/chess/rules.js';

test('parses the default director game: SAN, captures, check suffixes', () => {
  const pgn =
    '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qd8 4. d4 c6 5. Bc4 h6 6. Nf3 Bg4 7. Bxf7+ Kxf7 8. Ne5+ Ke8 9. Qxg4 Nf6 10. Qg6#';
  const moves = parseNotationToMoves(pgn);

  assert.equal(moves.length, 19, `expected 19 plies, got ${moves.length}`);
  assert.deepEqual(
    [moves[0].fromR, moves[0].fromC, moves[0].toR, moves[0].toC],
    [6, 4, 4, 4],
    'first move must be e2-e4'
  );
  assert.equal(moves[0].pieceType, 'pawn');
  assert.equal(moves[1].color, 'b', 'second ply is black');
  assert.equal(moves[2].capture, true, 'exd5 is a capture');
  assert.equal(moves[18].toC, 6, 'final Qg6 lands on the g-file');
  assert.ok(moves.every((m, i) => m.ply === i + 1), 'plies are sequential');
  assert.equal(moves[3].moveNumber, 2, 'ply 4 belongs to move number 2');
});

test('parses UCI moves and castling', () => {
  const moves = parseNotationToMoves('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1');
  assert.equal(moves.length, 7);
  assert.deepEqual(
    [moves[0].fromR, moves[0].fromC, moves[0].toR, moves[0].toC],
    [6, 4, 4, 4]
  );
  const castle = moves[6];
  assert.deepEqual(
    [castle.fromR, castle.fromC, castle.toR, castle.toC],
    [7, 4, 7, 6],
    'e1g1 must be parsed as white kingside castling'
  );
  assert.equal(castle.pieceType, 'king');
});

test('Chess960 UCI castling targets the rook origin, not the king destination', () => {
  const fen = '4k3/8/8/8/8/8/8/5K1R w H - 0 1';
  const pgnFor = (move) => [
    '[Variant "Chess960"]',
    '[SetUp "1"]',
    '[FEN "' + fen + '"]',
    '',
    '1. ' + move + ' *'
  ].join('\n');

  const [castle] = parseNotationToMoves(pgnFor('f1h1'));
  assert.equal(castle.castle, 'k');
  assert.equal(castle.castleRookFrom, 7);
  assert.equal(castle.castleRookTo, 5);

  const [kingStep] = parseNotationToMoves(pgnFor('f1g1'));
  assert.equal(kingStep.castle, null, 'the king-to-destination coordinate remains an ordinary king move');

  const [interactiveCastle] = parseNotationToMoves('f1h1', { fen, variant: 'chess960' });
  assert.equal(interactiveCastle.castle, 'k', 'coordinate input in a live Chess960 game uses the active variant');

  const standardFen = '4k3/8/8/8/8/8/8/4K2R w K - 0 1';
  assert.equal(
    parseNotationToMoves('e1h1', { fen: standardFen }).length,
    0,
    'rook-origin castling coordinates are reserved for Chess960 UCI'
  );
});

test('parses SAN castling (O-O) and disambiguation (Nbd7)', () => {
  const moves = parseNotationToMoves('1. d4 d5 2. Nf3 Nf6 3. Nc3 e6 4. Bf4 Bd6 5. e3 O-O 6. Bd3 Nbd7');
  assert.equal(moves.length, 12);
  const castle = moves[9]; // 10th ply: black's O-O
  assert.deepEqual([castle.fromR, castle.fromC, castle.toR, castle.toC], [0, 4, 0, 6], 'O-O is black kingside castling');
  const nbd7 = moves[11];
  assert.equal(nbd7.fromC, 1, 'Nbd7 must pick the b8 knight (file disambiguation)');
  assert.equal(nbd7.pieceType, 'knight');
});

test('parses promotion notation (bxa8=Q)', () => {
  const moves = parseNotationToMoves('1. e4 d5 2. exd5 c6 3. dxc6 Nf6 4. cxb7 Bd7 5. bxa8=Q');
  assert.equal(moves.length, 9);
  const promo = moves[8];
  assert.equal(promo.pieceType, 'pawn');
  assert.equal(promo.capture, true, 'bxa8=Q captures the rook on a8');
  assert.equal(promo.promotion, 'queen');
  assert.deepEqual([promo.fromR, promo.fromC, promo.toR, promo.toC], [1, 1, 0, 0]);
});

test('strips PGN headers, comments and results', () => {
  const pgn = [
    '[Event "Wizard Cathedral"]',
    '[Result "1-0"]',
    '',
    '1. e4 {best by test} e5 2. Nf3 1-0'
  ].join('\n');
  const moves = parseNotationToMoves(pgn);
  assert.equal(moves.length, 3, 'headers, comments and the result must be ignored');
});

test('stops at the first illegal token and keeps the valid prefix', () => {
  const moves = parseNotationToMoves('1. e4 e5 2. Ke2 Ke7 3. h4 h5 4. Qxh5 Qxh5?? nonsense');
  assert.ok(moves.length >= 6, 'valid prefix must be kept');
  assert.ok(
    moves.every((m) => m.san !== 'nonsense'),
    'illegal trailing tokens must not produce moves'
  );
});

test('parses against a custom starting position (FEN)', () => {
  // Rook endgame: white to move, Ra1-a8 is mate in one... (not asserted as
  // mate here — only that FEN import works and the rook moves along rank 1)
  const moves = parseNotationToMoves('Ra8', { fen: '6k1/8/8/8/8/8/8/R5K1 w - - 0 1' });
  assert.equal(moves.length, 1);
  assert.equal(moves[0].pieceType, 'rook');
  assert.deepEqual([moves[0].fromR, moves[0].fromC, moves[0].toR, moves[0].toC], [7, 0, 0, 0]);
});

test('rejects SAN captures that omit the required x marker', () => {
  const fen = '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1';
  assert.equal(parseNotationToMoves('ed5', { fen }).length, 0);
  assert.equal(parseNotationToMoves('exd5', { fen }).length, 1);
});

test('rejects ambiguous SAN moves unless the origin is disambiguated', () => {
  const fen = '4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1';
  assert.equal(parseNotationToMoves('Nd2', { fen }).length, 0);
  const moves = parseNotationToMoves('Nbd2', { fen });
  assert.equal(moves.length, 1);
  assert.deepEqual([moves[0].fromR, moves[0].fromC, moves[0].toR, moves[0].toC], [7, 1, 6, 3]);
});

test('requires an explicit promotion piece in SAN and supports underpromotion', () => {
  const fen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
  assert.equal(parseNotationToMoves('a8', { fen }).length, 0);
  const queen = parseNotationToMoves('a8=Q', { fen });
  assert.equal(queen.length, 1);
  assert.equal(queen[0].promotion, 'queen');
  const knight = parseNotationToMoves('a8=N', { fen });
  assert.equal(knight.length, 1);
  assert.equal(knight[0].promotion, 'knight');
});


test('validates SAN check and checkmate suffixes against the resulting position', () => {
  assert.equal(parseNotationToMoves('e4+',).length, 0, 'e4 does not give check');
  assert.equal(parseNotationToMoves('e4#').length, 0, 'e4 is not checkmate');

  const checkFen = 'k7/8/8/8/8/8/8/R5K1 w - - 0 1';
  assert.equal(parseNotationToMoves('Ra7+', { fen: checkFen }).length, 1, 'Ra7 gives check');
  assert.equal(parseNotationToMoves('Ra7#', { fen: checkFen }).length, 0, 'Ra7 is not checkmate');

  const matePgn = '1. f3 e5 2. g4 Qh4#';
  const mateMoves = parseNotationToMoves(matePgn);
  assert.equal(mateMoves.length, 4, 'a correctly marked checkmate must be accepted');
  assert.equal(mateMoves[3].san, 'Qh4#');
});


test('rejects malformed SAN disambiguation and repeated capture markers', () => {
  const knights = '4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1';
  assert.equal(parseNotationToMoves('Nbbd2', { fen: knights }).length, 0, 'repeated file is invalid');
  assert.equal(parseNotationToMoves('N1bd2', { fen: knights }).length, 0, 'rank-before-file is invalid');
  assert.equal(parseNotationToMoves('Nbd2', { fen: knights }).length, 1, 'valid file disambiguation remains accepted');

  const pawns = '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1';
  assert.equal(parseNotationToMoves('exxd5', { fen: pawns }).length, 0, 'duplicate capture marker is invalid');
  assert.equal(parseNotationToMoves('exd5', { fen: pawns }).length, 1, 'valid pawn capture remains accepted');
});


test('validates an explicit x marker in coordinate notation', () => {
  const captureFen = '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1';
  const capture = parseNotationToMoves('e4xd5', { fen: captureFen });
  assert.equal(capture.length, 1, 'e4xd5 is a valid explicit coordinate capture');
  assert.equal(capture[0].capture, true);

  const enPassantFen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
  const enPassant = parseNotationToMoves('e5xd6', { fen: enPassantFen });
  assert.equal(enPassant.length, 1, 'e5xd6 is a valid explicit en-passant capture');
  assert.equal(enPassant[0].capture, true, 'the exported move marks en passant as capture');

  const quietFen = '4k3/8/8/8/8/8/8/4K2R w - - 0 1';
  assert.equal(parseNotationToMoves('e1xd1', { fen: quietFen }).length, 0,
    'an explicit x must not label a quiet king move as a capture');
  assert.equal(parseNotationToMoves('e1d1', { fen: quietFen }).length, 1,
    'ordinary UCI without a separator remains accepted');
});

test('ignores PGN escape lines without treating their contents as moves', () => {
  const pgn = [
    '% generated by a PGN tool; this line is not a chess comment',
    '1. e4 e5',
    '% another ignored escape line',
    '2. Nf3 Nc6'
  ].join('\n');
  const moves = parseNotationToMoves(pgn);
  assert.equal(moves.length, 4);
  assert.deepEqual(moves.map((move) => move.san), ['e4', 'e5', 'Nf3', 'Nc6']);
});


test('stops parsing at the PGN result marker before a following game', () => {
  const pgn = '1. e4 e5 1-0 1. d4 d5';
  const moves = parseNotationToMoves(pgn);
  assert.equal(moves.length, 2, 'moves after the first game result must be ignored');
  assert.deepEqual(moves.map((move) => move.san), ['e4', 'e5']);
});


test('does not parse past an unmatched PGN variation delimiter', () => {
  const unclosed = parseNotationToMoves('1. e4 e5 (1... c5 2. Nf3');
  assert.deepEqual(unclosed.map((move) => move.san), ['e4', 'e5'],
    'an unclosed variation must not leak its moves into the main line');

  const strayClose = parseNotationToMoves('1. e4 e5 ) 2. d4 d5');
  assert.deepEqual(strayClose.map((move) => move.san), ['e4', 'e5'],
    'a stray closing delimiter must stop parsing the malformed tail');
});


test('ignores standalone PGN annotation glyphs and retains attached annotations', () => {
  const pgn = '1. e4 ! e5 $1 2. Nf3!? Nc6 ??';
  const moves = parseNotationToMoves(pgn);
  assert.deepEqual(moves.map((move) => move.san), ['e4', 'e5', 'Nf3!?', 'Nc6'],
    'standalone glyphs and numeric annotation glyphs must not interrupt the main line');
});

test('loads PGN games from their SetUp and FEN tags', () => {
  const pgn = [
    '[Event "Custom starting position"]',
    '[SetUp "1"]',
    '[FEN "k7/8/8/8/8/8/8/R5K1 w - - 0 1"]',
    '',
    '1. Ra7+'
  ].join('\n');
  const moves = parseNotationToMoves(pgn);
  assert.equal(moves.length, 1);
  assert.equal(moves[0].san, 'Ra7+');
  assert.deepEqual([moves[0].fromR, moves[0].fromC, moves[0].toR, moves[0].toC], [7, 0, 1, 0]);
});

test('rejects inconsistent PGN SetUp and FEN headers', () => {
  assert.throws(
    () => parseNotationToMoves('[SetUp "1"]\n1. e4'),
    /SetUp "1" requires a FEN tag/,
  );
  assert.throws(
    () => parseNotationToMoves('[FEN "k7/8/8/8/8/8/8/R5K1 w - - 0 1"]\n1. Ra7+'),
    /FEN tag requires SetUp "1"/,
  );
  assert.throws(
    () => parseNotationToMoves('[SetUp "2"]\n1. e4'),
    /unsupported SetUp value/,
  );
});

test('explicit FEN option takes precedence over PGN headers', () => {
  const pgn = [
    '[SetUp "1"]',
    '[FEN "k7/8/8/8/8/8/8/R5K1 w - - 0 1"]',
    '',
    '1. e4'
  ].join('\n');
  const moves = parseNotationToMoves(pgn, {
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  });
  assert.equal(moves.length, 1);
  assert.equal(moves[0].san, 'e4');
});


test('ignores tag-looking lines after PGN movetext has started', () => {
  const pgn = [
    '1. e4 e5',
    '[SetUp "1"]',
    '[FEN "k7/8/8/8/8/8/8/R5K1 w - - 0 1"]',
    '2. Nf3 Nc6'
  ].join('\n');
  const moves = parseNotationToMoves(pgn);
  assert.deepEqual(moves.map((move) => move.san), ['e4', 'e5', 'Nf3', 'Nc6']);
});


test('PGN: preserves the FEN fullmove number when importing from a custom starting position', () => {
  const pgn = [
    '[SetUp "1"]',
    '[FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 17"]',
    '',
    '17... e5 18. Nf3 Nc6 *'
  ].join('\n');
  const moves = parseNotationToMoves(pgn);
  assert.deepEqual(moves.map((move) => move.moveNumber), [17, 18, 18]);
});


test('PGN header helpers expose a custom starting FEN and Chess960 variant', async () => {
  const { startingFenFromPgn, variantFromPgn } = await import('../src/chess/notation.js');
  const pgn = [
    '[Event "Imported"]',
    '[Variant "Chess960"]',
    '[SetUp "1"]',
    '[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]',
    '',
    '*'
  ].join('\n');
  assert.equal(startingFenFromPgn(pgn), '4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  assert.equal(variantFromPgn(pgn), 'chess960');
});

test('PGN: preserves move parsing when a quoted tag value contains a closing bracket', () => {
  const pgn = [
    '[Event "Training ] session"]',
    '[Site "Online"]',
    '',
    '1. e4 e5 2. Nf3 Nc6 *'
  ].join('\n');
  const moves = parseNotationToMoves(pgn);
  assert.deepEqual(moves.map((move) => move.san), ['e4', 'e5', 'Nf3', 'Nc6']);
});


test('rejects Chess960 PGN imports without an explicit starting FEN', () => {
  assert.throws(
    () => parseNotationToMoves(['[Variant "Chess960"]', '1. e4'].join('\n')),
    /Chess960 PGN requires a SetUp "1" tag and FEN header/,
  );
});

test('rejects duplicate or conflicting PGN Variant tags', async () => {
  const { variantFromPgn } = await import('../src/chess/notation.js');
  assert.throws(
    () => variantFromPgn(['[Variant "Standard"]', '[Variant "Chess960"]', '', '1. e4'].join('\n')),
    /Invalid PGN: duplicate Variant tag/,
  );
  assert.throws(
    () => variantFromPgn(['[Variant "Chess960"]', '[Variant "Chess960"]', '', '*'].join('\n')),
    /Invalid PGN: duplicate Variant tag/,
  );
});

test('rejects PGN variant tags that this rules engine cannot replay', async () => {
  const { variantFromPgn } = await import('../src/chess/notation.js');
  assert.equal(variantFromPgn('[Variant "Standard"]'), 'standard');
  assert.equal(variantFromPgn('[Variant "Chess960"]'), 'chess960');
  assert.throws(() => variantFromPgn('[Variant "Crazyhouse"]'), /Unsupported PGN variant: Crazyhouse/);
  assert.throws(() => parseNotationToMoves('[Variant "Crazyhouse"]\n1. e4'), /Unsupported PGN variant: Crazyhouse/);
});


test('PGN import resolves Standard by default instead of retaining a previous Chess960 mode', () => {
  assert.equal(variantForPgnImport('[Variant "Chess960"]'), 'chess960');
  assert.equal(variantForPgnImport('[Variant "Standard"]'), 'standard');
  assert.equal(variantForPgnImport('1. e4 e5'), 'standard',
    'a PGN without a Variant tag uses the Standard starting position');
});


test('Chess960 PGN preserves castling intent when the king can also step to the same square', () => {
  const fen = '4k3/8/8/8/8/8/8/5K1R w H - 0 1';
  const matchingMoves = legalMoves(fenToState(fen)).filter((move) =>
    move.from.r === 7 && move.from.c === 5 && move.to.r === 7 && move.to.c === 6
  );
  assert.deepEqual(matchingMoves.map((move) => Boolean(move.castle)), [false, true]);

  const pgn = [
    '[Variant "Chess960"]',
    '[SetUp "1"]',
    '[FEN "' + fen + '"]',
    '',
    '1. O-O *'
  ].join('\n');
  const [move] = parseNotationToMoves(pgn);
  assert.equal(move.castle, 'k');
  assert.equal(move.castleRookFrom, 7);
  assert.equal(move.castleRookTo, 5);
});
