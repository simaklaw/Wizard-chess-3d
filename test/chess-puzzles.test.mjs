import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('Chess puzzles: engine exposes scenario APIs used by the puzzle loader', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(engineJs.includes('setupCustomScenario:'), 'engine must expose setupCustomScenario');
  assert.ok(engineJs.includes('setSinglePlayerSide:'), 'engine must expose setSinglePlayerSide');
});

test('Chess puzzles: curated scenarios (mate in 1 and mate in 2) are self-consistent', () => {
  const pz = fs.readFileSync(path.join(ROOT, 'src/chessPuzzles.ts'), 'utf-8');
  assert.ok(pz.includes('export const MATE_IN_ONE_PUZZLES'), 'mate-in-1 list must be exported');
  assert.ok(pz.includes('export const MATE_IN_TWO_PUZZLES'), 'mate-in-2 list must be exported');
  assert.ok(pz.includes('export const ALL_PUZZLES'), 'combined list must be exported');
  assert.ok(pz.includes('wizard_chess_puzzles_solved'), 'solved progress must persist');
  assert.ok(pz.includes('export function loadSolvedPuzzles'), 'loader helper must exist');
  assert.ok(pz.includes('export function markPuzzleSolved'), 'solver helper must exist');
  for (const id of [
    'pawn-backrank-white',
    'queen-backrank-white',
    'queen-takes-black',
    'queen-mate-corner-a8',
    'queen-mate-corner-h8',
    'queen-mate-corner-a1',
    'king-queen-corner',
    'king-queen-back'
  ]) {
    assert.ok(pz.includes("id: '" + id + "'"), 'puzzle ' + id + ' must exist');
  }
  assert.equal(pz.split('par: 1').length - 1, 6, 'six mate-in-1 puzzles');
  assert.equal(pz.split('par: 2').length - 1, 2, 'two mate-in-2 puzzles');
  const kings = (pz.match(/type: 'king'/g) || []).length;
  assert.ok(kings >= 16, 'every puzzle needs both kings, got ' + kings + ' across puzzles');
});

test('Chess puzzles: drawer UI, wiring, styles and bilingual i18n', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  for (const requiredId of ['puzzle-panel', 'puzzle-status', 'btn-puzzle-load', 'btn-puzzle-restart']) {
    assert.ok(appTsx.includes('id="' + requiredId + '"'), 'puzzle UI is missing #' + requiredId);
  }
  assert.ok(appTsx.includes('handleLoadPuzzle'), 'App must load puzzles');
  assert.ok(appTsx.includes('setupCustomScenario'), 'App must call the engine scenario API');
  assert.ok(appTsx.includes('markPuzzleSolved'), 'App must persist solved puzzles');
  assert.ok(appTsx.includes('if (isPuzzleActiveRef.current) return;'), 'puzzle results must not pollute Elo stats');
  assert.ok(appTsx.includes('ALL_PUZZLES.find((p) => p.id === pid)'), 'par check must look up the active scenario');
  assert.ok(appTsx.includes('getMoveHistoryNotation'), 'player plies must be counted from the history');

  assert.ok(stylesCss.includes('.puzzle-status'), 'styles.css must style .puzzle-status');
  assert.ok(stylesCss.includes('.puzzle-actions'), 'styles.css must style .puzzle-actions');

  assert.ok(i18nTs.includes("puzzleTitle: 'Пазлы'"), 'ru translation for puzzleTitle');
  assert.ok(i18nTs.includes("puzzleLoad: 'Загрузить пазл'"), 'ru translation for puzzleLoad');
  assert.ok(i18nTs.includes("puzzleSolved: 'Solved! Checkmate delivered.'"), 'en translation for puzzleSolved');
  assert.ok(i18nTs.includes('puzzleTryAgain'), 'i18n must define puzzleTryAgain');
  assert.ok(i18nTs.includes("puzzleTryAgain: 'Не в этот раз"), 'ru translation for puzzleTryAgain');
});
