import { test, expect } from '@playwright/test';

// navigator.webdriver is false under Playwright (no --enable-automation), so
// the engine boots itself without a rAF render loop; frames must be pumped
// manually via stepBy(0.05, 4). The test drives the engine API directly:
// end the intro tour, play a real move (e2-e4), then run a SYNCHRONOUS
// in-page pump loop until finishMove records the SAN history. The pump is
// fully independent of requestAnimationFrame, timers and CI frame scheduling.
//
// One sequential test on purpose: a single WebGL boot (SwiftShader in CI is
// slow) covers boot, scripted history and the menu drawer round-trip.
test('boot: 3D engine, scripted history, menu drawer', async ({ page }) => {
  test.setTimeout(360000);
  await page.goto('/');

  await expect(page.locator('#canvas-container canvas')).toBeVisible({ timeout: 180000 });
  await expect(page.locator('#chess-clocks')).toBeVisible();
  await expect(page.locator('#btn-menu-toggle')).toBeVisible();

  type Api = {
    endCathedralTour: (immediate?: boolean) => void;
    executeChessMove: (f: number, fc: number, t: number, tc: number) => boolean;
    stepBy: (seconds: number, steps?: number) => void;
    getMoveHistoryNotation: () => Array<{ moveNumber: number }>;
    undoMove: () => boolean;
    setTimeControl: (key: string) => void;
    startMatchClocks: () => void;
    getClockState: () => {
      timeControl: string;
      whiteSeconds: number;
      blackSeconds: number;
      isRunning: boolean;
      flagFallen: boolean;
    };
    loadNotation: (pgn: string, opts?: { orientCamera?: boolean }) => { ok: boolean; count: number };
    stepScriptForward: () => boolean;
    playMoveText: (text: string) => { ok: boolean; reason?: string };
    setupCustomScenario: (pieces: Array<{ type: string; color: string; r: number; c: number }>, turn?: string) => void;
    triggerCheckmateSequence: (defeatedColor: string, winnerColor: string) => boolean;
    getState: () => {
      checkmateState: {
        phase: string;
        kingFallAngleDeg: number;
        bannerVisible: boolean;
        attackerMinSeparation: number | null;
        strikeContactTriggered: boolean;
        cameraReturnStarted: boolean;
        replay: { attackerToR: number | null; attackerToC: number | null } | null;
      };
      castleTelemetry: {
        minPlanarSeparation: number;
        peakKingOutset: number;
        peakKingLeanRad: number;
      };
      currentTurn: string;
      isAnimatingMove: boolean;
      preMoveHighlightActive: boolean;
      gameOver: boolean;
      cameraPos: number[];
      cameraTarget: number[];
    };
    getBoardStateSummary: () => Array<Array<{ type: string; color: string; r: number; c: number } | null>>;
    getDrawClaimReason: () => 'fiftyMoveRule' | 'threefoldRepetition' | null;
    getClaimableDrawIntendedMoves: () => Array<{ move: { from: { r: number; c: number }; to: { r: number; c: number } }; reason: 'fiftyMoveRule' | 'threefoldRepetition' }>;
    claimDraw: () => boolean;
    claimDrawByMoveText: (text: string) => { ok: boolean; reason?: string };
    getGameFen: () => string | null;
  };
  await page.waitForFunction(() => Boolean((window as unknown as { wizardChess?: object }).wizardChess), null as unknown as string, { timeout: 180000, polling: 1000 });
  // The board becomes real only after the async asset load; retry the tour
  // end + first move (e2-e4) every second until the engine accepts it.
  const moved = await page.waitForFunction(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.executeChessMove !== 'function') return false;
    try { api.endCathedralTour(true); } catch (err) { /* tour already over */ }
    try { return api.executeChessMove(6, 4, 4, 4); } catch (err) { return false; }
  }, null as unknown as string, { timeout: 180000, polling: 1000 });
  expect(await (moved as unknown as { jsonValue: () => Promise<boolean> }).jsonValue()).toBe(true);

  // Synchronous pump: no rAF dependency at all. Each iteration retries the
  // move (safe: the engine self-heals a wedged animation, so a retry is
  // accepted again) and steps sim time until finishMove records notation.
  // Full diagnostic lands in the CI annotation on failure.
  const pump = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.executeChessMove !== 'function' || typeof api.stepBy !== 'function' || typeof api.getMoveHistoryNotation !== 'function') {
      return { accepted: false, acceptedError: null, pumps: 0, stepError: null, historyLen: -1 };
    }
    const out: {
      accepted: boolean;
      acceptedError: string | null;
      pumps: number;
      stepError: string | null;
      historyLen: number;
    } = { accepted: true, acceptedError: null, pumps: 0, stepError: null, historyLen: 0 };
    // The move was already accepted by the waitForFunction above. Do not
    // submit it a second time while its animation is active. Advance a fixed
    // amount of simulation time instead of relying on performance.now() in a
    // synchronous page.evaluate loop (which can stall in headless CI).
    for (let pump = 0; pump < 80 && out.historyLen === 0; pump++) {
      try {
        api.stepBy(0.05, 4);
        out.pumps += 1;
      } catch (err) {
        out.stepError = String((err as Error)?.stack || err);
        break;
      }
      try {
        out.historyLen = api.getMoveHistoryNotation().length;
      } catch (err) {
        out.stepError = String((err as Error)?.stack || err);
        break;
      }
    }
    return out;
  });
  expect(pump.historyLen, 'engine history stalled; diag=' + JSON.stringify(pump)).toBeGreaterThan(0);

  // Then confirm the DOM container reflects it (digits, not the placeholder).
  const history = page.locator('#move-history-list');
  await expect(history).toBeAttached({ timeout: 60000 });
  await expect.poll(async () => (await history.textContent()) || '', {
    timeout: 60000
  }).toMatch(/\d/);

  // Menu drawer opens and closes.
  await page.locator('#btn-menu-toggle').click();
  await expect(page.locator('#side-drawer')).toHaveClass(/open/);
  await expect(page.locator('#btn-drawer-close')).toBeVisible();
  await page.locator('#btn-drawer-close').click();
  await expect(page.locator('#side-drawer')).not.toHaveClass(/open/);

  // The mover's clock must stop as soon as their move is accepted. The
  // animation is a visual hand-off: it must not charge the mover for time
  // spent waiting for the piece choreography to finish.
  const clockHandoff = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.setupCustomScenario !== 'function' ||
        typeof api.setTimeControl !== 'function' ||
        typeof api.startMatchClocks !== 'function' ||
        typeof api.getClockState !== 'function') {
      throw new Error('chess clock test API is unavailable');
    }

    api.setupCustomScenario([
      { type: 'king', color: 'w', r: 7, c: 4 },
      { type: 'rook', color: 'w', r: 7, c: 7 },
      { type: 'king', color: 'b', r: 0, c: 0 },
      { type: 'rook', color: 'b', r: 0, c: 7 }
    ], 'w');
    api.setTimeControl('bullet_1_0');
    api.startMatchClocks();
    const before = api.getClockState();
    const accepted = api.executeChessMove(7, 7, 6, 7);
    api.stepBy(0.2, 8);
    const during = api.getClockState();
    const duringState = api.getState();

    api.stepBy(0.8, 16);
    const after = api.getClockState();
    const afterState = api.getState();
    return {
      accepted,
      before,
      during,
      duringAnimating: duringState.isAnimatingMove,
      after,
      afterTurn: afterState.currentTurn,
      afterAnimating: afterState.isAnimatingMove
    };
  });

  expect(clockHandoff.accepted).toBe(true);
  expect(clockHandoff.duringAnimating).toBe(true);
  expect(clockHandoff.during.isRunning).toBe(false);
  expect(clockHandoff.during.whiteSeconds).toBeCloseTo(clockHandoff.before.whiteSeconds, 5);
  expect(clockHandoff.afterAnimating).toBe(false);
  expect(clockHandoff.afterTurn).toBe('b');
  expect(clockHandoff.after.isRunning).toBe(true);
  expect(clockHandoff.after.whiteSeconds).toBeCloseTo(clockHandoff.before.whiteSeconds, 5);


  // Undo must restore the exact board occupancy, not leave the moved piece
  // on its destination while also recreating it on the origin square.
  const undoRestore = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.setupCustomScenario !== 'function' ||
        typeof api.setTimeControl !== 'function' ||
        typeof api.undoMove !== 'function' ||
        typeof api.getBoardStateSummary !== 'function') {
      throw new Error('undo snapshot test API is unavailable');
    }

    api.setupCustomScenario([
      { type: 'king', color: 'w', r: 7, c: 4 },
      { type: 'rook', color: 'w', r: 7, c: 7 },
      { type: 'king', color: 'b', r: 0, c: 0 }
    ], 'w');
    api.setTimeControl('untimed');
    const accepted = api.executeChessMove(7, 7, 6, 7);
    api.stepBy(1.0, 20);
    const afterMove = api.getBoardStateSummary();
    const undone = api.undoMove();
    const afterUndo = api.getBoardStateSummary();
    return { accepted, afterMove, undone, afterUndo };
  });

  expect(undoRestore.accepted).toBe(true);
  expect(undoRestore.afterMove[7][7]).toBeNull();
  expect(undoRestore.afterMove[6][7]).toMatchObject({ type: 'rook', color: 'w' });
  expect(undoRestore.undone).toBe(true);
  expect(undoRestore.afterUndo[7][7]).toMatchObject({ type: 'rook', color: 'w' });
  expect(undoRestore.afterUndo[6][7]).toBeNull();

  // Exercise the real king-fall choreography twice in the same WebGL session.
  // A rook on e8 attacks the White King on e1; the second run must restore the
  // original board squares before starting and transfer the attacker only once.
  const replay = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.setupCustomScenario !== 'function' ||
        typeof api.triggerCheckmateSequence !== 'function' ||
        typeof api.getBoardStateSummary !== 'function') {
      throw new Error('checkmate replay test API is unavailable');
    }

    api.setupCustomScenario([
      { type: 'king', color: 'w', r: 7, c: 4 },
      { type: 'rook', color: 'b', r: 0, c: 4 },
      { type: 'king', color: 'b', r: 0, c: 0 }
    ], 'w');

    const cameraHome = api.getState();
    const expectedCameraPos = [...cameraHome.cameraPos];
    const expectedCameraTarget = [...cameraHome.cameraTarget];
    const started = api.triggerCheckmateSequence('w', 'b');
    api.stepBy(0.65, 13);
    const beforeFinishState = api.getState();
    const bannerBeforeFallFinished = {
      stateFlag: beforeFinishState.checkmateState.bannerVisible,
      overlayVisible: Boolean(document.getElementById('checkmate-overlay')?.classList.contains('visible'))
    };
    api.stepBy(2.5, 50);
    api.stepBy(1.3, 26); // allow the cinematic camera pull-back to finish
    const firstState = api.getState();
    const firstBoard = api.getBoardStateSummary();
    const first = {
      phase: firstState.checkmateState.phase,
      angle: firstState.checkmateState.kingFallAngleDeg,
      bannerVisible: firstState.checkmateState.bannerVisible,
      overlayVisible: Boolean(document.getElementById('checkmate-overlay')?.classList.contains('visible')),
      attackerMinSeparation: firstState.checkmateState.attackerMinSeparation,
      strikeContactTriggered: firstState.checkmateState.strikeContactTriggered,
      cameraReturnStarted: firstState.checkmateState.cameraReturnStarted,
      cameraPositionError: Math.hypot(...firstState.cameraPos.map((value, i) => value - expectedCameraPos[i])),
      cameraTargetError: Math.hypot(...firstState.cameraTarget.map((value, i) => value - expectedCameraTarget[i])),
      kingSquare: firstBoard[7][4],
      attackerSquare: firstBoard[0][4],
      resultText: document.getElementById('turn-text')?.textContent || '',
      menuLabel: document.getElementById('btn-menu-toggle')?.getAttribute('aria-label') || '',
      drawerOpen: Boolean(document.getElementById('side-drawer')?.classList.contains('open')),
      boardStillVisible: Boolean(document.querySelector('#canvas-container canvas'))
    };

    const restarted = api.triggerCheckmateSequence('w', 'b');
    const restartState = api.getState();
    const restartBoard = api.getBoardStateSummary();
    const reset = {
      phase: restartState.checkmateState.phase,
      angle: restartState.checkmateState.kingFallAngleDeg,
      bannerVisible: restartState.checkmateState.bannerVisible,
      overlayVisible: Boolean(document.getElementById('checkmate-overlay')?.classList.contains('visible')),
      kingSquare: restartBoard[7][4],
      attackerSquare: restartBoard[0][4]
    };

    api.stepBy(3.2, 64);
    api.stepBy(1.3, 26);
    const secondState = api.getState();
    const secondBoard = api.getBoardStateSummary();
    const second = {
      phase: secondState.checkmateState.phase,
      angle: secondState.checkmateState.kingFallAngleDeg,
      kingSquare: secondBoard[7][4],
      attackerSquare: secondBoard[0][4]
    };

    return { started, bannerBeforeFallFinished, restarted, first, reset, second };
  });

  expect(replay.started).toBe(true);
  expect(replay.bannerBeforeFallFinished.stateFlag).toBe(false);
  expect(replay.bannerBeforeFallFinished.overlayVisible).toBe(false);
  expect(replay.first.bannerVisible).toBe(true);
  expect(replay.first.overlayVisible).toBe(false);
  expect(replay.first.phase).toBe('fallen');
  expect(replay.first.angle).toBeGreaterThan(80);
  expect(replay.first.attackerSquare).toMatchObject({ type: 'rook', color: 'b' });
  expect(replay.first.kingSquare).toMatchObject({ type: 'king', color: 'w' });
  expect(replay.first.strikeContactTriggered).toBe(true);
  expect(replay.first.cameraReturnStarted).toBe(true);
  expect(replay.first.cameraPositionError).toBeLessThan(0.18);
  expect(replay.first.cameraTargetError).toBeLessThan(0.18);
  expect(replay.first.attackerMinSeparation).toBeGreaterThanOrEqual(0.318);
  expect(replay.first.resultText).toMatch(/Мат|Checkmate/i);
  expect(replay.first.menuLabel).toMatch(/меню|menu/i);
  expect(replay.first.drawerOpen).toBe(false);
  expect(replay.first.boardStillVisible).toBe(true);

  expect(replay.restarted).toBe(true);
  expect(replay.reset.phase).toBe('approach');
  expect(replay.reset.angle).toBe(0);
  expect(replay.reset.bannerVisible).toBe(false);
  expect(replay.reset.overlayVisible).toBe(false);
  expect(replay.reset.kingSquare).toMatchObject({ type: 'king', color: 'w' });
  expect(replay.reset.attackerSquare).toMatchObject({ type: 'rook', color: 'b' });

  expect(replay.second.phase).toBe('fallen');
  expect(replay.second.angle).toBeGreaterThan(80);
  expect(replay.second.attackerSquare).toMatchObject({ type: 'rook', color: 'b' });
  expect(replay.second.kingSquare).toMatchObject({ type: 'king', color: 'w' });

  // Live coordinate input in Chess960 uses king-to-rook-origin UCI encoding.
  const chess960UciCastle = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.loadNotation !== 'function' ||
        typeof api.playMoveText !== 'function' ||
        typeof api.getBoardStateSummary !== 'function') {
      throw new Error('Chess960 UCI input test API is unavailable');
    }
    const fen = '4k3/8/8/8/8/8/8/5K1R w H - 0 1';
    const pgn = [
      '[Variant "Chess960"]',
      '[SetUp "1"]',
      '[FEN "' + fen + '"]',
      '',
      '1. f1h1 *'
    ].join('\n');
    const loaded = api.loadNotation(pgn, { orientCamera: false });
    const played = api.playMoveText('f1h1');
    api.stepBy(1.6, 40);
    const board = api.getBoardStateSummary();
    const castleTelemetry = api.getState().castleTelemetry;
    return {
      loaded,
      played,
      kingOnG1: board[7][6],
      rookOnF1: board[7][5],
      h1: board[7][7],
      castleTelemetry
    };
  });

  expect(chess960UciCastle.loaded).toMatchObject({ ok: true, count: 1 });
  expect(chess960UciCastle.played).toMatchObject({ ok: true });
  expect(chess960UciCastle.kingOnG1).toMatchObject({ type: 'king', color: 'w' });
  expect(chess960UciCastle.rookOnF1).toMatchObject({ type: 'rook', color: 'w' });
  expect(chess960UciCastle.h1).toBeNull();
  expect(chess960UciCastle.castleTelemetry.minPlanarSeparation).toBeGreaterThanOrEqual(0.318);
  expect(chess960UciCastle.castleTelemetry.peakKingOutset).toBeGreaterThan(0.35);
  expect(chess960UciCastle.castleTelemetry.peakKingLeanRad).toBeGreaterThan(0.10);

  // Chess960 PGN playback must retain castling intent when O-O shares the
  // king's destination with a legal one-square king move (f1-g1).
  const chess960Castle = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.loadNotation !== 'function' ||
        typeof api.stepScriptForward !== 'function' ||
        typeof api.getBoardStateSummary !== 'function') {
      throw new Error('Chess960 PGN playback test API is unavailable');
    }
    const fen = '4k3/8/8/8/8/8/8/5K1R w H - 0 1';
    const pgn = [
      '[Variant "Chess960"]',
      '[SetUp "1"]',
      '[FEN "' + fen + '"]',
      '',
      '1. O-O *'
    ].join('\n');
    const loaded = api.loadNotation(pgn, { orientCamera: false });
    const highlight = document.getElementById('chk-premove-highlight') as HTMLInputElement | null;
    if (highlight) highlight.checked = false;
    const accepted = api.stepScriptForward();
    // Advancing once more completes the final scripted move synchronously;
    // no WebGL frame pump is needed to verify the resulting board state.
    const settled = api.stepScriptForward() === false;
    const board = api.getBoardStateSummary();
    return {
      loaded,
      accepted,
      settled,
      kingOnG1: board[7][6],
      rookOnF1: board[7][5],
      h1: board[7][7]
    };
  });

  expect(chess960Castle.loaded).toMatchObject({ ok: true, count: 1 });
  expect(chess960Castle.accepted).toBe(true);
  expect(chess960Castle.settled).toBe(true);
  expect(chess960Castle.kingOnG1).toMatchObject({ type: 'king', color: 'w' });
  expect(chess960Castle.rookOnF1).toMatchObject({ type: 'rook', color: 'w' });
  expect(chess960Castle.h1).toBeNull();

  // Cover Chess960 castling trajectories that are not visible in standard chess:
  // a stationary king, a stationary rook, and king/rook crossing each other.
  const specialCastles = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.loadNotation !== 'function' ||
        typeof api.stepScriptForward !== 'function' ||
        typeof api.getBoardStateSummary !== 'function') {
      throw new Error('Chess960 special-castling test API is unavailable');
    }
    const cases = [
      { name: 'stationary-king', fen: '4k3/8/8/8/8/8/8/6KR w H - 0 1' },
      { name: 'stationary-rook', fen: '4k3/8/8/8/8/8/8/4KR2 w F - 0 1' },
      { name: 'crossing-king-and-rook', fen: '4k3/8/8/8/8/8/8/5KR1 w G - 0 1' }
    ];
    const settleMove = () => {
      // Pump the real animation so the king/rook clearance is measured from
      // their rendered transforms, not from the final board-only state.
      api.stepBy(1.6, 40);
      const exhausted = api.stepScriptForward() === false;
      const state = api.getState();
      return {
        settled: exhausted && !state.isAnimatingMove && !state.preMoveHighlightActive,
        pumps: 0
      };
    };
    return cases.map(({ name, fen }) => {
      const pgn = [
        '[Variant "Chess960"]',
        '[SetUp "1"]',
        '[FEN "' + fen + '"]',
        '',
        '1. O-O *'
      ].join('\n');
      const loaded = api.loadNotation(pgn, { orientCamera: false });
      const highlight = document.getElementById('chk-premove-highlight') as HTMLInputElement | null;
      if (highlight) highlight.checked = false;
      const accepted = api.stepScriptForward();
      const settled = settleMove();
      const board = api.getBoardStateSummary();
      const state = api.getState();
      return {
        name,
        loaded,
        accepted,
        settled,
        kingOnG1: board[7][6],
        rookOnF1: board[7][5],
        h1: board[7][7],
        gameOver: state.gameOver,
        isAnimatingMove: state.isAnimatingMove,
        currentTurn: state.currentTurn,
        historyLength: api.getMoveHistoryNotation().length,
        finalFen: api.getGameFen?.(),
        castleTelemetry: state.castleTelemetry,
        boardSnapshot: board,
      };
    });
  });

  const failedSpecialCastle = specialCastles.find((result) =>
    !result.loaded?.ok || !result.accepted || !result.settled?.settled ||
    result.kingOnG1?.type !== 'king' || result.rookOnF1?.type !== 'rook' || result.h1 !== null
  );
  if (failedSpecialCastle) {
    throw new Error(`Chess960 special-castling state mismatch: ${JSON.stringify(failedSpecialCastle)}`);
  }
  expect(specialCastles).toHaveLength(3);
  for (const result of specialCastles) {
    expect(result.loaded, result.name).toMatchObject({ ok: true, count: 1 });
    expect(result.accepted, result.name).toBe(true);
    expect(result.kingOnG1, result.name).toMatchObject({ type: 'king', color: 'w' });
    expect(result.rookOnF1, `${result.name}: ${JSON.stringify(result)}`).toMatchObject({ type: 'rook', color: 'w' });
    expect(result.h1, result.name).toBeNull();
    expect(result.castleTelemetry.minPlanarSeparation, result.name).toBeGreaterThanOrEqual(0.318);
    expect(result.castleTelemetry.peakKingOutset, result.name).toBeGreaterThan(0.35);
    expect(result.castleTelemetry.peakKingLeanRad, result.name).toBeGreaterThan(0.10);
  }

  // Threefold repetition is claimable, not an automatic game end.
  const repetition = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess;
    if (!api || typeof api.loadNotation !== 'function' ||
        typeof api.stepScriptForward !== 'function' ||
        typeof api.getState !== 'function' ||
        typeof api.getDrawClaimReason !== 'function' ||
        typeof api.claimDraw !== 'function') {
      throw new Error('FIDE draw-claim test API is unavailable');
    }
    const pgn = [
      '[Event "Threefold claim test"]',
      '',
      '1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 *'
    ].join('\n');
    const loaded = api.loadNotation(pgn, { orientCamera: false });
    const highlight = document.getElementById('chk-premove-highlight') as HTMLInputElement | null;
    if (highlight) highlight.checked = false;
    const steps: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      // Each next scripted step completes the previous move synchronously.
      // Avoid pumping 40 WebGL frames for every ply in a rules-only scenario.
      steps.push(api.stepScriptForward());
    }
    const finalStepSettled = api.stepScriptForward() === false;
    const state = api.getState();
    return {
      loaded,
      steps,
      finalStepSettled: finalStepSettled && !state.isAnimatingMove && !state.preMoveHighlightActive,
      reason: api.getDrawClaimReason(),
      gameOverBeforeClaim: state.gameOver,
      menuTogglePresent: Boolean(document.getElementById('btn-menu-toggle')),
      rootPresent: Boolean(document.getElementById('root')),
      bodyClass: document.body.className
    };
  });

  expect(repetition.loaded).toMatchObject({ ok: true, count: 8 });
  expect(repetition.steps.every(Boolean)).toBe(true);
  expect(repetition.finalStepSettled).toBe(true);
  expect(repetition.reason).toBe('threefoldRepetition');
  expect(repetition.gameOverBeforeClaim).toBe(false);
  expect(repetition.menuTogglePresent, `UI state after repetition: ${JSON.stringify(repetition)}`).toBe(true);
  await page.locator('#btn-menu-toggle').click();
  await expect(page.locator('#btn-claim-draw')).toBeVisible();
  await page.locator('#btn-claim-draw').click();
  await expect.poll(async () => page.evaluate(() => (window as unknown as { wizardChess?: Api }).wizardChess?.getState().gameOver)).toBe(true);

  // Fivefold repetition is automatic and must end the game without a claim.
  const fivefold = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess!;
    const pgn = [
      '[Event "Fivefold automatic draw test"]',
      '',
      '1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 5. Nf3 Nf6 6. Ng1 Ng8 7. Nf3 Nf6 8. Ng1 Ng8 *'
    ].join('\n');
    const loaded = api.loadNotation(pgn, { orientCamera: false });
    const highlight = document.getElementById('chk-premove-highlight') as HTMLInputElement | null;
    if (highlight) highlight.checked = false;
    const steps: boolean[] = [];
    for (let i = 0; i < 16; i++) {
      steps.push(api.stepScriptForward());
    }
    const finalStepSettled = api.stepScriptForward() === false;
    const state = api.getState();
    return {
      loaded,
      allStepsAccepted: steps.every(Boolean),
      finalStepSettled: finalStepSettled && !state.isAnimatingMove && !state.preMoveHighlightActive,
      gameOver: state.gameOver,
      claimReason: api.getDrawClaimReason(),
      resultText: document.getElementById('turn-text')?.textContent || ''
    };
  });
  expect(fivefold.loaded).toMatchObject({ ok: true, count: 16 });
  expect(fivefold.allStepsAccepted).toBe(true);
  expect(fivefold.finalStepSettled).toBe(true);
  expect(fivefold.gameOver).toBe(true);
  expect(fivefold.claimReason).toBeNull();
  expect(fivefold.resultText).toMatch(/fivefold|пятикратное/i);

  // The 75-move threshold is 150 halfmoves; one quiet move from 149 ends automatically.
  const seventyFive = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess!;
    const pgn = [
      '[SetUp "1"]',
      '[FEN "4k3/8/8/8/8/8/8/4K2R w - - 149 76"]',
      '',
      '1. Rh2 *'
    ].join('\n');
    const loaded = api.loadNotation(pgn, { orientCamera: false });
    const highlight = document.getElementById('chk-premove-highlight') as HTMLInputElement | null;
    if (highlight) highlight.checked = false;
    const accepted = api.stepScriptForward();
    const settled = api.stepScriptForward() === false;
    const state = api.getState();
    return {
      loaded,
      accepted,
      settled: settled && !state.isAnimatingMove && !state.preMoveHighlightActive,
      gameOver: state.gameOver,
      claimReason: api.getDrawClaimReason(),
      resultText: document.getElementById('turn-text')?.textContent || ''
    };
  });
  expect(seventyFive.loaded).toMatchObject({ ok: true, count: 1 });
  expect(seventyFive.accepted).toBe(true);
  expect(seventyFive.settled).toBe(true);
  expect(seventyFive.gameOver).toBe(true);
  expect(seventyFive.claimReason).toBeNull();
  expect(seventyFive.resultText).toMatch(/seventy-five|75 ходов/i);

  // FIDE Article 9.3.1: claim before the declared quiet move completes 50 moves.
  const intendedFifty = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess!;
    const originalFen = '4k3/8/8/8/8/8/8/4K2R w - - 99 50';
    const pgn = [
      '[SetUp "1"]',
      '[FEN "' + originalFen + '"]',
      '',
      '1. Rh2 *'
    ].join('\n');
    const loaded = api.loadNotation(pgn, { orientCamera: false });
    const candidates = api.getClaimableDrawIntendedMoves();
    return {
      loaded,
      originalFen,
      currentFen: api.getGameFen(),
      candidateFound: candidates.some(({ move, reason }) =>
        move.from.r === 7 && move.from.c === 7 &&
        move.to.r === 6 && move.to.c === 7 &&
        reason === 'fiftyMoveRule'
      ),
      gameOverBeforeClaim: api.getState().gameOver
    };
  });
  expect(intendedFifty.loaded).toMatchObject({ ok: true, count: 1 });
  expect(intendedFifty.currentFen).toBe(intendedFifty.originalFen);
  expect(intendedFifty.candidateFound).toBe(true);
  expect(intendedFifty.gameOverBeforeClaim).toBe(false);

  await page.locator('#btn-menu-toggle').click();
  await page.locator('#move-input-field').fill('Rh2');
  await expect(page.locator('#btn-claim-draw-by-intended')).toBeVisible();
  await page.locator('#btn-claim-draw-by-intended').click();
  await expect.poll(async () => page.evaluate(() =>
    (window as unknown as { wizardChess?: Api }).wizardChess?.getState().gameOver
  )).toBe(true);
  const intendedClaimResult = await page.evaluate(() => {
    const api = (window as unknown as { wizardChess?: Api }).wizardChess!;
    return {
      fen: api.getGameFen(),
      state: api.getState(),
      resultText: document.getElementById('turn-text')?.textContent || ''
    };
  });
  expect(intendedClaimResult.fen).toBe(intendedFifty.originalFen);
  expect(intendedClaimResult.state.moveHistoryCount).toBe(0);
  expect(intendedClaimResult.resultText).toMatch(/fifty|50 ходов/i);

});
