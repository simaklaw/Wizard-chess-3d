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
test('boot: 3D engine, scripted autotest history, menu drawer', async ({ page }) => {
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
    } = { accepted: false, acceptedError: null, pumps: 0, stepError: null, historyLen: 0 };
    const started = performance.now();
    while (out.historyLen === 0 && performance.now() - started < 30000) {
      if (!out.accepted) {
        try {
          out.accepted = Boolean(api.executeChessMove(6, 4, 4, 4));
        } catch (err) {
          out.acceptedError = String((err as Error)?.stack || err);
          break;
        }
      }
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
  expect(pump.accepted, 'first move not accepted in pump loop; diag=' + JSON.stringify(pump)).toBe(true);
  // Engine-level truth first (DOM notation container is rebuilt by React).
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
});
