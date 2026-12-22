import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('Statistics & Elo: engine announces finished games once, bus types the event', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const engineBusTs = fs.readFileSync(path.join(ROOT, 'src/engineBus.ts'), 'utf-8');

  assert.ok(engineJs.includes('function announceGameEnd('), 'engine must define announceGameEnd');
  assert.ok(engineJs.includes("emitEngineEvent('gameEnded'"), 'engine must emit the gameEnded event');
  assert.ok(engineJs.includes('let gameEndRecorded = false;'), 'engine must guard against double announcements');
  assert.ok(engineJs.includes("announceGameEnd('draw', drawState.automaticReason, null);"), 'automatic draw endings must preserve their FIDE reason');
  assert.ok(engineJs.includes("announceGameEnd('draw', reason, null);"), 'claimed draws must be announced with their claim reason');
  assert.ok(engineJs.includes('function claimDraw()'), 'the engine must expose an explicit draw-claim flow');
  assert.ok(engineJs.includes("announceGameEnd('draw', 'stalemate', null);"), 'stalemate must be announced');
  assert.ok(engineJs.includes("winnerColor === playerColor ? 'win' : 'loss', 'checkmate'"), 'checkmate must map to win/loss for the player');
  assert.ok(engineJs.includes("'timeout', winnerColor"), 'flag fall must be announced');
  const resets = engineJs.split('gameEndRecorded = false;').length - 1;
  assert.ok(resets >= 3, 'new game / custom scenario / undo must re-arm the guard, got ' + resets);
  assert.ok(engineJs.includes('gameEndRecorded = gameOver;'), 'restoring a finished save must not double-count');

  assert.ok(engineBusTs.includes('gameEnded'), 'EngineEventMap must declare gameEnded');
  assert.ok(engineBusTs.includes("'checkmate' | 'stalemate' | 'draw' | 'timeout'"), 'bus must retain standard finish reasons');
  assert.ok(engineBusTs.includes("'fivefoldRepetition'") && engineBusTs.includes("'seventyFiveMoveRule'"), 'bus must type automatic FIDE draw reasons');
});

test('Statistics & Elo: chessStats module implements persisting Elo (K=32) per AI level', () => {
  const statsTs = fs.readFileSync(path.join(ROOT, 'src/chessStats.ts'), 'utf-8');

  assert.ok(statsTs.includes('wizard_chess_stats_v1'), 'stats must persist under the wizard_chess_stats_v1 key');
  assert.ok(statsTs.includes('export function recordGameResult('), 'stats module must export recordGameResult');
  assert.ok(statsTs.includes('export function loadStats('), 'stats module must export loadStats');
  assert.ok(statsTs.includes('export function resetStats('), 'stats module must export resetStats');
  assert.ok(statsTs.includes('export function getOpponentRating('), 'stats module must export getOpponentRating');
  assert.ok(statsTs.includes('K_FACTOR = 32'), 'Elo update must use K=32');
  assert.ok(statsTs.includes('Math.pow(10,'), 'expected score must use the classic Elo formula');
  for (const level of ['novice', 'beginner', 'intermediate', 'advanced', 'master', 'legend']) {
    assert.ok(statsTs.includes(level + ':'), 'stats module must map AI level ' + level);
  }
  assert.ok(statsTs.includes('function sanitize('), 'corrupt storage must be sanitized');
});

test('Statistics & Elo: drawer stats card, wiring, styles and bilingual i18n', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  for (const requiredId of ['stats-panel', 'stats-grid', 'stat-rating', 'stat-record', 'stat-streak', 'stat-best', 'btn-stats-reset']) {
    assert.ok(appTsx.includes('id="' + requiredId + '"'), 'Missing stats UI element #' + requiredId);
  }
  assert.ok(appTsx.includes("onEngineEvent('gameEnded'"), 'App must subscribe to gameEnded');
  assert.ok(appTsx.includes('recordGameResult'), 'App must record finished games');
  assert.ok(appTsx.includes('handleResetStats'), 'App must wire the reset button');
  assert.ok(appTsx.includes("payload.gameMode !== 'single'"), 'multiplayer-like sessions must not pollute stats');

  assert.ok(stylesCss.includes('.stats-grid'), 'styles.css must style .stats-grid');
  assert.ok(stylesCss.includes('.stat-value'), 'styles.css must style .stat-value');
  assert.ok(stylesCss.includes('.stats-caption'), 'styles.css must style .stats-caption');

  assert.ok(i18nTs.includes('statsTitle'), 'i18n must define statsTitle');
  assert.ok(i18nTs.includes('statsRating'), 'i18n must define statsRating');
  assert.ok(i18nTs.includes("statsTitle: 'Статистика'"), 'ru translation for statsTitle');
  assert.ok(i18nTs.includes("statsRating: 'Рейтинг Эло'"), 'ru translation for statsRating');
  assert.ok(i18nTs.includes("statsReset: 'Сбросить статистику'"), 'ru translation for statsReset');
});
