import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

test('Simplified Single-Player HUD in src/App.tsx excludes speed sliders, notation script bar, and multiplayer lobby', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');

  // Must include simplified game & camera controls
  for (const requiredId of [
    'btn-side-toggle',
    'btn-ai-move',
    'btn-reset',
    'btn-cam-player',
    'btn-cam-top',
    'btn-cam-side',
    'btn-cam-wide',
    'btn-hide-ui',
    'controls-hint',
    'captured-tray'
  ]) {
    assert.ok(appTsx.includes(`id="${requiredId}"`), `Missing required HUD control #${requiredId}`);
  }

  // Must NOT include camera speed sliders, script mode bar, or multiplayer lobby
  for (const forbiddenId of [
    'cam-speed-wrap',
    'input-cam-speed',
    'rot-speed-wrap',
    'input-rot-speed',
    'script-bar',
    'btn-script-modal',
    'btn-script-prev',
    'btn-script-next',
    'btn-lobby',
    'lobby-modal',
    'room-pill',
    'btn-checkmate-stepback'
  ]) {
    assert.ok(!appTsx.includes(forbiddenId), `Forbidden UI element #${forbiddenId} found in App.tsx`);
  }
});

test('All 7 compressed 3D assets (.glb.gz) gunzip to valid glTF 2.0 binary models', () => {
  const expectedModels = [
    'option8_cathedral',
    'pawn_white',
    'rook_white',
    'knight_white',
    'bishop_white',
    'queen_white',
    'king_white'
  ];

  for (const name of expectedModels) {
    const gzPath = path.join(ROOT, 'public/assets/glb', `${name}.glb.gz`);
    assert.ok(fs.existsSync(gzPath), `Missing 3D asset ${gzPath}`);
    const gzBuf = fs.readFileSync(gzPath);
    assert.ok(gzBuf.length > 1000, `Asset ${name}.glb.gz is unexpectedly small`);
    const glbBuf = zlib.gunzipSync(gzBuf);

    const magic = glbBuf.toString('ascii', 0, 4);
    const version = glbBuf.readUInt32LE(4);
    const totalLen = glbBuf.readUInt32LE(8);
    assert.equal(magic, 'glTF', `Invalid glTF magic header for ${name}`);
    assert.equal(version, 2, `Invalid glTF version for ${name}`);
    assert.equal(totalLen, glbBuf.length, `Mismatched glTF byte length for ${name}`);
  }
});

test('Wizard Chess piece-specific capture styles, audio synthesizers, and checkmate choreography are verified', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const audioTs = fs.readFileSync(path.join(ROOT, 'src/wizardChessAudio.ts'), 'utf-8');

  // 1. Audio synthesizers: visceral heavy stone impact, checkmate king topple thud, and rook siege rumble
  assert.ok(audioTs.includes('playHeavyStoneImpact'), 'Missing playHeavyStoneImpact in audio engine');
  assert.ok(audioTs.includes('playKingToppleThud'), 'Missing playKingToppleThud in audio engine');
  assert.ok(audioTs.includes('playRookSiegeRumble'), 'Missing playRookSiegeRumble in audio engine');

  // 2. Piece-specific attack profiles and kinematics in wizardChessEngine.js
  assert.ok(engineJs.includes("piece.type === 'knight'"), 'Missing Knight specific capture logic');
  assert.ok(engineJs.includes("piece.type === 'bishop'"), 'Missing Bishop specific capture logic');
  assert.ok(engineJs.includes("piece.type === 'rook'"), 'Missing Rook specific capture logic');
  assert.ok(engineJs.includes("piece.type === 'queen'"), 'Missing Queen specific capture logic');

  // Knight leaps high and cleaves downward from above onto defender's head
  assert.ok(engineJs.includes('leapElev') || engineJs.includes('jumpProg'), 'Missing Knight jump elevation');
  assert.ok(engineJs.includes('sparkHeight'), 'Missing Knight head-level spark cleave');

  // Queen 360° pirouette spin with golden spark flourish
  assert.ok(engineJs.includes('spinEased * Math.PI * 2'), 'Missing Queen 360 pirouette spin');

  // Rook siege charge with bulldozing displacement shove
  assert.ok(engineJs.includes('playRookSiegeRumble'), 'Missing Rook siege rumble audio trigger');
  assert.ok(engineJs.includes('maxShove'), 'Missing Rook siege shove displacement');

  // 3. Dramatic Checkmate sequence: King falls and lies motionless, victor occupies his square, dynamic zoom
  assert.ok(engineJs.includes('playKingToppleThud'), 'Missing checkmate King topple audio trigger');
  assert.ok(engineJs.includes('stopAllAction'), 'Missing King motionless freeze in checkmate');
  assert.ok(engineJs.includes('createCheckmateAttackPlan(homePos, attackerStartPos, 0.36)'), 'Missing safe checkmate attacker approach planner');
  assert.ok(engineJs.includes('attackerPiece.mesh.position.lerpVectors(attackerStartPos, attackerStandOffPos, approachEase)'), 'Missing attacker stop outside the fallen King pedestal');
  assert.ok(engineJs.includes("playPieceClip(attackerPiece, 'Attack', false, 0.10)"), 'Missing baked attacker strike animation');
  assert.ok(engineJs.includes('checkmateState.strikeContactTriggered = true'), 'Missing contact-synchronized King reaction');
  assert.ok(engineJs.includes('checkmateState.attackerMinSeparation = Math.min('), 'Missing attacker/King clearance telemetry');
  const checkmateFinishStart = engineJs.indexOf('if (elapsed >= tFallTotal + contactElapsed)');
  const checkmateFinishEnd = engineJs.indexOf('showCheckmateBanner(actualWinner, defeatedColor);', checkmateFinishStart);
  const checkmateFinish = engineJs.slice(checkmateFinishStart, checkmateFinishEnd);
  assert.ok(checkmateFinishStart >= 0 && checkmateFinishEnd > checkmateFinishStart, 'checkmate fall completion must be present');
  assert.ok(!checkmateFinish.includes('boardState[kingR][kingC] = null'), 'The toppled King must remain on its real board square');
});

test('Capture attack phase in stepMove declares atkClipTime and handles all piece types', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');

  // Verify atkClipTime is declared in the strike phase before usage
  const strikePhaseIdx = engineJs.indexOf("phaseName = 'strike';");
  assert.ok(strikePhaseIdx !== -1, "phaseName = 'strike' must exist in engine");
  const atkClipTimeDeclIdx = engineJs.indexOf("const atkClipTime = (elapsed - tApproach) * atkProfile.timeScale;", strikePhaseIdx);
  assert.ok(atkClipTimeDeclIdx !== -1, "atkClipTime must be declared at the start of strike phase");

  // Verify all piece-specific capture branches reference valid timing constants
  for (const pieceType of ['knight', 'bishop', 'rook', 'queen', 'pawn', 'king']) {
    const profileMatch = engineJs.includes(`${pieceType}:`);
    assert.ok(profileMatch, `ATTACK_SYNC_PROFILES must contain profile for ${pieceType}`);
  }
});

test('Camera preset locking, dedicated zoom controls (+/-), and Russian/English bilingual localization are fully wired', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  // 1. UI elements present in App.tsx
  assert.ok(appTsx.includes('id="btn-lang-toggle"'), 'App.tsx must include #btn-lang-toggle');
  assert.ok(appTsx.includes('id="btn-zoom-in"'), 'App.tsx must include #btn-zoom-in');
  assert.ok(appTsx.includes('id="btn-zoom-out"'), 'App.tsx must include #btn-zoom-out');

  // 2. Camera lock logic in engine: locks orbit/zoom/pan on presets, enables on 'player'
  assert.ok(engineJs.includes('updateOrbitControlsLock'), 'wizardChessEngine.js must have updateOrbitControlsLock');
  assert.ok(engineJs.includes('zoomCamera'), 'wizardChessEngine.js must have zoomCamera');
  assert.ok(engineJs.includes('zoomIn'), 'wizardChessEngine.js must have zoomIn');
  assert.ok(engineJs.includes('zoomOut'), 'wizardChessEngine.js must have zoomOut');
  assert.ok(engineJs.includes('orbitControls.touches = {'), 'wizardChessEngine.js must configure orbitControls.touches');
  assert.ok(engineJs.includes('THREE.TOUCH.NONE'), 'wizardChessEngine.js must lock touch gestures with TOUCH.NONE');

  // 3. Exposed API on window.wizardChess
  assert.ok(engineJs.includes('isCameraLocked'), 'window.wizardChess must expose isCameraLocked');
  assert.ok(engineJs.includes('getCurrentCameraPreset'), 'window.wizardChess must expose getCurrentCameraPreset');
  assert.ok(engineJs.includes('setLanguage'), 'window.wizardChess must expose setLanguage');

  // 4. Bilingual translations dictionary in src/i18n.ts
  assert.ok(i18nTs.includes("ru: {"), 'i18n.ts must define Russian translations');
  assert.ok(i18nTs.includes("en: {"), 'i18n.ts must define English translations');
  assert.ok(i18nTs.includes("brandTitle: 'Wizard Chess'"), 'i18n.ts must have Wizard Chess brand title preserved in Russian');
  assert.ok(i18nTs.includes("Ход белых"), 'i18n.ts must have Russian turn string');
  assert.ok(i18nTs.includes("Мат — Победа белых"), 'i18n.ts must have Russian checkmate string');
});

test('Procedural movement audio: two-phase piece transit slide whisper and tactile landing placement click are synthesized and integrated', () => {
  const audioTs = fs.readFileSync(path.join(ROOT, 'src/wizardChessAudio.ts'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');

  // 1. Audio engine procedural synthesizers exist
  assert.ok(audioTs.includes('playPieceSlide('), 'wizardChessAudio.ts must define playPieceSlide');
  assert.ok(audioTs.includes('playPiecePlacement('), 'wizardChessAudio.ts must define playPiecePlacement');

  // 2. Synthesizer acoustic layers
  assert.ok(audioTs.includes('seamRipple'), 'playPieceSlide must feature granular sliding seam ripple texture');
  assert.ok(audioTs.includes('clickFilter'), 'playPiecePlacement must feature transient click filter');
  assert.ok(audioTs.includes('bodyOsc'), 'playPiecePlacement must feature resonant piece body oscillator');
  assert.ok(audioTs.includes('thudOsc'), 'playPiecePlacement must feature altar board contact thud');

  // 3. Engine integration during moves and touchdown
  assert.ok(engineJs.includes('wizardChessAudio.playPieceSlide(startPos'), 'engine must trigger playPieceSlide at start of movement');
  assert.ok(engineJs.includes('wizardChessAudio.playPiecePlacement(endPos'), 'engine must trigger playPiecePlacement upon reaching destination');
  assert.ok(engineJs.includes("wizardChessAudio.playPiecePlacement(castleRookEndPos, 'rook')"), 'engine must trigger placement sound for castling rook');
});

test('Glowing crimson laser threat indicator, chess clocks for all disciplines, Chess960, and AI levels (Novice to Legend) are verified', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  // 1. Check Threat Glowing Crimson Laser Beam Indicator
  assert.ok(engineJs.includes('getCheckAttackers('), 'engine must implement getCheckAttackers');
  assert.ok(engineJs.includes('showCheckLaserBeams('), 'engine must implement showCheckLaserBeams');
  assert.ok(engineJs.includes('clearCheckLaserBeams('), 'engine must implement clearCheckLaserBeams');
  assert.ok(engineJs.includes('activeCheckBeams'), 'engine must track activeCheckBeams');
  assert.ok(engineJs.includes('checkLaserGroup'), 'engine must have checkLaserGroup in scene');
  assert.ok(engineJs.includes('0xff1e38') || engineJs.includes('0xff1028'), 'engine must use crimson laser materials');

  // 2. Dual Digital Chess Clocks for all disciplines
  assert.ok(appTsx.includes('id="chess-clocks"'), 'App.tsx must include #chess-clocks beside turn status pill');
  assert.ok(appTsx.includes('id="clock-time-w"'), 'App.tsx must include #clock-time-w');
  assert.ok(appTsx.includes('id="clock-time-b"'), 'App.tsx must include #clock-time-b');
  assert.ok(stylesCss.includes('.chess-clock-pill'), 'styles.css must style .chess-clock-pill');
  assert.ok(stylesCss.includes('.clock-box.critical'), 'styles.css must have critical pulsing low-time state');
  const timeControlsJs = fs.readFileSync(path.join(ROOT, 'src/chess/timeControls.js'), 'utf-8');
  assert.ok(timeControlsJs.includes('TIME_CONTROLS'), 'timeControls module must define TIME_CONTROLS dictionary');
  assert.ok(timeControlsJs.includes('formatClockTime'), 'timeControls module must implement formatClockTime');
  assert.ok(timeControlsJs.includes('bullet_1_0') && timeControlsJs.includes('blitz_5_3') && timeControlsJs.includes('rapid_10_0') && timeControlsJs.includes('classical_60_0'), 'timeControls module must cover bullet, blitz, rapid, and classical disciplines');
  assert.ok(engineJs.includes("from './chess/timeControls.js'"), 'engine must import TIME_CONTROLS from the pure module');
  assert.ok(engineJs.includes('stepChessClocks('), 'engine must implement stepChessClocks in loop');
  assert.ok(engineJs.includes('triggerTimeoutVictory('), 'engine must implement flag fall timeout victory');

  // 3. Fischer Random Chess (Chess960) Generator
  assert.ok(engineJs.includes('generateChess960BackRow('), 'engine must implement generateChess960BackRow');
  assert.ok(appTsx.includes('id="select-game-variant"'), 'App.tsx must include #select-game-variant dropdown');
  assert.ok(appTsx.includes('value="chess960"'), 'App.tsx must offer chess960 variant');

  // 4. AI Difficulty Levels: Novice to Legend
  assert.ok(appTsx.includes('id="select-ai-difficulty"'), 'App.tsx must include #select-ai-difficulty');
  for (const diff of ['novice', 'beginner', 'intermediate', 'advanced', 'master', 'legend']) {
    assert.ok(appTsx.includes(`value="${diff}"`), `App.tsx must support difficulty option ${diff}`);
    assert.ok(i18nTs.includes(diff) || i18nTs.includes(`diff${diff[0].toUpperCase()}${diff.slice(1)}`), `i18n.ts must define localization for ${diff}`);
  }
  const aiSearchJs = fs.readFileSync(path.join(ROOT, 'src/chess/aiSearch.js'), 'utf-8');
  assert.ok(aiSearchJs.includes('PAWN_TABLE') && aiSearchJs.includes('KNIGHT_TABLE'), 'AI search module must include piece-square positional tables for AI');
  assert.ok(aiSearchJs.includes('negamax'), 'AI search module must implement negamax with alpha-beta pruning for high AI tiers');
  assert.ok(aiSearchJs.includes('quiescence'), 'AI search module must implement quiescence search (no horizon blunders)');
  assert.ok(aiSearchJs.includes('moveOrderScore'), 'AI search module must implement MVV-LVA move ordering');
  assert.ok(engineJs.includes('coreSearchBestMove'), 'engine must delegate AI search to the pure core module');
});

test('Collapsible Move History panel in bottom-right and Undo Move functionality (2-ply vs AI rollback) are fully implemented', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  // 1. Move History Widget Markup in App.tsx
  assert.ok(appTsx.includes('id="move-history-widget"'), 'App.tsx must include #move-history-widget');
  assert.ok(appTsx.includes('id="btn-history-toggle"'), 'App.tsx must include #btn-history-toggle button');
  assert.ok(appTsx.includes('id="history-count-badge"'), 'App.tsx must include #history-count-badge');
  assert.ok(appTsx.includes('id="move-history-list"'), 'App.tsx must include #move-history-list container');
  assert.ok(appTsx.includes('id="btn-undo"'), 'App.tsx must include #btn-undo in game actions');

  // 2. Styling in styles.css
  assert.ok(stylesCss.includes('.move-history-widget'), 'styles.css must style .move-history-widget');
  assert.ok(stylesCss.includes('.move-history-widget.collapsed'), 'styles.css must have collapsed state');
  assert.ok(stylesCss.includes('.move-history-widget.expanded'), 'styles.css must have expanded state');
  assert.ok(stylesCss.includes('.history-row'), 'styles.css must style algebraic history rows');
  assert.ok(stylesCss.includes('#btn-undo'), 'styles.css must style #btn-undo');

  // 3. Engine Implementation
  assert.ok(engineJs.includes('coreMoveToSan('), 'engine must generate SAN via the pure rules core (coreMoveToSan)');
  assert.ok(engineJs.includes('recordMoveNotation('), 'engine must implement recordMoveNotation');
  assert.ok(engineJs.includes('updateMoveHistoryDOM('), 'engine must implement updateMoveHistoryDOM');
  assert.ok(engineJs.includes('undoChessMove('), 'engine must implement undoChessMove');
  assert.ok(engineJs.includes('pliesToUndo = 2'), 'undoChessMove in vs AI mode must revert 2 plies (AI reply + player move)');
  assert.ok(engineJs.includes('chessClock.white = snap.clockWhiteSeconds'), 'restoreBoardSnapshot must restore White clock');
  assert.ok(engineJs.includes('chessClock.black = snap.clockBlackSeconds'), 'restoreBoardSnapshot must restore Black clock');

  // 4. API Exposure on window.wizardChess
  assert.ok(engineJs.includes('undoMove: undoChessMove'), 'window.wizardChess must expose undoMove');
  assert.ok(engineJs.includes('getMoveHistoryNotation'), 'window.wizardChess must expose getMoveHistoryNotation');

  // 5. Bilingual i18n
  assert.ok(i18nTs.includes('btnUndo'), 'i18n.ts must define btnUndo');
  assert.ok(i18nTs.includes('moveHistoryTitle'), 'i18n.ts must define moveHistoryTitle');
  assert.ok(i18nTs.includes('moveHistoryEmpty'), 'i18n.ts must define moveHistoryEmpty');
});

test('Bug Fixes: doesPieceAttackSquare enforces diagonal pawn attacks (eliminating false checks/checkmates) and positional score rewards pawn advance', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const aiSearchJs = fs.readFileSync(path.join(ROOT, 'src/chess/aiSearch.js'), 'utf-8');

  // 1. Raycasting doesPieceAttackSquare strictly enforces diagonal capture for pawns
  assert.ok(engineJs.includes('function doesPieceAttackSquare('), 'engine must define doesPieceAttackSquare');
  assert.ok(
    engineJs.includes('targetR === fromR + dir && (targetC === fromC - 1 || targetC === fromC + 1)'),
    'pawns must only attack diagonally forward (r + dir, c ± 1); straight moves must never check the king'
  );
  assert.ok(engineJs.includes('doesPieceAttackSquare(p, r, c, kingR, kingC, board)'), 'isKingInCheck must use doesPieceAttackSquare');

  // 2. Positional table score row indexing fixed for pawns
  assert.ok(
    aiSearchJs.includes("const tableRow = p.color === 'w' ? r : (7 - r);"),
    'Pawn positional table row mapping must correctly reward advancing pawns toward center and rank 4/5'
  );

  // 3. Hanging-piece tactics are resolved by quiescence search in the pure AI
  // module rather than the old one-ply doesPieceAttackSquare heuristic
  assert.ok(
    aiSearchJs.includes('function quiescence('),
    'AI search must resolve hanging squares via quiescence search without falsely penalizing pawn files'
  );
});

test('En Passant, Pawn Promotion, and Disambiguated Algebraic Notation are verified', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');

  // 1. En Passant
  assert.ok(engineJs.includes('let enPassantTarget = null;'), 'engine must declare enPassantTarget');
  assert.ok(engineJs.includes('isEnPassant: true'), 'getPseudoMovesForPiece must generate isEnPassant moves');
  assert.ok(engineJs.includes('function coreLegalMovesFor(color)') && !engineJs.includes('savedEpPawn'), 'getLegalMovesForPiece must be backed by the rules core (en passant, pins and checks come from rules.js)');
  assert.ok(engineJs.includes('boardState[enPassantTarget.pawnR][enPassantTarget.pawnC] = null;'), 'finishMove must remove captured en passant pawn');
  assert.ok(engineJs.includes('enPassantTarget: enPassantTarget ? { ...enPassantTarget } : null'), 'captureBoardSnapshot must save enPassantTarget');

  // 2. Pawn Promotion
  assert.ok(engineJs.includes("piece.type === 'pawn' && (toR === 0 || toR === 7)"), 'finishMove must detect pawn promotion');
  assert.ok(engineJs.includes('instantiatePiece(promoType, piece.color, toR, toC)'), 'finishMove must promote the pawn to the chosen piece (queen/rook/bishop/knight)');
  const rulesJs = fs.readFileSync(path.join(ROOT, 'src/chess/rules.js'), 'utf-8');
  assert.ok(
    rulesJs.includes("for (const promo of ['q', 'r', 'b', 'n'])"),
    'rules core must generate all four promotion choices (q/r/b/n) for the AI search'
  );

  // 3. Disambiguated SAN (single source of truth: rules core)
  assert.ok(rulesJs.includes('export function moveToSan('), 'rules core must implement SAN generation (moveToSan)');
  assert.ok(rulesJs.includes('disambig'), 'moveToSan must disambiguate ambiguous moves');
  assert.ok(rulesJs.includes("'#'"), 'moveToSan must suffix checkmate');
  assert.ok(engineJs.includes('coreMoveToSan(coreStateBefore, coreMove)'), 'engine must delegate SAN to the rules core');
});

test('Gothic Stone Board Textures (Polished Obsidian, Weathered Abbey, Mossy Ruin) and King Threat Aura with Ascending Embers are verified', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  // 1. Board Stone Textures in Engine
  assert.ok(engineJs.includes('BOARD_STONE_LOOKS'), 'engine must define BOARD_STONE_LOOKS');
  const looksJs = fs.readFileSync(path.join(ROOT, 'src/boardStoneLooks.js'), 'utf-8');
  assert.ok(engineJs.includes("from './boardStoneLooks.js'"), 'engine must import the stone presets module');
  assert.ok(looksJs.includes("id: 'obsidian'"), 'presets must define obsidian');
  assert.ok(looksJs.includes("id: 'weathered_abbey'"), 'presets must define weathered_abbey');
  assert.ok(looksJs.includes("id: 'mossy_ruin'"), 'presets must define mossy_ruin');
  assert.ok(engineJs.includes('function applyBoardStoneTexture('), 'engine must define applyBoardStoneTexture');
  assert.ok(engineJs.includes('function createProceduralTileMaps('), 'engine must create procedural stone texture maps');
  assert.ok(engineJs.includes('setBoardStoneTexture: applyBoardStoneTexture'), 'window.wizardChess must expose setBoardStoneTexture');
  assert.ok(engineJs.includes('getBoardStoneTexture:'), 'window.wizardChess must expose getBoardStoneTexture');

  // 2. King Check Threat Aura & Ascending Ember Sparks
  assert.ok(engineJs.includes('function createKingThreatAura('), 'engine must implement createKingThreatAura');
  assert.ok(engineJs.includes('function stepKingThreatAura('), 'engine must implement stepKingThreatAura');
  assert.ok(engineJs.includes('function createFlameAuraTexture('), 'engine must create flame aura texture');
  assert.ok(engineJs.includes('function createEmberSparkTexture('), 'engine must create ember spark particle texture');
  assert.ok(engineJs.includes('activeKingThreatAura'), 'engine must track activeKingThreatAura');
  assert.ok(engineJs.includes('emberPositions'), 'engine must animate emberPositions in particle system');
  assert.ok(engineJs.includes('getActiveKingThreatAura'), 'window.wizardChess must expose getActiveKingThreatAura');

  // 3. UI Controls in App.tsx (Select Dropdown & Interactive Swatch Chips)
  assert.ok(appTsx.includes('id="select-board-texture"'), 'App.tsx must include #select-board-texture dropdown');
  assert.ok(appTsx.includes('value="obsidian"'), 'App.tsx must include obsidian option');
  assert.ok(appTsx.includes('value="weathered_abbey"'), 'App.tsx must include weathered_abbey option');
  assert.ok(appTsx.includes('value="mossy_ruin"'), 'App.tsx must include mossy_ruin option');
  assert.ok(appTsx.includes('className="stone-texture-chips-wrap"'), 'App.tsx must include .stone-texture-chips-wrap for mobile sheet');
  assert.ok(appTsx.includes('swatch-obsidian') && appTsx.includes('swatch-abbey') && appTsx.includes('swatch-mossy'), 'App.tsx must include swatches for all 3 stone styles');

  // 4. Styling in styles.css
  assert.ok(stylesCss.includes('.stone-chip-btn'), 'styles.css must style .stone-chip-btn');
  assert.ok(stylesCss.includes('.swatch-obsidian'), 'styles.css must style .swatch-obsidian');
  assert.ok(stylesCss.includes('.swatch-abbey'), 'styles.css must style .swatch-abbey');
  assert.ok(stylesCss.includes('.swatch-mossy'), 'styles.css must style .swatch-mossy');

  // 5. Bilingual i18n in i18n.ts
  assert.ok(i18nTs.includes('boardTextureLabel'), 'i18n.ts must define boardTextureLabel');
  assert.ok(i18nTs.includes('textureObsidian'), 'i18n.ts must define textureObsidian');
  assert.ok(i18nTs.includes('textureAbbey'), 'i18n.ts must define textureAbbey');
  assert.ok(i18nTs.includes('textureMossy'), 'i18n.ts must define textureMossy');
  assert.ok(i18nTs.includes('Полированный обсидиан'), 'i18n.ts must provide Russian translation for obsidian');
  assert.ok(i18nTs.includes('Старинное аббатство'), 'i18n.ts must provide Russian translation for abbey');
  assert.ok(i18nTs.includes('Мшистые руины'), 'i18n.ts must provide Russian translation for mossy ruin');
});

test('Decluttered UI: Main screen contains only vital elements (Turn, Clocks, Undo, Captured tray), and secondary items are in the unified side drawer', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  // 1. Vital Elements on Main Screen
  assert.ok(appTsx.includes('id="btn-undo"'), 'Main screen must contain #btn-undo for 1-tap quick undo');
  assert.ok(appTsx.includes('id="status-pill"'), 'Main screen must contain #status-pill for turn and check status');
  assert.ok(appTsx.includes('id="chess-clocks"'), 'Main screen must contain #chess-clocks');
  assert.ok(appTsx.includes('id="captured-tray"'), 'Main screen bottom HUD must contain #captured-tray');
  assert.ok(appTsx.includes('id="btn-menu-toggle"'), 'Main screen must contain #btn-menu-toggle button');

  // 2. Unified Side Drawer
  assert.ok(appTsx.includes('id="side-drawer"'), 'App.tsx must include #side-drawer');
  assert.ok(appTsx.includes('drawer-backdrop'), 'App.tsx must include .drawer-backdrop');
  assert.ok(stylesCss.includes('.side-drawer'), 'styles.css must style .side-drawer');
  assert.ok(stylesCss.includes('.drawer-backdrop'), 'styles.css must style .drawer-backdrop');

  // 3. Move History Relocated into Drawer
  const sideDrawerStart = appTsx.indexOf('id="side-drawer"');
  const moveHistoryPos = appTsx.indexOf('id="move-history-widget"');
  const capturedTrayPos = appTsx.indexOf('id="captured-tray"');
  assert.ok(sideDrawerStart !== -1, '#side-drawer must exist');
  assert.ok(moveHistoryPos > sideDrawerStart, '#move-history-widget must be placed inside #side-drawer');
  assert.ok(capturedTrayPos > sideDrawerStart, '#captured-tray must be mounted in bottom HUD');

  // 4. Secondary Settings Mounted Inside Drawer
  assert.ok(appTsx.indexOf('id="select-time-control"') > sideDrawerStart, '#select-time-control must be inside drawer');
  assert.ok(appTsx.indexOf('id="select-game-variant"') > sideDrawerStart, '#select-game-variant must be inside drawer');
  assert.ok(appTsx.indexOf('id="select-ai-difficulty"') > sideDrawerStart, '#select-ai-difficulty must be inside drawer');
  assert.ok(appTsx.indexOf('id="select-board-texture"') > sideDrawerStart, '#select-board-texture must be inside drawer');

  // 5. Localization
  assert.ok(i18nTs.includes('menuButton'), 'i18n.ts must define menuButton');
  assert.ok(i18nTs.includes('menuTitle'), 'i18n.ts must define menuTitle');
  assert.ok(i18nTs.includes("menuTitle: 'Полное меню'"), 'i18n.ts must provide the explicit Russian full-menu label');
});

test('Engine lifecycle: dispose() tears down renderer, worker, and listeners; App.tsx calls it on unmount', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const engineBusTs = fs.readFileSync(path.join(ROOT, 'src/engineBus.ts'), 'utf-8');

  assert.ok(engineJs.includes('function disposeWizardChess('), 'engine must implement disposeWizardChess');
  assert.ok(engineJs.includes('dispose: disposeWizardChess'), 'dispose must be exposed in the engine API');
  assert.ok(engineJs.includes('aiWorkerInstance.terminate()'), 'dispose must terminate the AI worker');
  assert.ok(engineJs.includes("listen(window, 'resize', onWindowResize)"), 'resize listener must be registered through the teardown registry');
  assert.ok(engineJs.includes('for (const fn of teardownFns.splice(0))'), 'dispose must run every registered teardown');
  assert.ok(!/window\.addEventListener\(/.test(engineJs), 'global listeners must go through listen() so dispose can remove them');
  assert.ok(engineJs.includes('orbitControls.dispose()'), 'dispose must release OrbitControls listeners');
  assert.ok(engineJs.includes('cancelAnimationFrame(rafId)'), 'dispose/hidden tab must cancel the render loop');
  assert.ok(engineJs.includes("'visibilitychange'"), 'render loop must pause on a hidden tab');
  assert.ok(!/new THREE\.(Plane|Ring|Circle)Geometry/.test(engineJs.slice(engineJs.indexOf('function showSquareHighlights'), engineJs.indexOf('function showSquareHighlights') + 1500)), 'square highlights must reuse shared geometries');
  assert.ok(engineJs.includes('renderer.dispose()'), 'dispose must dispose the WebGL renderer');
  assert.ok(engineJs.includes('forceContextLoss'), 'dispose must force WebGL context loss');
  assert.ok(engineJs.includes('if (engineDisposed) return;'), 'animate loop and startup must stop after dispose');
  assert.ok(engineJs.includes('obj.geometry.dispose()'), 'dispose must release scene geometries');
  assert.ok(engineJs.includes('isTexture) val.dispose()'), 'dispose must release material textures');
  assert.ok(appTsx.includes('dispose?.()'), 'App.tsx must call engine dispose on unmount');
  assert.ok(appTsx.includes('initializedRef.current = false;'), 'App.tsx must allow re-init after dispose');
  assert.ok(engineBusTs.includes('dispose?(): void;'), 'WizardChessApi type must include dispose');
});

test('Dead multiplayer code removed: no room sync, cloud API, or lobby-multi listeners remain in the engine', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  for (const forbidden of ['CLOUD_MP_API_BASE', 'sendMultiplayerMove', 'applyRemoteRoomState', 'startMultiplayerSync', 'stopMultiplayerSync', 'mpApiRequest', 'createMultiplayerRoom', 'joinMultiplayerRoom', 'getStaticRoom', 'saveAndBroadcastStaticRoom', 'ensurePlayerToken', 'BroadcastChannel', 'wizard_chess_room', 'wizard_chess_token', 'roomEventSource', 'roomPollTimer', 'appliedMoveSeq', 'appliedResetCount', 'roomCode', 'playerToken', 'fromRemote', "gameMode = 'multi'", 'btn-create-room', 'btn-join-room', 'room-pill', 'pick-mp-', 'MULTIPLAYER LOBBY']) {
    assert.ok(!engineJs.includes(forbidden), `Dead multiplayer code must be removed: ${forbidden}`);
  }
  // Single-player & director-script features stay intact
  assert.ok(engineJs.includes("let gameMode = 'single'"), 'single-player mode must remain');
  assert.ok(engineJs.includes('scriptedGameActive'), 'director script feature must remain');
  assert.ok(engineJs.includes('openLobbyModal'), 'lobby modal (script tab) must remain');
  assert.ok(engineJs.includes('function disposeWizardChess('), 'dispose teardown must remain');
});

test('Promotion piece choice: engine preference, SAN correctness, UI selector', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const engineBusTs = fs.readFileSync(path.join(ROOT, 'src/engineBus.ts'), 'utf-8');
  assert.ok(engineJs.includes("let promotionPreference = 'queen'"), 'engine must track the promotion preference');
  assert.ok(engineJs.includes('PROMO_CORE_CHAR'), 'SAN must map the chosen piece to a core promo char');
  assert.ok(engineJs.includes('promotion: options.promotion || promotionPreference'), 'move record must use the chosen piece');
  assert.ok(engineJs.includes('const promoType = options.promotion || promotionPreference;'), 'finishMove must instantiate the chosen piece');
  assert.ok(engineJs.includes('setPromotionPiece:'), 'engine API must expose setPromotionPiece');
  assert.ok(engineJs.includes('getPromotionPiece:'), 'engine API must expose getPromotionPiece');
  assert.ok(engineBusTs.includes('setPromotionPiece('), 'WizardChessApi must type setPromotionPiece');
  assert.ok(appTsx.includes('handleSetPromotionPiece'), 'App must wire the promotion selector');
  assert.ok(appTsx.includes('promotionPiece === pp.id'), 'selector must highlight the active piece');
  assert.ok(i18nTs.includes('promotionLabel'), 'i18n must include promotionLabel');
  assert.ok(i18nTs.includes("promotionLabel: 'Превращение пешки'"), 'ru translation required');
  assert.ok(i18nTs.includes("promoKnight: 'Конь'"), 'ru piece names required');
});

test('Promotion: AI search and notation script moves honor their own promotion piece', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(engineJs.includes('PROMO_CORE_TO_TYPE'), 'engine must map core promo chars back to piece types');
  assert.ok(engineJs.includes('promotion: coreMove.promotion || null'), 'coreMoveToEngineMove must keep the searched promotion piece');
  assert.ok(engineJs.includes('PROMO_CORE_TO_TYPE[chosen.promotion]'), 'AI moves must apply the searched promotion piece');
  assert.ok(engineJs.includes('promotion: mv.promotion'), 'deferred script moves must pass the parsed promotion piece');
  assert.ok(engineJs.includes('promotion: nextMove.promotion'), 'direct script steps must pass the parsed promotion piece');
});

test('Saved game persistence and mobile polish are verified', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const engineBusTs = fs.readFileSync(path.join(ROOT, 'src/engineBus.ts'), 'utf-8');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
  assert.ok(engineJs.includes("const SAVED_GAME_KEY = 'wizardChess_savedGame_v1'"), 'engine must define the saved-game storage key');
  assert.ok(engineJs.includes('function serializeGame('), 'engine must serialize the full game (history + snapshots + clocks)');
  assert.ok(engineJs.includes('liveSnapshot: compactSnapshot(captureBoardSnapshot())'), 'serialization must include the live board snapshot');
  assert.ok(engineJs.includes('function saveGameToStorage('), 'engine must auto-save to localStorage');
  assert.ok(engineJs.includes('function restoreSavedGame('), 'engine must restore the saved game on startup');
  assert.ok(engineJs.includes('function clearSavedGame('), 'engine must clear the save on explicit new games');
  assert.ok(engineJs.includes('restoredGame = restoreSavedGame()'), 'startup sequence must attempt restore');
  assert.ok(engineBusTs.includes('savedGameRestored'), 'event bus must declare savedGameRestored');
  assert.ok(appTsx.includes("onEngineEvent('savedGameRestored'"), 'App must sync settings from the restored save');
  assert.ok(appTsx.includes('restored-game-banner'), 'App must show the restored-game notice');
  assert.ok(appTsx.includes('mobile-touch-hint'), 'App must include the mobile touch hint card');
  assert.ok(i18nTs.includes("savedGameRestored: 'Партия восстановлена'"), 'ru translation for the restored notice');
  assert.ok(stylesCss.includes('touch-action: manipulation'), 'buttons need touch-action manipulation on mobile');
  assert.ok(stylesCss.includes('env(safe-area-inset-top'), 'mobile styles must respect safe-area insets');
  assert.ok(stylesCss.includes('.mobile-touch-hint'), 'mobile touch hint must be styled');
  assert.ok(indexHtml.includes('viewport-fit=cover'), 'viewport must cover notched devices');
});

test('PGN export: engine builder, headers, result and UI download button', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const engineBusTs = fs.readFileSync(path.join(ROOT, 'src/engineBus.ts'), 'utf-8');
  assert.ok(engineJs.includes('function getGameResult('), 'engine must compute the PGN result tag');
  assert.ok(engineJs.includes("if (checkmateState.winnerColor === 'w') return '1-0';"), 'checkmate must map to 1-0/0-1');
  assert.ok(engineJs.includes("return '1/2-1/2';"), 'stalemate and draws must map to 1/2-1/2');
  assert.ok(engineJs.includes('function getGamePgn('), 'engine must build a PGN string');
  const pgnJs = fs.readFileSync(path.join(ROOT, 'src/chess/pgn.js'), 'utf-8');
  assert.ok(pgnJs.includes('[Event "Wizard Chess 3D"]'), 'PGN must include the Event header');
  assert.ok(pgnJs.includes('[Variant "Chess960"]'), 'Chess960 games must declare the variant');
  assert.ok(engineJs.includes("from './chess/pgn.js'"), 'engine must use the pure PGN module');
  assert.ok(engineJs.includes('function chess960StartFen('), 'Chess960 PGN must embed the starting FEN');
  assert.ok(engineJs.includes('getGamePgn,'), 'engine API must expose getGamePgn');
  assert.ok(engineBusTs.includes('getGamePgn(): string;'), 'WizardChessApi must type getGamePgn');
  assert.ok(appTsx.includes('handleExportPgn'), 'App must wire the export handler');
  assert.ok(appTsx.includes('btn-export-pgn'), 'history toolbar must include the export button');
  assert.ok(appTsx.includes('application/x-chess-pgn'), 'download must use the PGN mime type');
  assert.ok(i18nTs.includes("exportPgn: 'Экспорт PGN'"), 'ru translation for the export button');
  assert.ok(stylesCss.includes('.history-export-btn'), 'export button must be styled');
});

test('Offline mode: service worker caches the app shell and registration is wired', () => {
  const swJs = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf-8');
  const mainTsx = fs.readFileSync(path.join(ROOT, 'src/main.tsx'), 'utf-8');
  assert.ok(swJs.includes("const BUILD_ID = '__BUILD_ID__'"), 'service worker cache must be versioned per build');
  assert.ok(swJs.includes('const CACHE_NAME = `wizard-chess-${BUILD_ID}`'), 'service worker must use a per-build named cache');
  assert.ok(fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf-8').includes('__BUILD_ID__'), 'vite must stamp the build id into sw.js');
  assert.ok(swJs.includes("addEventListener('fetch'"), 'service worker must intercept fetch');
  assert.ok(swJs.includes("request.mode === 'navigate'"), 'navigation requests must fall back to the cached shell');
  assert.ok(swJs.includes('skipWaiting'), 'new service worker must activate immediately');
  assert.ok(swJs.includes('clients.claim'), 'service worker must control open pages');
  assert.ok(mainTsx.includes("'serviceWorker' in navigator"), 'main must feature-detect service worker');
  assert.ok(mainTsx.includes('navigator.serviceWorker') && mainTsx.includes('.register('), 'main must register the service worker');
  assert.ok(mainTsx.includes("new URL('sw.js', window.location.href)"), 'registration must resolve sw.js relative to the page');
});

test('Dark Gold theme: themeable CSS variables, toggle button, persistence', () => {
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  // The Darkroom redesign moved the palette from RGB triplets to oklch tokens
  // declared in tokens.css; the second colourway overrides those same tokens.
  const tokensCss = fs.readFileSync(path.join(ROOT, 'src/tokens.css'), 'utf-8');
  assert.ok(tokensCss.includes('--color-accent:'), 'base palette must expose the accent as a token');
  assert.ok(tokensCss.includes('--color-paper:'), 'surfaces must be themeable tokens');
  assert.ok(/html\[data-theme='dark-gold'\] \{[^}]*--color-accent:/.test(stylesCss), 'dark-gold must override the accent token');
  assert.ok(/html\[data-theme='dark-gold'\] \{[^}]*--color-paper:/.test(stylesCss), 'dark-gold must override the surface tokens');
  assert.ok(stylesCss.includes("html[data-theme='dark-gold']"), 'dark-gold theme block must exist');
  assert.ok(appTsx.includes('btn-theme-toggle'), 'App must include the theme toggle button');
  assert.ok(appTsx.includes('handleToggleTheme'), 'App must wire the theme toggle handler');
  assert.ok(appTsx.includes("localStorage.getItem('wizardChess_theme')"), 'theme choice must persist in localStorage');
  assert.ok(appTsx.includes("setAttribute('data-theme', theme)"), 'theme must be applied to the document root');
  assert.ok(i18nTs.includes("themeDarkGold: 'Тема: Тёмное золото'"), 'ru translation for the dark-gold theme');
});

test('Small polish: favicon, color-scheme, document lang sync, reduced motion, aria label', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  assert.ok(indexHtml.includes('rel="icon"'), 'index.html must declare an inline SVG favicon');
  assert.ok(indexHtml.includes('color-scheme'), 'index.html must declare a dark color-scheme');
  assert.ok(appTsx.includes('document.documentElement.lang'), 'App must keep the document lang in sync');
  assert.ok(appTsx.includes('aria-label={t.themeToggleTitle}'), 'theme toggle must have an accessible label');
  assert.ok(stylesCss.includes('prefers-reduced-motion'), 'HUD must respect reduced motion preference');
});

test('AI/engine race guards: epoch invalidation, worker lifecycle, frozen clocks while previewing', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(/function restoreBoardSnapshot\(snap\) \{\s*gameEpoch\+\+;/.test(engineJs), 'restore must invalidate in-flight searches');
  assert.ok(/function resetChessBoard\([^)]*\) \{\s*gameEpoch\+\+;/.test(engineJs), 'reset must invalidate in-flight searches');
  assert.ok(engineJs.includes('epoch !== gameEpoch'), 'stale AI results must be discarded');
  assert.ok(engineJs.includes("worker.addEventListener('error'"), 'worker load/runtime errors must be handled');
  assert.ok(engineJs.includes('function dropAiWorker('), 'timed-out/failed workers must be terminated');
  assert.ok(/if \(previewingPly !== null\) return;[^\n]*\n\s+const ev = stepClock\(chessClock, currentTurn/.test(engineJs), 'clocks must not tick while previewing history');
});


test('Android launcher icon ships adaptive layers for every density', () => {
  const res = path.join(ROOT, 'android-template/res');
  for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
    for (const f of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground', 'ic_launcher_background']) {
      assert.ok(fs.existsSync(path.join(res, `mipmap-${d}`, `${f}.png`)), `missing ${d}/${f}`);
    }
  }
  for (const f of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
    assert.ok(fs.readFileSync(path.join(res, 'mipmap-anydpi-v26', f), 'utf-8').includes('<adaptive-icon'));
  }
});

test('UI a11y/layout: puzzles+stats live inside the game tab, closed drawer is inert, PNG icons exist', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const css = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const gameStart = appTsx.indexOf('id="panel-game"');
  const boardStart = appTsx.indexOf('id="panel-board"');
  assert.ok(gameStart > 0 && boardStart > gameStart);
  const gameBlock = appTsx.slice(gameStart, boardStart);
  assert.ok(gameBlock.includes('id="puzzle-panel"') && gameBlock.includes('id="stats-panel"'), 'puzzles and stats must be inside #panel-game');
  assert.ok(appTsx.includes('inert={!drawerOpen}'), 'closed drawer must be inert');
  assert.ok(css.includes('height: 100dvh'), 'use dynamic viewport height on mobile');
  assert.ok(/\.side-drawer \{[^}]*visibility: hidden/.test(css), 'closed drawer must be visibility:hidden');
  assert.ok(css.includes('@media (pointer: coarse)'), 'coarse pointers need 44px targets');
  for (const f of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-48.png']) {
    assert.ok(fs.existsSync(path.join(ROOT, 'public', f)), `missing ${f}`);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf-8'));
  assert.ok(manifest.icons.some((i) => i.type === 'image/png' && i.sizes === '512x512'), 'manifest needs a PNG 512 icon');
});

test('Text move entry, Yandex gameplay state, audio gesture unlock and localized engine strings are wired', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const yandex = fs.readFileSync(path.join(ROOT, 'src/yandexSdk.ts'), 'utf-8');
  const audio = fs.readFileSync(path.join(ROOT, 'src/wizardChessAudio.ts'), 'utf-8');
  assert.ok(engineJs.includes('function playMoveText('), 'engine must expose playMoveText');
  assert.ok(engineJs.includes('playMoveText,'), 'playMoveText must be in the engine API');
  assert.ok(appTsx.includes('id="move-input-field"') && appTsx.includes('handleSubmitMoveText'), 'text move form must exist');
  assert.ok(yandex.includes('export function setGameplayActive') && appTsx.includes('setGameplayActive('), 'GameplayAPI must follow real gameplay');
  assert.ok(audio.includes("window.addEventListener('pointerdown', unlock"), 'audio must unlock on first gesture');
  assert.ok(audio.includes('listenerSig'), 'listener updates must skip an idle camera');
  for (const forbidden of ['`Custom takeover active', '`Loaded ${total} half-moves', 'Cathedral Architecture Loaded']) {
    assert.ok(!engineJs.includes(forbidden), `hardcoded English string left in engine: ${forbidden}`);
  }
});
test('Checkmate fall replay restores the king and attacker before a second choreography', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(engineJs.includes('const replayData = checkmateState.replay;'), 'replay data must persist after the first king fall');
  assert.ok(engineJs.includes('boardState[replayData.kingR][replayData.kingC] = replayData.kingPiece;'), 'replay must restore the fallen king to the board state');
  assert.ok(engineJs.includes('replayData.kingPiece.mesh.quaternion.identity();'), 'replay must reset the fallen king transform');
  assert.ok(engineJs.includes('attackerPiece = replayData.attackerPiece;'), 'replay must reuse the original checkmating attacker');
  assert.ok(engineJs.includes('boardState[replayData.attackerToR][replayData.attackerToC] = replayData.attackerPiece;'), 'replay must restore the attacker on its actual post-move square');
  assert.ok(engineJs.includes('activeMoveTweens.indexOf(checkmateState.tween)'), 'replay must stop an earlier fall tween before restarting');
  assert.ok(engineJs.includes('checkmateState.replay = null;'), 'new games must clear stale replay state');
  assert.ok(engineJs.includes('pieceTints = {'), 'piece models must have controlled per-type visual differentiation');
});
test('Interactive promotion choice and selectable algebraic board coordinates are wired end-to-end', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const busTs = fs.readFileSync(path.join(ROOT, 'src/engineBus.ts'), 'utf-8');
  assert.ok(engineJs.includes("emitEngineEvent('promotionRequested', { color: piece.color });"), 'manual last-rank pawn moves must request a choice');
  assert.ok(engineJs.includes('choosePromotion: (type) =>'), 'engine must resume the pending move with the selected piece');
  assert.ok(appTsx.includes("onEngineEvent('promotionRequested'"), 'React UI must receive promotion requests');
  assert.ok(appTsx.includes('handleChoosePromotion(choice.id)'), 'all four promotion choices must call the engine');
  assert.ok(!engineJs.includes('buildBoardCoordinateLabels'), 'the board must not render decorative coordinate sprites');
  assert.ok(!engineJs.includes('boardCoordinateGroup'), 'no painted coordinate group should be attached to the board');
  assert.ok(!appTsx.includes('handleSetBoardNotationStyle'), 'the menu must not offer a fake coordinate-board style switch');
  assert.ok(!appTsx.includes('notationStyle}'), 'the board menu must not show a coordinate-style section');
  assert.ok(busTs.includes("promotionRequested: { color: 'w' | 'b' }"), 'promotion requests must be typed on the engine bus');
});


test('history after-snapshots record the side to move after the played move', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const finishMoveStart = engineJs.indexOf('function finishMove()');
  const finishMoveEnd = engineJs.indexOf('function stepMove', finishMoveStart);
  assert.ok(finishMoveStart >= 0 && finishMoveEnd > finishMoveStart, 'finishMove must be present');
  const finishMove = engineJs.slice(finishMoveStart, finishMoveEnd);
  const nextTurn = finishMove.indexOf("const nextTurn = piece.color === 'w' ? 'b' : 'w';");
  const turnAdvance = finishMove.indexOf('currentTurn = nextTurn;', nextTurn);
  const snapshotAfter = finishMove.indexOf('curEntry.snapshotAfter = captureBoardSnapshot();', nextTurn);
  assert.ok(nextTurn >= 0 && turnAdvance > nextTurn, 'current turn must advance after move completion');
  assert.ok(snapshotAfter > turnAdvance, 'after-snapshot must be captured after the side-to-move changes');
});


test('PGN playback initializes the rendered board from the imported FEN position', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(engineJs.includes('fenStateToEnginePosition(startingState)'), 'Imported FEN must be converted into rendered engine pieces');
  assert.ok(engineJs.includes('resetChessBoard(Boolean(options.orientCamera), true, startingState)'), 'The starting position must reach board reset');
  assert.ok(engineJs.includes('currentGameStartFen = coreStateToFen(startingState)'), 'Re-export must retain the imported starting FEN');
});


test('Saved imported PGN games retain their original FEN and move counters', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(engineJs.includes('startingFen: currentGameStartFen'), 'Saved games must retain the original PGN starting FEN');
  assert.ok(engineJs.includes('startingHalfmoveClock,') && engineJs.includes('startingFullmoveNumber,') && engineJs.includes('startingTurn,'), 'Saved games must retain imported FEN counters and side to move');
  assert.ok(engineJs.includes('coreStateToFen(fenToState(data.startingFen))'), 'Restored games must validate and restore their original starting FEN');
});

test('timeout victory is saved with the completed result before the page can reload', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const timeoutStart = engineJs.indexOf('function triggerTimeoutVictory(winnerColor)');
  const timeoutEnd = engineJs.indexOf('function resetChessClocks()', timeoutStart);
  assert.ok(timeoutStart >= 0 && timeoutEnd > timeoutStart, 'timeout victory handler must be present');
  const timeoutHandler = engineJs.slice(timeoutStart, timeoutEnd);
  const choreography = timeoutHandler.indexOf('triggerCheckmateSequence(');
  const save = timeoutHandler.indexOf('saveGameToStorage();', choreography);
  assert.ok(choreography >= 0, 'timeout victory must trigger its end-game sequence');
  assert.ok(save > choreography, 'timeout result must be saved after winnerColor is set by the end-game sequence');
});

test('restored finished games show the saved winner banner', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const restoreStart = engineJs.indexOf('function applySavedGame(');
  const restoreEnd = engineJs.indexOf('// Interactive Move History Position Preview', restoreStart);
  assert.ok(restoreStart >= 0 && restoreEnd > restoreStart, 'saved-game restore handler must be present');
  const restoreHandler = engineJs.slice(restoreStart, restoreEnd);
  assert.match(restoreHandler, /if\s*\(gameOver\)[\s\S]*?checkmateState\.winnerColor/);
  assert.match(restoreHandler, /showCheckmateBanner\(/, 'restoring a finished win must restore the visible end-game banner');
});

test('restored finished draws show their draw result instead of a blank turn status', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const restoreStart = engineJs.indexOf('function applySavedGame(');
  const restoreEnd = engineJs.indexOf('// Interactive Move History Position Preview', restoreStart);
  assert.ok(restoreStart >= 0 && restoreEnd > restoreStart, 'saved-game restore handler must be present');
  const restoreHandler = engineJs.slice(restoreStart, restoreEnd);
  assert.match(restoreHandler, /getDrawMessage\(/, 'restored rule-based draws must recover their translated result message');
  assert.match(restoreHandler, /stalemateDraw/, 'restored stalemate must recover its result message');
});


test('claimed FIDE draws persist and restore their visible result', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const claimStart = engineJs.indexOf('function finishDrawClaim(reason)');
  const claimEnd = engineJs.indexOf('function undoChessMove()', claimStart);
  assert.ok(claimStart >= 0 && claimEnd > claimStart, 'engine must define a bounded shared draw-claim handler');
  const claimHandler = engineJs.slice(claimStart, claimEnd);
  assert.match(claimHandler, /gameOver\s*=\s*true/, 'claiming a draw must finish the game');
  assert.match(claimHandler, /finishedDrawReason\s*=\s*reason/, 'the exact claimed draw reason must be retained');
  assert.match(claimHandler, /chessClock\.running\s*=\s*false/, 'claiming a draw must stop both clocks');
  assert.match(claimHandler, /announceGameEnd\('draw',\s*reason,\s*null\)/, 'claiming a draw must announce its exact reason');
  assert.match(claimHandler, /saveGameToStorage\(\)/, 'claiming a draw must persist the finished result');
  assert.match(claimHandler, /function claimDrawByMoveText/, 'FIDE intended-move claims must use the same terminal handler');

  const serializeStart = engineJs.indexOf('function serializeGame()');
  const serializeEnd = engineJs.indexOf('// Hint:', serializeStart);
  const serialized = engineJs.slice(serializeStart, serializeEnd);
  assert.match(serialized, /drawReason:\s*gameOver\s*\?\s*finishedDrawReason/,
    'the claimed draw reason must be stored with the saved game');

  const restoreStart = engineJs.indexOf('function applySavedGame(');
  const restoreEnd = engineJs.indexOf('// Interactive Move History Position Preview', restoreStart);
  const restoreHandler = engineJs.slice(restoreStart, restoreEnd);
  assert.match(restoreHandler, /finishedDrawReason\s*=\s*\['fiftyMoveRule',\s*'threefoldRepetition'\]\.includes\(data\.drawReason\)/,
    'restoring a claimed draw must restore the exact claim reason');
  assert.match(restoreHandler, /getDrawMessage\(finishedDrawReason\s*\|\|\s*getDrawStatus\(\)\.automaticReason/,
    'restoring a claimed draw must rebuild its message from the saved reason');
});

test('history after-snapshot is captured after end-state detection and clock hand-off', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const finishMoveStart = engineJs.indexOf('function finishMove()');
  const finishMoveEnd = engineJs.indexOf('function stepMove', finishMoveStart);
  assert.ok(finishMoveStart >= 0 && finishMoveEnd > finishMoveStart, 'finishMove must be present');
  const finishMove = engineJs.slice(finishMoveStart, finishMoveEnd);
  const endStateUpdate = finishMove.indexOf('updateTurnUI();');
  const clockResume = finishMove.indexOf('if (resumeClockAfterMove && !gameOver)');
  const afterSnapshot = finishMove.indexOf('snapshotAfter = captureBoardSnapshot();');
  assert.ok(endStateUpdate >= 0, 'the completed turn must resolve its terminal state');
  assert.ok(clockResume > endStateUpdate, 'the clock must resume only after the terminal state is known');
  assert.ok(afterSnapshot > clockResume, 'history must capture the stable post-move state after clock hand-off');
});

test('Chess960 castling rook is excluded from stationary trajectory blockers', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(
    engineJs.includes('other !== piece && other !== captured && other !== castleRook && other.mesh'),
    'the rook moving during castling must not block or deflect the king trajectory as a stationary bystander'
  );
});


test('painted board coordinates are removed from the 3D board and menu', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  assert.ok(!engineJs.includes('buildBoardCoordinateLabels'), 'the 3D board must not paint file/rank labels around its border');
  assert.ok(!engineJs.includes('boardCoordinateGroup'), 'the coordinate sprite group must be removed entirely');
  assert.ok(!appTsx.includes('handleSetBoardNotationStyle'), 'the menu must not expose the painted coordinate option');
  assert.ok(!appTsx.includes('wizardChess_boardNotation'), 'the obsolete coordinate preference must no longer be loaded or saved');
});


test('Android WebView startup uses conservative WebGL context settings and exposes actionable engine failure details', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  assert.ok(engineJs.includes("const isAndroidWebView = /Android/i.test(navigator.userAgent)"), 'Android WebView must be detected separately');
  assert.ok(engineJs.includes("antialias: false, powerPreference: 'default'"), 'Android WebView must start with conservative context attributes');
  assert.ok(engineJs.includes("powerPreference: 'low-power'"), 'Android WebView must have one conservative retry');
  assert.ok(engineJs.includes('isAndroidWebView ? 1.5 : 2'), 'Android WebView pixel ratio must be capped to reduce GPU pressure');
  assert.ok(appTsx.includes('engineErrorDetails'), 'React error overlay must retain technical startup details');
  assert.ok(appTsx.includes('id="engine-error-details"'), 'React error overlay must display technical startup details');
});


test('Android asset packaging fallback loads raw GLB files when the compressed URL is unavailable', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(engineJs.includes(`./assets/glb/\u0024{baseName}.glb`), 'loader must retry the raw .glb asset when the .glb.gz URL is not available');
  assert.ok(engineJs.includes('raw GLB fallback'), 'loader must identify the raw GLB fallback in diagnostics');
});
