import { test, expect } from '@playwright/test';

// navigator.webdriver is false under Playwright (no --enable-automation),
// so the autotest trigger inside the engine never fires on its own: the test
// drives the deterministic script itself via window.wizardChess.stepBy().
//
// One sequential test on purpose: a single WebGL boot (SwiftShader in CI is
// slow) covers boot, scripted history and the menu drawer round-trip.
test('boot: 3D engine, scripted autotest history, menu drawer', async ({ page }) => {
  test.setTimeout(360000);
  await page.goto('/');

  await expect(page.locator('#canvas-container canvas')).toBeVisible({ timeout: 180000 });
  await expect(page.locator('#chess-clocks')).toBeVisible();
  await expect(page.locator('#btn-menu-toggle')).toBeVisible();

  // Drive the engine script directly: ~15 half-moves with 0.9 s gaps.
  await page.waitForFunction(() => Boolean((window as unknown as { wizardChess?: object }).wizardChess), null as unknown as string, { timeout: 180000 });
  await page.evaluate(() => (window as unknown as { wizardChess: { stepBy: (a: number, b: number) => void } }).wizardChess.stepBy(0.9, 15));
  const history = page.locator('#move-history-list');
  await expect(history).toBeAttached({ timeout: 60000 });
  await expect.poll(async () => (await history.textContent()) || '', {
    timeout: 180000
  }).toMatch(/\d/);

  // Menu drawer opens and closes.
  await page.locator('#btn-menu-toggle').click();
  await expect(page.locator('#side-drawer')).toHaveClass(/open/);
  await expect(page.locator('#btn-drawer-close')).toBeVisible();
  await page.locator('#btn-drawer-close').click();
  await expect(page.locator('#side-drawer')).not.toHaveClass(/open/);
});
