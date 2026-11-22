import { test, expect } from '@playwright/test';

// navigator.webdriver is false under Playwright (no --enable-automation),
// so the engine's autotest branch never fires. The test drives the engine
// API directly: end the intro tour, then play a real move (e2-e4).
//
// One sequential test on purpose: a single WebGL boot (SwiftShader in CI is
// slow) covers boot, scripted history and the menu drawer round-trip.
test('boot: 3D engine, scripted autotest history, menu drawer', async ({ page }) => {
  test.setTimeout(360000);
  await page.goto('/');

  await expect(page.locator('#canvas-container canvas')).toBeVisible({ timeout: 180000 });
  await expect(page.locator('#chess-clocks')).toBeVisible();
  await expect(page.locator('#btn-menu-toggle')).toBeVisible();

  // Wait for the engine handle, end the cathedral tour, play a real move.
  type Api = { endCathedralTour: (immediate?: boolean) => void; executeChessMove: (f: number, fc: number, t: number, tc: number) => boolean };
  await page.waitForFunction(() => Boolean((window as unknown as { wizardChess?: object }).wizardChess), null as unknown as string, { timeout: 180000 });
  await page.evaluate(() => (window as unknown as { wizardChess: Api }).wizardChess.endCathedralTour(true));
  const moved = await page.evaluate(() => (window as unknown as { wizardChess: Api }).wizardChess.executeChessMove(6, 4, 4, 4));
  expect(moved).toBe(true);
  const history = page.locator('#move-history-list');
  await expect(history).toBeAttached({ timeout: 60000 });
  await expect.poll(async () => (await history.textContent()) || '', {
    timeout: 120000
  }).toMatch(/\d/);

  // Menu drawer opens and closes.
  await page.locator('#btn-menu-toggle').click();
  await expect(page.locator('#side-drawer')).toHaveClass(/open/);
  await expect(page.locator('#btn-drawer-close')).toBeVisible();
  await page.locator('#btn-drawer-close').click();
  await expect(page.locator('#side-drawer')).not.toHaveClass(/open/);
});
