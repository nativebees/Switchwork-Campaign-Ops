import { expect, test } from '@playwright/test';

const launch = '/#/campaign/launch/review-desk';
const control = '/#/campaign/control';

test('rescheduling a regional flight updates its calendar entry and clears a local summit conflict', async ({ page }) => {
  await page.goto(launch);
  const de = page.getByRole('article', { name: 'Germany launch review' });
  const edit = de.getByRole('button', { name: 'Edit DE settings and reschedule' });
  const dialog = page.getByRole('dialog');
  await edit.click();
  await dialog.getByLabel('Flight time in UTC').fill('2026-12-10T10:00');
  await expect(dialog.getByRole('status')).toContainText('Regional calendar overlap');
  await dialog.getByRole('button', { name: 'Save regional settings' }).click();
  await expect(de).toContainText('Regional Field Summit overlap');
  await page.goto(control);
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  const calendar = page.getByRole('region', { name: 'Launch calendar', exact: true });
  await expect(calendar.getByRole('button', { name: /The Review Desk, DE, 2026-12-10, 11:00, Blocked/ })).toBeVisible();
  await expect(calendar.getByRole('button', { name: /The Review Desk, US, 2026-12-08/ })).toBeVisible();
  await page.goto(launch);
  await edit.click();
  await dialog.getByRole('button', { name: 'Use next available day' }).click();
  await expect(dialog.getByLabel('Flight time in UTC')).toHaveValue('2026-12-11T10:00');
  await dialog.getByRole('button', { name: 'Save regional settings' }).click();
  await expect(de).not.toContainText('Regional Field Summit overlap');
  await page.goto(control);
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(calendar.getByRole('button', { name: /The Review Desk, DE, 2026-12-11, 11:00/ })).toBeVisible();
  await expect(calendar.getByRole('button', { name: /The Review Desk, DE, 2026-12-10/ })).toHaveCount(0);
});

test('monthly agenda presents both market flights and supports empty-month navigation @narrow', async ({ page }) => {
  await page.goto(control);
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  const calendar = page.getByRole('region', { name: 'Launch calendar', exact: true });
  const agenda = calendar.locator('[aria-label="Monthly flight agenda"]');
  await expect(agenda).toBeVisible();
  await expect(agenda.getByRole('button', { name: 'The Review Desk', exact: true })).toHaveCount(2);
  await expect(agenda).toContainText('Regional Field Summit');
  await calendar.getByRole('button', { name: 'Next month' }).click();
  await expect(agenda).toContainText('No flights scheduled this month.');
  await calendar.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(agenda).toContainText('Regional Field Summit');
});
