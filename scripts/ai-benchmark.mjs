/**
 * Reproducible, dependency-free AI smoke benchmark.
 * Run: npm run benchmark:ai
 *
 * This measures search behavior on a small fixed suite. It is not an Elo test:
 * positions are tactical regression probes, not a statistically valid rating set.
 */
import { performance } from 'node:perf_hooks';
import { fenToState, legalMoves, makeMove, isKingInCheck } from '../src/chess/rules.js';
import { searchBestMove } from '../src/chess/aiSearch.js';

const toUci = (move) => {
  if (!move) return null;
  const square = ({ r, c }) => 'abcdefgh'[c] + String(8 - r);
  return square(move.from) + square(move.to) + (move.promotion || '');
};

const hasMateInOne = (state) => legalMoves(state).some((move) => {
  const next = makeMove(state, move);
  return isKingInCheck(next, next.turn) && legalMoves(next).length === 0;
});

const cases = [
  {
    name: 'mate-in-one',
    fen: '6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1',
    depth: 2,
    expected: (state, move) => toUci(move) === 'e1e8',
    requirement: 'find the forced rook mate e1e8',
  },
  {
    name: 'poisoned-pawn',
    fen: 'k7/8/4p3/3p4/8/8/8/3QK3 w - - 0 1',
    depth: 2,
    expected: (_state, move) => toUci(move) !== 'd1d5',
    requirement: 'do not take the poisoned pawn with Qxd5',
  },
  {
    name: 'avoid-back-rank-mate',
    fen: '6k1/5ppp/8/8/8/8/8/R3K3 b - - 0 1',
    depth: 3,
    expected: (state, move) => !hasMateInOne(makeMove(state, move)),
    requirement: 'choose a move that does not allow immediate mate',
  },
  {
    name: 'opening-position',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    depth: 3,
    expected: (state, move) => legalMoves(state).some((candidate) =>
      toUci(candidate) === toUci(move)),
    requirement: 'return a legal opening move',
  },
  {
    name: 'quiet-check-evasion',
    fen: 'k7/8/8/8/8/2b5/8/R3K3 w - - 0 1',
    depth: 2,
    expected: (state, move) => !isKingInCheck(makeMove(state, move), 'w'),
    requirement: 'escape check using a legal evasion, including quiet moves',
  },
  {
    name: 'mate-at-fifty-move-boundary',
    fen: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 99 1',
    depth: 1,
    expected: (state, move) => {
      const next = makeMove(state, move);
      return isKingInCheck(next, next.turn) && legalMoves(next).length === 0;
    },
    requirement: 'deliver checkmate rather than score a fifty-move draw',
  },
];

const results = cases.map((entry) => {
  const state = fenToState(entry.fen);
  const started = performance.now();
  const result = searchBestMove(state, {
    depth: entry.depth,
    jitter: 0,
    nodeLimit: 150000,
    timeLimitMs: 1800,
  });
  const elapsedMs = Math.round((performance.now() - started) * 100) / 100;
  const passed = Boolean(result.move) && entry.expected(state, result.move);
  return {
    name: entry.name,
    passed,
    requirement: entry.requirement,
    bestMove: toUci(result.move),
    scoreCp: result.score,
    completedDepth: result.depth,
    nodes: result.nodes,
    elapsedMs,
  };
});

const report = {
  benchmark: 'wizard-chess-ai-regression-v2',
  ratingClaim: false,
  note: 'Tactical regression suite only; not an Elo estimate or engine-strength rating.',
  cases: results,
  passed: results.filter((item) => item.passed).length,
  total: results.length,
};
console.log(JSON.stringify(report, null, 2));
if (report.passed !== report.total) process.exitCode = 1;


// Compare the actual search profiles against the same positions. This is a
// repeatable behavior/performance probe, not an Elo estimate. The beginner
// row measures its search path only (the UI engine deliberately injects
// random legal moves 28% of the time); novice is intentionally random-only.
const searchProfiles = [
  { id: 'beginner-search-path', depth: 1, jitter: 32 },
  { id: 'intermediate', depth: 2, jitter: 10, timeLimitMs: 600 },
  { id: 'advanced', depth: 3, jitter: 3, timeLimitMs: 1200 },
  { id: 'master', depth: 4, jitter: 0, timeLimitMs: 1500 },
  { id: 'legend', depth: 5, jitter: 0, timeLimitMs: 2500 },
];

const profileCases = [
  cases.find((entry) => entry.name === 'mate-in-one'),
  cases.find((entry) => entry.name === 'poisoned-pawn'),
  cases.find((entry) => entry.name === 'avoid-back-rank-mate'),
  cases.find((entry) => entry.name === 'quiet-check-evasion'),
];

const profileRuns = [];
for (const profile of searchProfiles) {
  for (const entry of profileCases) {
    const state = fenToState(entry.fen);
    const started = performance.now();
    const result = searchBestMove(state, {
      ...profile,
      nodeLimit: 150000,
    });
    const elapsedMs = Math.round((performance.now() - started) * 100) / 100;
    const legal = Boolean(result.move) && legalMoves(state).some((candidate) =>
      toUci(candidate) === toUci(result.move));
    const passed = legal && (
      entry.name !== 'mate-in-one' || toUci(result.move) === 'e1e8'
    ) && (
      entry.name !== 'quiet-check-evasion' ||
      !isKingInCheck(makeMove(state, result.move), state.turn)
    );
    profileRuns.push({
      profile: profile.id,
      position: entry.name,
      passed,
      bestMove: toUci(result.move),
      scoreCp: result.score,
      completedDepth: result.depth,
      nodes: result.nodes,
      elapsedMs,
    });
  }
}

report.profileMatrix = {
  note: 'Same four positions for each search-based tier. Beginner excludes its intentional 28% random-move branch; novice is random-only and is not a search profile.',
  runs: profileRuns,
  passed: profileRuns.filter((item) => item.passed).length,
  total: profileRuns.length,
};
if (report.profileMatrix.passed !== report.profileMatrix.total) process.exitCode = 1;
console.log(JSON.stringify(report, null, 2));
