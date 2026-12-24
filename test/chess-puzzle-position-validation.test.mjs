import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { legalMoves, makeMove, gameStatus } from '../src/chess/rules.js';

const source = fs.readFileSync(path.join(process.cwd(), 'src/chessPuzzles.ts'), 'utf8');
const typeMap = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };

function readScenarios() {
  const scenarios = [];
  const blockPattern = /id: '([^']+)'[\\s\\S]*?playerColor: '([wb])'[\\s\\S]*?par: (\\d+)[\\s\\S]*?pieces: \\[([\\s\\S]*?)\\n    \\]/g;
  for (const match of source.matchAll(blockPattern)) {
    const pieces = [...match[4].matchAll(/\\{ type: '(pawn|knight|bishop|rook|queen|king)', color: '([wb])', r: (\\d+), c: (\\d+) \\}/g)]
      .map((piece) => ({ type: typeMap[piece[1]], color: piece[2], r: Number(piece[3]), c: Number(piece[4]) }));
    scenarios.push({ id: match[1], playerColor: match[2], par: Number(match[3]), pieces });
  }
  return scenarios;
}

function toState(scenario) {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const piece of scenario.pieces) {
    assert.ok(piece.r >= 0 && piece.r < 8 && piece.c >= 0 && piece.c < 8, scenario.id + ': piece outside board');
    assert.equal(board[piece.r][piece.c], null, scenario.id + ': overlapping pieces');
    board[piece.r][piece.c] = { type: piece.type, color: piece.color };
  }
  return { board, turn: scenario.playerColor, castling: { w: {}, b: {} }, ep: null, halfmove: 0, fullmove: 1 };
}

function isMateFor(state, color) {
  const status = gameStatus(state);
  return status.result === 'checkmate' && status.winner === color;
}

function hasMateInOne(state, color) {
  return legalMoves(state).some((move) => isMateFor(makeMove(state, move), color));
}

function hasForcedMateInTwo(state, color) {
  const firstMoves = legalMoves(state);
  return firstMoves.some((first) => {
    const afterFirst = makeMove(state, first);
    if (isMateFor(afterFirst, color)) return true;
    const replies = legalMoves(afterFirst);
    if (replies.length === 0) return false;
    return replies.every((reply) => hasMateInOne(makeMove(afterFirst, reply), color));
  });
}

test('Every curated puzzle has a legal, non-overlapping position with exactly one king per side', () => {
  const scenarios = readScenarios();
  assert.equal(scenarios.length, 8, 'all eight currently curated puzzles must be parsed');
  for (const scenario of scenarios) {
    const state = toState(scenario);
    for (const color of ['w', 'b']) {
      const kings = state.board.flat().filter((piece) => piece?.type === 'k' && piece.color === color);
      assert.equal(kings.length, 1, scenario.id + ': exactly one ' + color + ' king');
    }
    assert.notEqual(gameStatus(state).result, 'checkmate', scenario.id + ': puzzle must not start already checkmated');
    assert.ok(legalMoves(state).length > 0, scenario.id + ': side to move must have a legal move');
  }
});

test('Every curated mate puzzle is actually solvable within its declared par against every legal reply', () => {
  const scenarios = readScenarios();
  for (const scenario of scenarios) {
    const state = toState(scenario);
    const solvable = scenario.par === 1
      ? hasMateInOne(state, scenario.playerColor)
      : scenario.par === 2
        ? hasForcedMateInTwo(state, scenario.playerColor)
        : false;
    assert.ok(solvable, scenario.id + ': no verified mate found within par=' + scenario.par);
  }
});
