import { test, expect } from '@playwright/test';

// The engine detects automation (navigator.webdriver) and switches to
// deterministic autotest mode: clocks start and ~15 half-moves are scripted
// shortly after boot. These tests assert the app boots, the 3D canvas mounts,
// and the move history actually fills.

const MOUSE_MOVE_HISTORY = 60000;

test.describe('Wizard Chess 3D smoke', () => {
  test('boots: canvas, clocks and top HUD are present', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#canvas-container canvas')).toBeVisible({ timeout: 45000 });
    await expect(page.locator('#chess-clocks')).toBeVisible();
    await expect(page.locator('#btn-menu-toggle')).toBeVisible();
  });

  test('autotest mode plays scripted moves into the history', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#canvas-container canvas')).toBeVisible({ timeout: 45000 });
    const history = page.locator('#move-history-list');
    await expect(history).toBeAttached({ timeout: 30000 });
    await expect.poll(async () => (await history.textContent()) || '', {
      timeout: MOUSE_MOVE_HISTORY
    }).toMatch(/\d/);
  });

  test('menu drawer opens and closes', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#canvas-container canvas')).toBeVisible({ timeout: 45000 });
    await page.locator('#btn-menu-toggle').click();
    await expect(page.locator('#side-drawer')).toHaveClass(/open/);
    await expect(page.locator('#btn-drawer-close')).toBeVisible();
    await page.locator('#btn-drawer-close').click();
    await expect(page.locator('#side-drawer')).not.toHaveClass(/open/);
  });
});
