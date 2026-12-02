import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const control = '/#/campaign/control';
const workspace = (view: 'studio' | 'launch' | 'performance', id = 'review-desk') => `/#/campaign/${view}/${id}`;

async function downloadText(page: Page, button: Locator) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const path = await download.path();
  expect(path).toBeTruthy();
  return readFile(path!, 'utf8');
}

/** Search for a control with real sequential keyboard navigation, including across the responsive shell. */
async function tabTo(page: Page, control: Locator) {
  await expect(control).toBeVisible();
  for (let step = 0; step < 180; step++) {
    if (await control.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab order did not reach ${await control.textContent()}`);
}

test('approved pilot test changes the buyer sheet and leaves prior observations intact', async ({ page }) => {
  await page.goto(workspace('performance'));
  const pilot = page.getByRole('table', { name: /attributed and unattributed pilot/i });
  const cells = (label: string) =>
    pilot
      .getByRole('row')
      .filter({ has: page.getByRole('rowheader', { name: label, exact: true }) })
      .getByRole('cell');
  await expect(cells('Cost / registration')).toHaveText(['$60', '$80', 'Insufficient data']);
  await expect(cells('Cost / accepted meeting')).toHaveText(['$600', '$400', 'Insufficient data']);
  await expect(cells('Registrations')).toHaveText(['80', '45', '5']);
  await expect(cells('Media spend')).toHaveText(['$4,800', '$3,600', 'Unknown']);
  const plan = page.getByRole('table', { name: /Budget test preview/ });
  const amounts = (label: string) =>
    plan
      .getByRole('row')
      .filter({ has: page.getByRole('rowheader', { name: label, exact: true }) })
      .getByRole('cell');
  await expect(amounts('Paid social')).toHaveText(['$20,000', '$18,000']);
  await expect(amounts('Search')).toHaveText(['$12,000', '$14,000']);
  await expect(amounts('Total')).toHaveText(['$40,000', '$40,000']);
  const approve = page.getByRole('button', { name: 'Approve test' });
  await approve.click();
  await page.reload();
  await expect(approve).toHaveCount(0);
  await expect(amounts('Production')).toHaveText(['$8,000', '$8,000']);
  await expect(cells('Media spend')).toHaveText(['$4,800', '$3,600', 'Unknown']);
  const readout = await downloadText(page, page.getByRole('button', { name: 'Leadership readout' }));
  expect(readout).toContain('Approved the transfer');
  expect(readout).toContain('$18,000 paid social');
  expect(readout).toContain('$14,000 search');
  await page.goto(workspace('studio'));
  await page.getByRole('button', { name: 'Media plan', exact: true }).click();
  const csv = await downloadText(page, page.getByRole('button', { name: /(?:buyer|trafficking).*CSV/i }));
  expect(csv).toContain('planned_global_channel_usd');
  expect(csv).toMatch(/Paid social[^\r\n]*18000/);
  expect(csv).toMatch(/Search[^\r\n]*14000/);
});

test('all four campaign views fit the narrow viewport @narrow', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [name, path] of Object.entries({
    control,
    studio: workspace('studio'),
    launch: workspace('launch'),
    performance: workspace('performance'),
  })) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    if (name === 'control') {
      await page.screenshot({ path: info.outputPath('switchyard-mobile.png'), fullPage: true, scale: 'css' });
      await page.getByRole('button', { name: 'Calendar', exact: true }).click();
      await expect(page.getByLabel('Monthly flight agenda')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    }
    if (name === 'studio') {
      await expect(page.getByRole('textbox', { name: 'Headline', exact: true })).toBeVisible();
      await page.screenshot({ path: info.outputPath('switchyard-studio-mobile.png'), fullPage: true, scale: 'css' });
      await page.getByRole('button', { name: 'Media plan', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Buyer CSV' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    }
  }
});

test('new intake opens through keyboard and returns focus when dismissed', async ({ page }, info) => {
  await page.goto(control);
  const create = page.getByRole('button', { name: 'New request' });
  await expect(create).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath('switchyard-control-room.png'), fullPage: true, scale: 'css' });
  await tabTo(page, create);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(create).toBeFocused();
  await page.goto(workspace('studio'));
  await expect(page.getByRole('heading', { name: 'Channel preview' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('switchyard-studio.png'), fullPage: true, scale: 'css' });
});

test('a request becomes an accepted, editable campaign after owner review and a validated import', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(control);
  await page.getByRole('button', { name: 'New request' }).click();
  const dialog = page.getByRole('dialog');
  const name = 'Winter operations clinic';
  const request = [
    'Name: ' + name,
    'Objective: Host a workflow clinic on AI-assisted work',
    'Markets: US',
    'Launch: 2026-12-18',
    'Owners: Nia Carter, webinar producer',
    'Dependencies: Approved speaker bio',
    'Budget: $12,000',
    'Measurement owner: Analytics lead',
    'Metric: Accepted meetings',
  ].join('\n');
  await dialog.getByLabel('Original request').fill(request);
  await dialog.getByRole('button', { name: 'Copy Claude prompt' }).click();
  await expect(dialog.getByRole('status')).toContainText('Prompt copied');
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  const packet = JSON.parse(prompt.slice(prompt.indexOf('{\n  "campaignId"')));
  expect(packet.originalRequest).toBe(request);
  expect(packet.schema).toBeTruthy();
  await dialog.getByRole('button', { name: 'Create demo draft' }).click();
  await dialog.getByRole('button', { name: 'Preview decision' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Target account segment');
  await dialog.getByLabel('Target account segment', { exact: true }).fill('North American enterprise operations teams');
  // Exercise an unsupported numeric result and then a reviewable, evidence-backed replacement.
  await dialog.locator('summary').filter({ hasText: 'Brief fields' }).click();
  const claim = dialog.getByLabel('Campaign proposition', { exact: true });
  await claim.fill('Unreviewed working copy');
  await dialog.getByRole('button', { name: 'Import proposal' }).click();
  const incoming = dialog.getByLabel('Claude response (JSON)');
  const submit = dialog.getByRole('button', { name: 'Validate and preview' });
  const proposal = (value: string) =>
    JSON.stringify({ campaignId: packet.campaignId, assetIds: [], fields: { proposition: { value, source: 'MSG-014' } } });
  await incoming.fill(proposal('Cuts review time by 90%.'));
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('supported by its cited record');
  await expect(claim).toHaveValue('Unreviewed working copy');
  const approved = packet.allowedRecords.find((r: { id: string }) => r.id === 'MSG-014').values.proposition;
  await incoming.fill(proposal(approved));
  await submit.click();
  await expect(dialog.getByText('Proposed changes')).toBeVisible();
  await expect(claim).toHaveValue('Unreviewed working copy');
  await dialog.getByRole('button', { name: 'Use in working draft' }).click();
  await expect(claim).toHaveValue(approved);
  await dialog.getByRole('button', { name: 'Preview decision' }).click();
  await expect(dialog.getByTestId('campaign-proposal-diff')).toContainText(name);
  await dialog.getByRole('button', { name: 'Accept brief' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.goto(workspace('studio', packet.campaignId));
  await page.getByRole('button', { name: 'Add Webinar template' }).click();
  await page.getByRole('textbox', { name: 'Headline', exact: true }).fill('Bring one handoff to the clinic');
  await page.getByRole('button', { name: 'Save asset' }).click();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Headline', exact: true })).toHaveValue('Bring one handoff to the clinic');
  const kit = await downloadText(page, page.getByRole('button', { name: 'Export kit' }));
  expect(kit).toContain(name);
  expect(kit).toContain(packet.campaignId);
  expect(kit).toContain('Bring one handoff to the clinic');
  expect(kit).toContain('North American enterprise operations teams');
  await page.getByRole('button', { name: 'Workspace settings' }).click();
  const snapshot = JSON.parse(await downloadText(page, dialog.getByRole('button', { name: /Export campaign snapshot/ })));
  expect(snapshot.id).toBe(packet.campaignId);
  expect(snapshot.intake.originalRequest).toBe(request);
  const accepted = snapshot.intake.history.find((entry: { revision: number }) => entry.revision === snapshot.intake.acceptedRevision);
  expect(accepted.provider).toBe('Claude import');
  expect(accepted.humanEdits.audience).toBe('North American enterprise operations teams');
  expect(snapshot.revision).toBeGreaterThan(accepted.revision);
  await page.keyboard.press('Escape');
  const exportedRevision = / · revision (\d+)/i.exec(kit)?.[1];
  expect(exportedRevision).toBeTruthy();
  await page.goto(control);
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await page.getByRole('button', { name: 'Friday, December 18', exact: true }).click();
  const slot = page.getByText(packet.campaignId + ' · r' + exportedRevision, { exact: false }).filter({ visible: true });
  await expect(slot).toBeVisible();
});

test('independent regional releases have durable receipts and a campaign reset preserves seller edits', async ({ page }, info) => {
  await page.goto('/#/studio');
  await page.getByTestId('select-lesson-1').click();
  await page.getByTestId('field-title').fill('A seller edit that survives a campaign reset');
  await page.goto(workspace('launch'));
  const us = page.getByRole('article', { name: 'United States launch review' });
  const de = page.getByRole('article', { name: 'Germany launch review' });
  const dialog = page.getByRole('dialog');
  await expect(us.getByRole('button', { name: 'Release US to demo' })).toBeDisabled();
  await page.getByRole('button', { name: 'Review claim', exact: true }).click();
  await expect(dialog).toContainText(/cuts review time in half/i);
  await expect(dialog).toContainText('MSG-014');
  await dialog.getByRole('button', { name: 'Apply approved claim' }).click();
  await expect(de.getByRole('button', { name: 'Release DE to demo' })).toBeDisabled();
  await us.getByRole('button', { name: 'Release US to demo' }).click();
  await expect(dialog).toContainText('US regional release');
  await page.keyboard.press('Escape');
  await expect(de.getByText('Blocked', { exact: true })).toBeVisible();
  await de.getByRole('button', { name: 'Route to reviewer' }).click();
  await de.getByRole('button', { name: 'Complete local review' }).click();
  await dialog.getByRole('button', { name: 'Approve local landing page' }).click();
  await de.getByRole('button', { name: 'Release DE to demo' }).click();
  const receiptId = await dialog.getByText(/^review-desk-DE-r\d+$/).textContent();
  expect(receiptId).toBeTruthy();
  await page.keyboard.press('Escape');
  await page.reload();
  await de.getByRole('button', { name: 'View receipt' }).click();
  await expect(dialog.getByText(receiptId!, { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText(/DE released to demo\. Regional handoff/i)).toHaveCount(1);
  await page.getByRole('button', { name: 'Workspace settings' }).click();
  const [snapshot] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Export campaign snapshot/ }).click(),
  ]);
  const file = info.outputPath('released-campaign.json');
  await snapshot.saveAs(file);
  const saved = JSON.parse(await readFile(file, 'utf8'));
  expect(saved.receipts).toHaveLength(2);
  expect(saved.receipts.map((r: { id: string }) => r.id)).toContain(receiptId);
  await page.getByRole('button', { name: 'Reset campaign demo' }).click();
  await page.getByRole('button', { name: 'Reset Switchyard' }).click();
  await page.goto(workspace('launch'));
  await expect(page.getByRole('button', { name: 'Review claim', exact: true })).toBeVisible();
  await page.goto('/#/studio');
  await page.getByTestId('select-lesson-1').click();
  await expect(page.getByTestId('field-title')).toHaveValue('A seller edit that survives a campaign reset');
});

test('the kit library, sequence and inspector work with keyboard-only controls', async ({ page }) => {
  await page.goto(workspace('studio'));
  const add = page.getByRole('button', { name: 'Add Organic social template' });
  await tabTo(page, add);
  await page.keyboard.press('Enter');
  const move = page.getByRole('button', { name: 'Move Organic social post earlier' });
  await tabTo(page, move);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Organic social post moved earlier' })).toBeVisible();
  const heading = page.getByRole('textbox', { name: 'Headline', exact: true });
  await tabTo(page, heading);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Reserve your review session');
  const save = page.getByRole('button', { name: 'Save asset' });
  await tabTo(page, save);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Saved Organic social post' })).toBeVisible();
});

test('the four campaign views pass automated checks for accessible names and contrast', async ({ page }) => {
  for (const path of [control, workspace('studio'), workspace('launch'), workspace('performance')]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => [v.id, v.nodes.map((node) => node.target)]);
    expect(serious, path).toEqual([]);
  }
});
