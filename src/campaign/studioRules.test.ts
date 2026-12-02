import { describe, expect, it } from 'vitest';
import { seedCampaigns } from './model';
import { approveClaim, approveLocal, getReadiness, releaseMarket, routeReview } from './readiness';
import {
  addTemplate,
  approveAsset,
  buyerRows,
  buyerCsv,
  dispatchAsset,
  kitMarkdown,
  moveAsset,
  saveAsset,
  saveKickoff,
} from './studioRules';

describe('campaign studio handoffs', () => {
  it('keeps kit identity, sequence, regional traffic and plan allocations on the canonical campaign', () => {
    const c = seedCampaigns()[0];
    const { campaign: added, id } = addTemplate(c, 'organic');
    const reordered = moveAsset(added, id, -1);
    expect(reordered.assets.at(-2)?.id).toBe(id);
    expect(reordered.revision).toBe(c.revision + 2);
    expect(kitMarkdown(reordered)).toContain(reordered.id + ' · revision ' + reordered.revision);
    expect(buyerRows(c)).toHaveLength(6);
    expect(buyerRows(c)[0].actual_flight_usd).toBe('');
    expect(buyerRows(c)[0].utm_query).toContain('utm_content=paid-01-r1-us');
    expect(buyerRows(c)[0].planned_global_channel_usd).toBe(20000);
    expect(buyerCsv({ ...c, budget: { social: 18000, search: 14000, production: 8000 } })).toContain('18000');
    expect(buyerCsv({ ...c, budget: { social: 18000, search: 14000, production: 8000 } })).toContain('14000');
  });
  it('marks affected creatives for review when the brief CTA changes', () => {
    const c = approveClaim(seedCampaigns()[0]);
    const edited = saveKickoff(c, { ...c.brief, cta: 'Join the session' });
    const landing = edited.assets.find((a) => a.kind === 'landing')!;
    expect(landing.cta).toBe('Join the session');
    expect(landing.status).toBe('Needs review');
    expect(edited.assets.find((a) => a.kind === 'sales')?.status).toBe('Approved');
    expect(getReadiness(edited).markets[0].status).toBe('Blocked');
    expect(approveAsset(edited, landing.id).assets.find((a) => a.id === landing.id)?.status).toBe('Approved');
    expect(saveKickoff(edited, edited.brief)).toBe(edited);
  });
  it('reopens DE CMS review after a local copy change, preserving a released US flight', () => {
    const cleared = approveLocal(routeReview(approveClaim(seedCampaigns()[0]), 'DE'), 'DE');
    const c = releaseMarket(cleared, 'US').campaign;
    const landing = c.assets.find((a) => a.kind === 'landing')!;
    const edited = saveAsset(c, { ...landing, regionalOverride: 'Wer prüft den Entwurf?' });
    expect(edited.markets.find((m) => m.region === 'DE')?.approved).toBe(false);
    expect(edited.assets.find((a) => a.id === landing.id)?.status).toBe('Approved');
    expect(getReadiness(edited).markets.find((m) => m.region === 'US')?.status).toBe('Released');
    expect(getReadiness(edited).markets.find((m) => m.region === 'DE')?.status).toBe('Blocked');
  });
  it('simulates a dispatch once per asset and market revision', () => {
    const open = seedCampaigns()[0];
    expect(dispatchAsset(open, open.assets[0], 'US')).toBe(open);
    const c = approveClaim(open),
      paid = c.assets.find((a) => a.kind === 'paid')!;
    expect(dispatchAsset(c, paid, 'DE')).toBe(c);
    const issued = dispatchAsset(c, paid, 'US');
    expect(issued.receipts).toHaveLength(1);
    expect(dispatchAsset(issued, paid, 'US')).toBe(issued);
    expect(issued.receipts[0]).toMatchObject({ revision: paid.revision, owner: paid.owner, channel: 'Paid social / US' });
  });
});
