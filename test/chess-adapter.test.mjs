import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCoreState, castlingRights, halfmoveClock, drawReason, drawStatus, toCoreBoard, coreMovesToEngineMoves } from '../src/chess/engineAdapter.js';
import { positionKey, fenToState, legalMoves } from '../src/chess/rules.js';

const empty = () => Array.from({ length: 8 }, () => Array(8).fill(null));
const put = (b, r, c, type, color, hasMoved = false) => { b[r][c] = { type, color, hasMoved }; };

test('castling rights come from unmoved kings and unmoved same-colour rooks on the home rank', () => {
  const b = empty();
  put(b, 7, 4, 'king', 'w'); put(b, 7, 0, 'rook', 'w'); put(b, 7, 7, 'rook', 'w', true);
  put(b, 0, 4, 'king', 'b', true); put(b, 0, 0, 'rook', 'b');
  const r = castlingRights(b);
  assert.deepEqual(r.w, { 0: true });
  assert.deepEqual(r.b, {}, 'a moved king forfeits both rights');
});

test('Chess960: rights are keyed by the actual rook file', () => {
  const b = empty();
  put(b, 7, 3, 'king', 'w'); put(b, 7, 1, 'rook', 'w'); put(b, 7, 6, 'rook', 'w');
  assert.deepEqual(castlingRights(b).w, { 1: true, 6: true });
});

test('halfmove clock counts plies since the last pawn move or capture', () => {
  const h = (pieceType, capture = false) => ({ move: { pieceType, capture } });
  assert.equal(halfmoveClock([]), 0);
  assert.equal(halfmoveClock([h('pawn'), h('knight'), h('knight')]), 2);
  assert.equal(halfmoveClock([h('knight'), h('rook', true), h('rook'), h('king')]), 2);
  assert.equal(halfmoveClock([{}, h('knight')]), 1, 'stops at an entry without move data');
});

test('buildCoreState maps pieces, en passant target and move counters', () => {
  const b = empty();
  put(b, 7, 4, 'king', 'w'); put(b, 0, 4, 'king', 'b'); put(b, 6, 0, 'pawn', 'w');
  const s = buildCoreState({ boardState: b, turn: 'b', enPassantTarget: { r: 5, c: 3, extra: 1 }, moveHistory: new Array(5).fill({ move: { pieceType: 'pawn' } }) });
  assert.equal(s.board[6][0].type, 'p');
  assert.equal(s.turn, 'b');
  assert.deepEqual(s.ep, { r: 5, c: 3 });
  assert.equal(s.fullmove, 3);
  assert.equal(s.halfmove, 0);
  assert.deepEqual(toCoreBoard(b)[7][4], { type: 'k', color: 'w' });
});

test('drawStatus: FIDE claimable and automatic draw thresholds are distinct', () => {
  const kk = empty(); put(kk, 7, 4, 'king', 'w'); put(kk, 0, 4, 'king', 'b');
  const dead = buildCoreState({ boardState: kk, turn: 'w', enPassantTarget: null, moveHistory: [] });
  assert.deepEqual(drawStatus(dead, {}), {
    automaticReason: 'insufficientMaterial',
    claimableReason: null
  });

  const b = empty(); put(b, 7, 4, 'king', 'w'); put(b, 0, 4, 'king', 'b'); put(b, 6, 0, 'pawn', 'w');
  const state = buildCoreState({ boardState: b, turn: 'w', enPassantTarget: null, moveHistory: [] });
  const key = positionKey(state);

  assert.deepEqual(drawStatus({ ...state, halfmove: 99 }, {}), { automaticReason: null, claimableReason: null });
  assert.deepEqual(drawStatus({ ...state, halfmove: 100 }, {}), { automaticReason: null, claimableReason: 'fiftyMoveRule' });
  assert.deepEqual(drawStatus({ ...state, halfmove: 149 }, {}), { automaticReason: null, claimableReason: 'fiftyMoveRule' });
  assert.deepEqual(drawStatus({ ...state, halfmove: 150 }, {}), { automaticReason: 'seventyFiveMoveRule', claimableReason: null });

  assert.deepEqual(drawStatus(state, { [key]: 2 }), { automaticReason: null, claimableReason: null });
  assert.deepEqual(drawStatus(state, { [key]: 3 }), { automaticReason: null, claimableReason: 'threefoldRepetition' });
  assert.deepEqual(drawStatus(state, { [key]: 4 }), { automaticReason: null, claimableReason: 'threefoldRepetition' });
  assert.deepEqual(drawStatus(state, { [key]: 5 }), { automaticReason: 'fivefoldRepetition', claimableReason: null });
});

test('drawReason remains a compatibility helper for automatic and claimable draw reasons', () => {
  const b = empty(); put(b, 7, 4, 'king', 'w'); put(b, 0, 4, 'king', 'b'); put(b, 6, 0, 'pawn', 'w');
  const state = buildCoreState({ boardState: b, turn: 'w', enPassantTarget: null, moveHistory: [] });
  assert.equal(drawReason({ ...state, halfmove: 100 }, {}), 'fiftyMoveRule');
  assert.equal(drawReason(state, { [positionKey(state)]: 3 }), 'threefoldRepetition');
  assert.equal(drawReason({ ...state, halfmove: 150 }, {}), 'seventyFiveMoveRule');
});


test('FEN playback adapter preserves side to move, castling rights and en passant', async () => {
  const { fenToState } = await import('../src/chess/rules.js');
  const { fenStateToEnginePosition } = await import('../src/chess/engineAdapter.js');
  const state = fenToState('r3k2r/8/8/3pP3/8/8/8/R3K2R w KQkq d6 7 23');
  const position = fenStateToEnginePosition(state);
  assert.equal(position.turn, 'w');
  assert.equal(position.board[7][4].type, 'king');
  assert.equal(position.board[7][4].hasMoved, false);
  assert.equal(position.board[7][0].hasMoved, false);
  assert.equal(position.board[7][7].hasMoved, false);
  assert.deepEqual(position.enPassantTarget, { r: 2, c: 3, color: 'b', pawnR: 3, pawnC: 3 });
  assert.equal(position.halfmove, 7);
  assert.equal(position.fullmove, 23);
});


test('FEN adapter retains imported move counters until a pawn move or capture resets them', () => {
  const b = empty();
  put(b, 7, 4, 'king', 'w'); put(b, 0, 4, 'king', 'b');
  const knight = { move: { pieceType: 'knight', capture: false } };
  const state = buildCoreState({ boardState: b, turn: 'b', enPassantTarget: null, moveHistory: [knight], baseHalfmove: 7, baseFullmove: 23, baseTurn: 'b' });
  assert.equal(state.halfmove, 8);
  assert.equal(state.fullmove, 24);
  const reset = buildCoreState({ boardState: b, turn: 'w', enPassantTarget: null, moveHistory: [{ move: { pieceType: 'pawn', capture: false } }], baseHalfmove: 7, baseFullmove: 23, baseTurn: 'b' });
  assert.equal(reset.halfmove, 0);
  assert.equal(reset.fullmove, 24);
});

test('Chess960 FEN adapter preserves castling rights for non-corner rooks', async () => {
  const { fenToState } = await import('../src/chess/rules.js');
  const { fenStateToEnginePosition } = await import('../src/chess/engineAdapter.js');
  const state = fenToState('4k3/8/8/8/8/8/8/1R1K2R1 w BG - 0 1');
  const position = fenStateToEnginePosition(state);
  assert.equal(position.board[7][3].type, 'king');
  assert.equal(position.board[7][3].hasMoved, false);
  assert.equal(position.board[7][1].hasMoved, false);
  assert.equal(position.board[7][6].hasMoved, false);
});

test('FEN adapter marks kings and rooks away from their home squares as moved', async () => {
  const { fenToState } = await import('../src/chess/rules.js');
  const { fenStateToEnginePosition } = await import('../src/chess/engineAdapter.js');
  const state = fenToState('4k3/8/8/8/8/8/4K3/7R w - - 0 1');
  const position = fenStateToEnginePosition(state);
  assert.equal(position.board[6][4].hasMoved, true, 'A king away from its home rank cannot regain castling rights by returning');
  assert.equal(position.board[7][7].hasMoved, true, 'A rook without a castling right cannot regain it by moving back');
});


test('Chess960: engine move mapping keeps a castle distinct from a king step to the same square', () => {
  const state = fenToState('4k3/8/8/8/8/8/8/5K1R w H - 0 1');
  const sameDestination = legalMoves(state).filter((move) =>
    move.from.r === 7 && move.from.c === 5 && move.to.r === 7 && move.to.c === 6
  );
  assert.equal(sameDestination.length, 2, 'the core exposes both the ordinary king step and castling');
  assert.deepEqual(sameDestination.map((move) => move.castle), [null, 'k']);

  const mapped = coreMovesToEngineMoves(sameDestination);
  assert.equal(mapped.length, 2, 'the engine must not collapse distinct legal moves with the same coordinates');
  assert.deepEqual(mapped.map((move) => move.castle), [false, true]);
  assert.equal(mapped[1].rookFromC, 7);
  assert.equal(mapped[1].rookToC, 5);
});
