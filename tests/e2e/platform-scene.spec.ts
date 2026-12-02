import { expect, test } from '@playwright/test';

// These run against the GitHub Pages build, mounted under a repository-style subpath.

test('station motion and campaign routes work under a repository subpath', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'Control room' })).toBeVisible();
  const scene = page.locator('.sy-platform-slot .sy-platform-paint');
  await expect(scene).toHaveAttribute('data-approaching', 'true');
  const switchLamp = scene.locator('.sy-switch-lantern');
  const palms = scene.locator('.sy-palm-tree');
  const headlight = scene.locator('.sy-locomotive-headlight');
  await expect(switchLamp).toBeVisible();
  await expect(palms).toHaveCount(3);
  await expect(headlight).toHaveCount(0);
  await page.getByRole('button', { name: 'Pause motion', exact: true }).click();
  await expect(switchLamp).toHaveCSS('animation-play-state', 'paused');
  await expect(palms.first()).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('button', { name: 'Replay arrival', exact: true }).click();
  await expect(switchLamp).toHaveCSS('animation-play-state', 'running');
  await expect(palms.first()).toHaveCSS('animation-play-state', 'running');
  await expect(scene).toHaveAttribute('data-approaching', 'false', { timeout: 22_000 });
  await expect(headlight).toBeVisible();
  await expect(switchLamp).toBeVisible();
  await expect(palms.first()).toHaveCSS('animation-play-state', 'running');
  await page.getByRole('link', { name: 'Campaign studio', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Campaign studio', level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the artwork viewer enlarges the scene and returns focus to its control', async ({ page }) => {
  await page.goto('./');
  const open = page.getByRole('button', { name: 'View artwork', exact: true });
  await open.click();
  const viewer = page.getByRole('dialog', { name: 'The station platform' });
  await expect(viewer.locator('.sy-platform-paint')).toBeVisible();
  await expect(viewer.locator('.sy-palm-tree')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('the artwork choice in Workspace settings survives a reload', async ({ page }) => {
  await page.goto('./');
  const plate = page.locator('.sy-platform-slot');
  const engraving = page.getByRole('img', { name: /engraved railway junction/i });
  await expect(plate).toBeVisible();
  await page.getByRole('button', { name: 'Workspace settings' }).click();
  await page.getByRole('button', { name: 'Railway junction', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(engraving).toBeVisible();
  await expect(plate).toBeHidden();
  await expect(page.getByRole('button', { name: 'Pause motion', exact: true })).toHaveCount(0);
  await page.reload();
  await expect(engraving).toBeVisible();
  await page.getByRole('button', { name: 'Workspace settings' }).click();
  await page.getByRole('button', { name: 'Station platform', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(plate).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause motion', exact: true })).toBeVisible();
});

test('mobile reduced motion opens the parked scene', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Control room', level: 1 })).toBeVisible();
  const scene = page.locator('.sy-platform-slot .sy-platform-paint');
  await expect(scene).toHaveAttribute('data-approaching', 'false');
  await expect(scene.locator('.sy-locomotive-headlight')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reduced motion', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(361);
});
