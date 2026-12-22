import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  generateChess960Layout,
  legalMoves,
  makeMove,
  isKingInCheck,
  moveToSan,
  gameStatus,
  positionKey,
  perft,
  fenToState,
  stateToFen,
} from '../src/chess/rules.js';

// ---------------------------------------------------------------------------
// Perft: the gold-standard test for move generation correctness.
// Reference numbers from the standard perft suite (chessprogramming.org).
// ---------------------------------------------------------------------------

test('perft: initial position (depth 1-4)', () => {
  const state = fenToState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  assert.equal(perft(state, 1), 20);
  assert.equal(perft(state, 2), 400);
  assert.equal(perft(state, 3), 8902);
  assert.equal(perft(state, 4), 197281);
});

test('perft: Kiwipete (castling, pins, checks)', () => {
  const state = fenToState('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.equal(perft(state, 1), 48);
  assert.equal(perft(state, 2), 2039);
  assert.equal(perft(state, 3), 97862);
});

test('perft: position 3 (en passant pins)', () => {
  const state = fenToState('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  assert.equal(perft(state, 1), 14);
  assert.equal(perft(state, 2), 191);
  assert.equal(perft(state, 3), 2812);
  assert.equal(perft(state, 4), 43238);
});

test('perft: position 4 (promotions, castling rights)', () => {
  const state = fenToState('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
  assert.equal(perft(state, 1), 6);
  assert.equal(perft(state, 2), 264);
  assert.equal(perft(state, 3), 9467);
});

test('perft: position 5 (promotion edge cases)', () => {
  const state = fenToState('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8');
  assert.equal(perft(state, 1), 44);
  assert.equal(perft(state, 2), 1486);
  assert.equal(perft(state, 3), 62379);
});

test('perft: position 6', () => {
  const state = fenToState('r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10');
  assert.equal(perft(state, 1), 46);
  assert.equal(perft(state, 2), 2079);
  assert.equal(perft(state, 3), 89890);
});

// ---------------------------------------------------------------------------
// En passant
// ---------------------------------------------------------------------------

test('en passant: capture available, correct SAN, pawn removed', () => {
  const state = fenToState('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3');
  const legal = legalMoves(state);
  const epMoves = legal.filter((m) => m.isEnPassant);
  assert.equal(epMoves.length, 1);
  assert.equal(moveToSan(state, epMoves[0], legal), 'exf6');
  const after = makeMove(state, epMoves[0]);
  assert.equal(after.board[3][5], null); // captured pawn on f5 removed
});

test('en passant: target cleared after the capture and after the next move', () => {
  const state = fenToState('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3');
  const epMove = legalMoves(state).find((m) => m.isEnPassant);
  const afterEp = makeMove(state, epMove);
  // The ep target only exists immediately after a double pawn push.
  // Once the en passant capture is played, the target must be gone.
  assert.equal(afterEp.ep, null);
  const reply = { from: { r: 1, c: 7 }, to: { r: 3, c: 7 }, capture: false, isEnPassant: false, castle: null, promotion: null, isDoublePush: true };
  const afterReply = makeMove(afterEp, reply);
  // A new double push sets a fresh ep target.
  assert.deepEqual(afterReply.ep, { r: 2, c: 7 });
  // A quiet reply keeps the target cleared.
  const quiet = { from: { r: 0, c: 6 }, to: { r: 2, c: 6 }, capture: false, isEnPassant: false, castle: null, promotion: null, isDoublePush: false };
  const state2 = fenToState('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3');
  const afterEp2 = makeMove(state2, legalMoves(state2).find((m) => m.isEnPassant));
  const afterQuiet = makeMove(afterEp2, quiet);
  assert.equal(afterQuiet.ep, null);
});

// ---------------------------------------------------------------------------
// Castling (standard)
// ---------------------------------------------------------------------------

test('castling: through-check blocked, out-of-check blocked, SAN correct', () => {
  const throughCheck = fenToState('4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1');
  const castles = legalMoves(throughCheck).filter((m) => m.castle);
  assert.deepEqual(castles.map((m) => m.castle).sort(), ['q']); // f1 attacked

  const inCheck = fenToState('4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1');
  assert.equal(legalMoves(inCheck).filter((m) => m.castle).length, 0); // e1 attacked

  const free = fenToState('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const legal = legalMoves(free);
  const oo = legal.find((m) => m.castle === 'k');
  const ooo = legal.find((m) => m.castle === 'q');
  assert.equal(moveToSan(free, oo, legal), 'O-O');
  assert.equal(moveToSan(free, ooo, legal), 'O-O-O');

  const after = makeMove(free, oo);
  assert.deepEqual(after.board[7][6], { type: 'k', color: 'w' });
  assert.deepEqual(after.board[7][5], { type: 'r', color: 'w' });
  assert.equal(Object.keys(after.castling.w).length, 0);
  assert.equal(Object.keys(after.castling.b).length, 2);
});

// ---------------------------------------------------------------------------
// Castling (Chess960): rights keyed by rook home files, king off the e-file
// ---------------------------------------------------------------------------

test('chess960: kingside castling with king on b1, rook on c1', () => {
  const state = fenToState('rkrnnbqb/pppppppp/8/8/8/8/PPPPPPPP/RKRNNBQB w AaCc - 0 1');
  state.board[7][3] = null; // clear d1
  state.board[7][4] = null; // clear e1
  state.board[7][5] = null; // clear f1
  state.board[7][6] = null; // clear g1
  const castles = legalMoves(state).filter((m) => m.castle);
  // The c1 rook occupies the queenside king destination -> only O-O is legal.
  assert.deepEqual(castles.map((m) => m.castle), ['k']);
  const oo = castles[0];
  assert.deepEqual(oo.from, { r: 7, c: 1 });
  assert.deepEqual(oo.to, { r: 7, c: 6 });
  assert.equal(oo.castleRookFrom, 2);
  assert.equal(oo.castleRookTo, 5);
  assert.equal(moveToSan(state, oo), 'O-O');
  const after = makeMove(state, oo);
  assert.deepEqual(after.board[7][6], { type: 'k', color: 'w' });
  assert.deepEqual(after.board[7][5], { type: 'r', color: 'w' });
});

test('chess960: queenside castling once the c1 rook is gone', () => {
  const state = fenToState('rkrnnbqb/pppppppp/8/8/8/8/PPPPPPPP/RKRNNBQB w AaCc - 0 1');
  state.board[7][2] = null;
  state.board[7][3] = null;
  state.board[7][4] = null;
  state.board[7][5] = null;
  state.board[7][6] = null;
  const castles = legalMoves(state).filter((m) => m.castle);
  assert.deepEqual(castles.map((m) => m.castle), ['q']);
  const ooo = castles[0];
  assert.deepEqual(ooo.from, { r: 7, c: 1 });
  assert.deepEqual(ooo.to, { r: 7, c: 2 });
  assert.equal(ooo.castleRookFrom, 0);
  assert.equal(ooo.castleRookTo, 3);
  assert.equal(moveToSan(state, ooo), 'O-O-O');
  const after = makeMove(state, ooo);
  assert.deepEqual(after.board[7][2], { type: 'k', color: 'w' });
  assert.deepEqual(after.board[7][3], { type: 'r', color: 'w' });
});

test('chess960: all 960 rules-core layouts are unique and valid', () => {
  const seen = new Set();
  for (let id = 0; id < 960; id++) {
    const layout = generateChess960Layout(id);
    assert.equal(layout.length, 8, `layout ${id}: back rank must have eight squares`);
    const count = (piece) => layout.filter((entry) => entry === piece).length;
    assert.deepEqual(
      [count('k'), count('q'), count('r'), count('b'), count('n')],
      [1, 1, 2, 2, 2],
      `layout ${id}: incorrect piece counts`,
    );
    const bishops = layout.map((piece, file) => (piece === 'b' ? file : -1)).filter((file) => file >= 0);
    assert.notEqual(bishops[0] % 2, bishops[1] % 2, `layout ${id}: bishops must be on opposite colors`);
    const king = layout.indexOf('k');
    const rooks = layout.map((piece, file) => (piece === 'r' ? file : -1)).filter((file) => file >= 0);
    assert.ok(rooks[0] < king && king < rooks[1], `layout ${id}: king must sit between rooks`);
    seen.add(layout.join(','));
  }
  assert.equal(seen.size, 960, 'all 960 indices must produce distinct layouts');
  assert.throws(() => generateChess960Layout(-1), RangeError);
  assert.throws(() => generateChess960Layout(960), RangeError);
  assert.throws(() => generateChess960Layout(1.5), RangeError);
});

// ---------------------------------------------------------------------------
// Promotion
// ---------------------------------------------------------------------------

test('promotion: four choices, SAN, underpromotion', () => {
  const state = fenToState('8/P6k/8/8/8/8/8/K7 w - - 0 1');
  const legal = legalMoves(state);
  const promos = legal.filter((m) => m.from.r === 1 && m.to.r === 0);
  assert.equal(promos.length, 4);
  assert.equal(moveToSan(state, promos.find((m) => m.promotion === 'q'), legal), 'a8=Q');
  const after = makeMove(state, promos.find((m) => m.promotion === 'n'));
  assert.deepEqual(after.board[0][0], { type: 'n', color: 'w' });
});

// ---------------------------------------------------------------------------
// Draw rules
// ---------------------------------------------------------------------------

test('50-move threshold is claimable and 75-move threshold is automatic', () => {
  const at99 = fenToState('k7/8/8/8/8/8/8/K6R w - - 99 60');
  const at100 = fenToState('k7/8/8/8/8/8/8/K6R w - - 100 60');
  const at149 = fenToState('k7/8/8/8/8/8/8/K6R w - - 149 76');
  const at150 = fenToState('k7/8/8/8/8/8/8/K6R w - - 150 76');

  assert.equal(gameStatus(at99).claimableReason, null);
  assert.equal(gameStatus(at100).result, 'ongoing');
  assert.equal(gameStatus(at100).claimableReason, 'fifty-move');
  assert.equal(gameStatus(at149).result, 'ongoing');
  assert.equal(gameStatus(at149).claimableReason, 'fifty-move');
  assert.equal(gameStatus(at150).result, 'draw');
  assert.equal(gameStatus(at150).reason, 'seventy-five-move');
});

test('insufficient material is automatic, but opposite-colored bishops are not dead', () => {
  assert.equal(gameStatus(fenToState('k7/8/8/8/8/8/8/K7 w - - 0 1')).reason, 'insufficient-material');
  assert.equal(gameStatus(fenToState('k7/8/8/8/8/8/8/K6B w - - 0 1')).reason, 'insufficient-material');
  assert.equal(gameStatus(fenToState('k1b5/8/8/8/8/8/8/2K2B2 w - - 0 1')).reason, 'insufficient-material');
  // Opposite-colored bishops are NOT an automatic draw.
  assert.equal(gameStatus(fenToState('kb6/8/8/8/8/8/8/2K2B2 w - - 0 1')).result, 'ongoing');
});

test('threefold repetition is claimable; fivefold repetition is automatic', () => {
  const state = createInitialState();
  const key = positionKey(state);
  assert.equal(gameStatus(state, { [key]: 2 }).claimableReason, null);
  assert.equal(gameStatus(state, { [key]: 3 }).result, 'ongoing');
  assert.equal(gameStatus(state, { [key]: 3 }).claimableReason, 'threefold');
  assert.equal(gameStatus(state, { [key]: 4 }).claimableReason, 'threefold');
  assert.equal(gameStatus(state, { [key]: 5 }).result, 'draw');
  assert.equal(gameStatus(state, { [key]: 5 }).reason, 'fivefold');
});

test('checkmate takes priority over an automatic 75-move draw', () => {
  const checkmateAt75Moves = fenToState('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 150 3');
  const status = gameStatus(checkmateAt75Moves);
  assert.equal(status.result, 'checkmate');
  assert.equal(status.winner, 'b');
});

// ---------------------------------------------------------------------------
// Mate / stalemate
// ---------------------------------------------------------------------------

test('checkmate and stalemate detection', () => {
  const foolsMate = fenToState('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3');
  assert.equal(gameStatus(foolsMate).result, 'checkmate');
  assert.equal(gameStatus(foolsMate).winner, 'b');

  const stalemate = fenToState('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1');
  assert.equal(gameStatus(stalemate).result, 'stalemate');
});

test('SAN: mate and check suffixes', () => {
  const state = fenToState('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2');
  const legal = legalMoves(state);
  const qh4 = legal.find((m) => m.from.r === 0 && m.from.c === 3 && m.to.r === 4 && m.to.c === 7);
  assert.equal(moveToSan(state, qh4, legal), 'Qh4#');
});

// ---------------------------------------------------------------------------
// SAN disambiguation
// ---------------------------------------------------------------------------

test('SAN: file and rank disambiguation', () => {
  const knights = fenToState('k7/8/8/8/8/8/8/KN3N2 w - - 0 1');
  const knightMoves = legalMoves(knights);
  assert.equal(moveToSan(knights, knightMoves.find((m) => m.from.c === 1 && m.to.r === 6 && m.to.c === 3), knightMoves), 'Nbd2');
  assert.equal(moveToSan(knights, knightMoves.find((m) => m.from.c === 5 && m.to.r === 6 && m.to.c === 3), knightMoves), 'Nfd2');

  const rooks = fenToState('7k/8/8/8/R7/8/8/R5K1 w - - 0 1');
  const rookMoves = legalMoves(rooks);
  assert.equal(moveToSan(rooks, rookMoves.find((m) => m.from.r === 4 && m.to.r === 5), rookMoves), 'R4a3');
});

// ---------------------------------------------------------------------------
// FEN round-trips
// ---------------------------------------------------------------------------

test('FEN round-trips', () => {
  const fens = [
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
  ];
  for (const fen of fens) {
    assert.equal(stateToFen(fenToState(fen)), fen);
  }
});

test('FEN rejects malformed fields instead of silently creating corrupt positions', () => {
  const valid = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  assert.throws(() => fenToState(''), /Invalid FEN/);
  assert.throws(() => fenToState(valid + ' extra'), /4 to 6 fields/);
  assert.throws(() => fenToState('rnbqkbnr/pppppppp/44/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1'), /adjacent empty-square counts/);
  assert.throws(() => fenToState('rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1'), /exceeds 8 files/);
  assert.throws(() => fenToState(valid.replace(' w ', ' x ')), /side to move/);
  assert.throws(() => fenToState(valid.replace(' KQkq ', ' KX ')), /castling right/);
  assert.throws(() => fenToState(valid.replace(' KQkq ', ' KK ')), /duplicate castling right/);
  assert.throws(() => fenToState(valid.replace(' - 0 1', ' z9 0 1')), /en passant square/);
  assert.throws(() => fenToState(valid.replace(' - 0 1', ' e3 0 1')), /inconsistent en passant/);
  assert.throws(() => fenToState(valid.replace(' 0 1', ' -1 1')), /halfmove clock/);
  assert.throws(() => fenToState(valid.replace(' 0 1', ' +1 1')), /halfmove clock/);
  assert.throws(() => fenToState(valid.replace(' 0 1', ' 1e0 1')), /halfmove clock/);
  assert.throws(() => fenToState(valid.replace(' 0 1', ' 1.0 1')), /halfmove clock/);
  assert.throws(() => fenToState(valid.replace(' 0 1', ' 0 0')), /fullmove number/);
  assert.throws(() => fenToState(valid.replace(' 0 1', ' 0 +1')), /fullmove number/);
  assert.throws(() => fenToState(valid.replace(' 0 1', ' 0 1e0')), /fullmove number/);
});

test('FEN rejects positions without exactly one king per side or with back-rank pawns', () => {
  assert.throws(
    () => fenToState('8/8/8/8/8/8/8/4K3 w - - 0 1'),
    /exactly one black king/,
  );
  assert.throws(
    () => fenToState('4k3/8/8/8/8/8/8/4K2K w - - 0 1'),
    /exactly one white king/,
  );
  assert.throws(
    () => fenToState('4k3/8/8/8/8/8/8/P3K3 w - - 0 1'),
    /pawns cannot occupy the first or eighth rank/,
  );
  assert.throws(
    () => fenToState('P3k3/8/8/8/8/8/8/4K3 w - - 0 1'),
    /pawns cannot occupy the first or eighth rank/,
  );
});

test('FEN accepts structurally valid en passant targets for either side', () => {
  const afterBlackDouble = fenToState('rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq e6 0 2');
  assert.deepEqual(afterBlackDouble.ep, { r: 2, c: 4 });
  const afterWhiteDouble = fenToState('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 2');
  assert.deepEqual(afterWhiteDouble.ep, { r: 5, c: 4 });
});

test('FEN: X-FEN KQ rights resolve to Chess960 rooks relative to the king', () => {
  const state = fenToState('4k3/8/8/8/8/8/8/R1R1K1R1 w KQ - 0 1');
  assert.deepEqual(Object.keys(state.castling.w).sort(), ['0', '6']);
  const roundTrip = fenToState(stateToFen(state));
  assert.deepEqual(Object.keys(roundTrip.castling.w).sort(), ['0', '6']);

  const black = fenToState('r1r1k1r1/8/8/8/8/8/8/4K3 b kq - 0 1');
  assert.deepEqual(Object.keys(black.castling.b).sort(), ['0', '6']);
});

test('FEN: Shredder-FEN exact-file rights and X-FEN duplicates are handled', () => {
  const exact = fenToState('4k3/8/8/8/8/8/8/R1R1K1R1 w AG - 0 1');
  assert.deepEqual(Object.keys(exact.castling.w).sort(), ['0', '6']);
  assert.throws(
    () => fenToState('4k3/8/8/8/8/8/8/R1R1K1R1 w KG - 0 1'),
    /duplicate castling right/,
  );
  assert.throws(
    () => fenToState('4k3/8/8/8/8/8/8/4K3 w K - 0 1'),
    /kingside castling right requires a rook on that side of the king/,
  );
});

test('FEN: castling rights require the king and matching rook on their home squares', () => {
  assert.throws(
    () => fenToState('4k3/8/8/8/8/8/8/4K3 w K - 0 1'),
    /kingside castling right requires a rook on that side of the king/,
  );
  assert.throws(
    () => fenToState('4k3/8/8/8/8/8/4K3/R7 w KQ - 0 1'),
    /white castling rights require the king on its home rank/,
  );
  assert.throws(
    () => fenToState('4k3/8/8/8/8/8/8/4K2r w K - 0 1'),
    /kingside castling right requires a rook on that side of the king/,
  );
  // Chess960 Shredder-FEN rights remain valid when the king is not on e-file.
  assert.doesNotThrow(() => fenToState('rkrnnbqb/pppppppp/8/8/8/8/PPPPPPPP/RKRNNBQB w AaCc - 0 1'));
});


test('FEN rejects adjacent kings', () => {
  assert.throws(
    () => fenToState('8/8/8/8/8/8/4k3/4K3 w - - 0 1'),
    /kings cannot occupy adjacent squares/,
  );
});


test('repetition identity ignores en passant when the capture exposes the king', () => {
  // The e5 pawn is pinned to the white king by the e8 rook. e5xd6 en passant
  // would uncover check, so the en-passant right does not change legal moves.
  const pinned = fenToState('k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  const withoutEp = fenToState('k3r3/8/8/3pP3/8/8/8/4K3 w - - 0 1');
  assert.equal(legalMoves(pinned).some((move) => move.isEnPassant), false);
  assert.equal(positionKey(pinned), positionKey(withoutEp));
});


test('Chess960: castling geometry works for both sides in all 960 layouts', () => {
  for (let id = 0; id < 960; id++) {
    const layout = generateChess960Layout(id);
    const kingFile = layout.indexOf('k');
    const rookFiles = layout.map((piece, file) => piece === 'r' ? file : -1).filter((file) => file >= 0);
    const rank = (() => {
      let out = '';
      let emptyRun = 0;
      for (const piece of layout) {
        const glyph = piece === 'k' ? 'K' : piece === 'r' ? 'R' : null;
        if (!glyph) {
          emptyRun++;
          continue;
        }
        if (emptyRun) out += String(emptyRun);
        emptyRun = 0;
        out += glyph;
      }
      if (emptyRun) out += String(emptyRun);
      return out;
    })();
    const rights = rookFiles.map((file) => String.fromCharCode(65 + file)).join('');
    const fen = '4k3/8/8/8/8/8/8/' + rank + ' w ' + rights + ' - 0 1';

    for (const side of ['q', 'k']) {
      const state = fenToState(fen);
      const rookFrom = side === 'k'
        ? Math.max(...rookFiles.filter((file) => file > kingFile))
        : Math.min(...rookFiles.filter((file) => file < kingFile));
      const otherRook = rookFiles.find((file) => file !== rookFrom);
      state.board[7][otherRook] = null;

      const castle = legalMoves(state).find((move) => move.castle === side);
      assert.ok(castle, 'layout ' + id + ' must allow ' + (side === 'k' ? 'kingside' : 'queenside') + ' castling when the other rook is cleared');
      assert.equal(castle.castleRookFrom, rookFrom);

      const after = makeMove(state, castle);
      const kingTo = side === 'k' ? 6 : 2;
      const rookTo = side === 'k' ? 5 : 3;
      assert.deepEqual(after.board[7][kingTo], { type: 'k', color: 'w' }, 'layout ' + id + ': king final square');
      assert.deepEqual(after.board[7][rookTo], { type: 'r', color: 'w' }, 'layout ' + id + ': rook final square');
    }
  }
});
