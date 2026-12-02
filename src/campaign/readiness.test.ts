import { describe, expect, it } from 'vitest';
import { seedCampaigns } from './model';
import { APPROVED_CLAIM, APPROVED_SOURCE } from './types';
import {
  approveClaim,
  approveLocal,
  getReadiness,
  hasCollision,
  releaseMarket,
  routeReview,
  saveLocalSettings,
  setHold,
  suggestedFlight,
} from './readiness';
import { saveAsset } from './studioRules';

const first = () => seedCampaigns()[0];
const status = (campaign: ReturnType<typeof first>, region: string) =>
  getReadiness(campaign).markets.find((market) => market.region === region)!.status;

describe('regional release decisions', () => {
  it('resolves shared evidence once and retains the separate German handoff gate', () => {
    const seeded = first();
    expect(status(seeded, 'US')).toBe('Blocked');
    expect(releaseMarket(seeded, 'DE').receipt).toBeUndefined();
    const approved = approveClaim(seeded);
    expect(approved.claim).toBe(APPROVED_CLAIM);
    expect(approveClaim(approved)).toBe(approved);
    const paid = approved.assets.find((asset) => asset.id === 'paid-01')!;
    expect(paid.body).toBe(APPROVED_CLAIM);
    expect(paid.evidence).toBe(APPROVED_SOURCE);
    expect(status(approved, 'US')).toBe('Ready');
    expect(status(approved, 'DE')).toBe('Blocked');

    const us = releaseMarket(approved, 'US');
    expect(us.receipt?.revision).toBe(approved.revision);
    expect(releaseMarket(us.campaign, 'US').receipt).toBe(us.receipt);
    expect(approveLocal(us.campaign, 'DE')).toBe(us.campaign);
    const handoff = routeReview(us.campaign, 'DE');
    expect(handoff.audit.at(-1)?.owner).toBe(handoff.markets.find((m) => m.region === 'DE')?.reviewer);
    const local = approveLocal(handoff, 'DE');
    const de = releaseMarket(local, 'DE');
    expect(de.campaign.receipts).toHaveLength(2);
    expect(de.campaign.stage).toBe('Released');
    expect(releaseMarket(de.campaign, 'DE')).toEqual(de);
    expect(releaseMarket(de.campaign, 'US').receipt).toBe(us.receipt);
  });

  it('keeps the US release when DE reschedules and detects the summit by local calendar date', () => {
    const released = releaseMarket(approveClaim(first()), 'US');
    const market = released.campaign.markets.find((item) => item.region === 'DE')!;
    // Berlin has already crossed into Dec 10, while Los Angeles is still on Dec 9.
    const colliding = saveLocalSettings(released.campaign, 'DE', { ...market, flightUTC: '2026-12-09T23:00:00Z' });
    const de = colliding.markets.find((item) => item.region === 'DE')!;
    expect(hasCollision(de)).toBe(true);
    expect(hasCollision({ ...de, timezone: 'America/Los_Angeles' })).toBe(false);
    expect(getReadiness(colliding).markets.find((item) => item.region === 'DE')?.blocker).toContain('Regional Field Summit');
    expect(releaseMarket(colliding, 'US').receipt?.id).toBe(released.receipt?.id);
    const moved = saveLocalSettings(colliding, 'DE', { ...de, flightUTC: suggestedFlight(de) });
    expect(hasCollision(moved.markets.find((item) => item.region === 'DE')!)).toBe(false);
    expect(moved.revision).toBe(colliding.revision + 1);
    expect(status(moved, 'US')).toBe('Released');
  });

  it('reopens local signoff on a German copy override and both markets on a master-copy change', () => {
    const firstUS = releaseMarket(approveClaim(first()), 'US').campaign;
    const both = releaseMarket(approveLocal(routeReview(firstUS, 'DE'), 'DE'), 'DE').campaign;
    const landing = both.assets.find((asset) => asset.kind === 'landing')!;
    const regionalEdit = saveAsset(both, { ...landing, regionalOverride: 'Gemeinsam Entwürfe prüfen' });
    expect(status(regionalEdit, 'DE')).toBe('Blocked');
    expect(status(regionalEdit, 'US')).toBe('Released');
    const globalEdit = saveAsset(both, { ...landing, cta: 'Join the conversation' });
    expect(status(globalEdit, 'US')).toBe('Blocked');
    expect(status(globalEdit, 'DE')).toBe('Blocked');
  });

  it('requires a reason for a hold and prevents releasing until it is lifted', () => {
    const ready = approveClaim(first());
    expect(setHold(ready, 'US', true, ' ')).toBe(ready);
    const held = setHold(ready, 'US', true, 'Sales routing owner requested more time.');
    expect(status(held, 'US')).toBe('Held');
    expect(releaseMarket(held, 'US').receipt).toBeUndefined();
    expect(status(setHold(held, 'US', false, ''), 'US')).toBe('Ready');
  });
});
